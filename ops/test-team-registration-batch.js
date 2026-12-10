'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const net=require('node:net');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {chromium}=require('playwright-core');

async function freePort(){
  return new Promise(resolve=>{const server=net.createServer();server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});});
}
async function main(){
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'cq-team-registration-batch-')));
  const root=path.resolve(__dirname,'..'),version='r46';
  const dbDir=path.join(dir,'data/rehearsal/team-test',version);fs.mkdirSync(dbDir,{mode:0o700,recursive:true});
  for(const name of ['app','assets','lib','ops','resources','admin'])fs.symlinkSync(path.join(root,name),path.join(dir,name),'junction');
  const entryPages=fs.readdirSync(root).filter(name=>name.endsWith('.html'));
  for(const name of ['server.js','db.js','styles.css','package.json','favicon.ico',...entryPages])fs.copyFileSync(path.join(root,name),path.join(dir,name));
  for(const name of ['multi-scene-learning-route.json','knowledge-graph.json','functions-limits-courseware-contracts.json','proactive-courseware-contracts.json'])fs.copyFileSync(path.join(root,'data',name),path.join(dir,'data',name));
  const port=await freePort(),base=`http://127.0.0.1:${port}/calculus_quest`,admin='synthetic-batch-admin',password='Aster!Cove29';
  const dbPath=path.join(dbDir,`sequence-${version}.db`),log=fs.openSync(path.join(dir,'server.log'),'w');
  const child=spawn(process.execPath,[path.join(root,'server.js'),String(port)],{cwd:dir,stdio:['ignore',log,log],env:{...process.env,
    NODE_ENV:'test',HOST:'127.0.0.1',BASE_PATH:'/calculus_quest',TEAM_TEST_CHANNEL:'sequence',TEAM_TEST_PUBLIC_ORIGIN:'',TEAM_TEST_LOCAL_VERSION:version,LOCAL_REVIEW_MODE:'false',
    DB_PATH:dbPath,ADMIN_TOKEN:admin,LOCAL_ADMIN_AUTH_BYPASS:'false',LLM_PROVIDER:'mock',GRADING_LLM_PROVIDER:'mock',
    ASSESSMENT_LLM_ENABLED:'false',COACH_NARRATION_LLM_ENABLED:'false',MAIN_LEARNING_PROTOCOL_FILE:'',
    PROACTIVE_EXPERIMENT_ID:'synthetic-registration-batch',PROACTIVE_EXPERIMENT_CHAPTER_ID:'V14-C1',
    PROACTIVE_POLICY_MODE:'off',PROACTIVE_ASSIGNMENT_SALT:'synthetic-batch',RATE_LIMIT_MAX:'10000',SENTRY_DSN:'',SERVER_SENTRY_DSN:'',BROWSER_SENTRY_DSN:''}});
  async function request(route,body,token=''){
    const response=await fetch(base+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{})});
    return {status:response.status,...await response.json()};
  }
  async function stop(){if(child.exitCode===null){const done=new Promise(resolve=>child.once('exit',resolve));child.kill();await done;}}
  try{
    let ready=false;
    for(let i=0;i<120;i++){
      try{if((await fetch(base+'/api/health')).ok){ready=true;break;}}catch{}
      assert.equal(child.exitCode,null,fs.readFileSync(path.join(dir,'server.log'),'utf8'));
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.ok(ready,'server starts');
    const rejected=await request('/api/admin/three-arm/team-invitation',{arm:'B',allowedArms:'B',count:101,sessionId:'batch-test'},admin);
    assert.equal(rejected.status,400);
    const batch=await request('/api/admin/three-arm/team-invitation',{arm:'B',allowedArms:'B',count:3,sessionId:'batch-test'},admin);
    assert.equal(batch.status,200,JSON.stringify(batch));
    assert.equal(batch.data.invites.length,3);
    assert.equal(new Set(batch.data.invites.map(item=>item.code)).size,3);
    const now=Date.now();
    for(const invite of batch.data.invites){
      assert.deepEqual(invite.allowedArms,['B']);
      const remaining=Date.parse(invite.expiresAt)-now;
      assert.ok(remaining>6.9*24*60*60*1000&&remaining<=7*24*60*60*1000+10000,`7-day link lifetime: ${remaining}`);
    }
    const invite=batch.data.invites[0],registrationToken=new URL(invite.registrationUrl,base).hash.slice('#registration='.length);
    const created=await request('/api/auth/register',{registrationToken,nickname:'批量测试学生',password});
    assert.equal(created.status,200,JSON.stringify(created));
    assert.equal(created.participant.nickname,'批量测试学生');
    assert.equal((await request('/api/auth/login',{identifier:invite.code,password})).status,200,'CQ number remains a login alias');
    assert.equal((await request('/api/auth/login',{identifier:'批量测试学生',password})).status,200,'optional nickname logs in');
    assert.equal((await request('/api/auth/register',{registrationToken,nickname:'再次使用',password})).status,403,'registration link is single-use');
    const browser=await chromium.launch({channel:'chrome',headless:true});
    try{
      const page=await browser.newPage(),uiInvite=batch.data.invites[1];
      const uiToken=new URL(uiInvite.registrationUrl,base).hash.slice('#registration='.length);
      await page.goto(`${base}/?study=assigned&registration=${encodeURIComponent(uiToken)}`);
      await page.locator('#auth-gate[open]').waitFor();
      assert.equal(await page.locator('#nickname').isVisible(),false,'personal invitation uses the bound CQ number');
      assert.equal(await page.locator('#registration-cq-code').isVisible(),false,'no re-entry of the bound CQ number');
      await page.locator('#register-password').fill(password);
      await page.locator('#register-password-confirm').fill(password);
      await page.locator('#login-submit').click();
      await page.locator('#auth-gate').waitFor({state:'hidden'});
      assert.equal((await request('/api/auth/login',{identifier:uiInvite.code,password})).status,200,'CQ number remains a login alias after UI registration');
      const login=await browser.newPage();
      await login.goto(`${base}/?study=assigned`);
      await login.getByRole('textbox',{name:'CQ 编号',exact:true}).fill(uiInvite.code.toLowerCase());
      await login.locator('#login-password').fill(password);
      await login.locator('#login-submit').click();
      await login.locator('#auth-gate').waitFor({state:'hidden'});
      await login.close();
      await page.close();
      const adminContext=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
      const adminPage=await adminContext.newPage();
      await adminPage.goto(`${base}/three-arm-admin.html#team-invitation`);
      await adminPage.locator('#study-admin-token').fill(admin);
      await adminPage.locator('#study-admin-enter').click();
      const panel=adminPage.locator('#team-invitation');await panel.waitFor();
      await panel.getByLabel('生成数量（1–100）').fill('2');
      await panel.getByLabel('分组方式').selectOption('C');
      await panel.getByRole('button',{name:'生成注册链接'}).click();
      const recipients=panel.locator('fieldset li');
      await recipients.nth(1).waitFor();
      assert.equal(await recipients.count(),2,'admin page creates a batch in the selected group mode');
      assert.match(await panel.locator('fieldset').innerText(),/指定 C 组/);
      const first=recipients.first(),code=await first.locator('span').innerText();
      const url=await first.getByRole('link',{name:'打开链接'}).getAttribute('href');
      const copy=first.getByRole('button',{name:/复制邀请/});
      await copy.click();
      await panel.locator('p[role=status]').getByText('邀请已复制，可直接发送给这位测试者。').waitFor();
      assert.equal(await adminPage.evaluate(()=>navigator.clipboard.readText()),`CQ 编号：${code}\n${url}`,'one recipient receives one complete link on its own line');
      await panel.getByText('批量表格',{exact:true}).click();
      await panel.getByRole('button',{name:'复制批量表格'}).click();
      await panel.locator('p[role=status]').getByText('批量表格已复制。').waitFor();
      const rows=(await adminPage.evaluate(()=>navigator.clipboard.readText())).split('\n');
      assert.equal(rows.length,2);
      assert.equal(rows[0],`${code}\t${url}`);

      await adminPage.evaluate(()=>{
        navigator.clipboard.writeText=async()=>{throw new Error('Clipboard unavailable');};
        document.execCommand=()=>{throw new Error('Copy command unavailable');};
      });
      await copy.click();
      const fallback=first.getByRole('textbox');
      await fallback.waitFor();
      assert.equal(await fallback.evaluate(field=>field.value.slice(field.selectionStart,field.selectionEnd)),`CQ 编号：${code}\n${url}`,'select the complete invitation for manual copy when clipboard APIs are blocked');
      await adminContext.close();
    }finally{await browser.close();}
    console.log('team registration batch tests passed');
  }finally{
    await stop();try{fs.closeSync(log);}catch{}fs.rmSync(dir,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
