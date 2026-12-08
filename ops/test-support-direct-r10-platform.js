'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),{chromium}=require('playwright-core'),instruments=require('../lib/assessments/functions-limits-registry');
const out=process.env.SUPPORT_DIRECT_TEST_OUTPUT||path.resolve(__dirname,'../output/综合课程-r10-20261106/直接提示平台验收'),base=(process.argv.slice(2).find(arg=>/^https?:\/\//.test(arg))||process.env.STUDENT_UX_BASE_URL||'http://127.0.0.1:53535').replace(/\/$/,''),expiryOnly=process.argv.includes('--expiry-only');fs.mkdirSync(out,{recursive:true});
async function main(scenario,foreignOffer){
 const startedAt=Date.now();
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined,channel:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?undefined:(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL||'chrome'),headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),checks=[],errors=[],decisions=[],layoutEvidence=[],coursewareDocuments=[];
 let resourceEvidence=null;
 page.setDefaultTimeout(15000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',async response=>{
  const url=response.url(),status=response.status();
  if(response.request().resourceType()==='document'&&url.includes('/resources/open-maic/')){
   coursewareDocuments.push({url,status,body:response.text().catch(error=>error)});
  }
  if(url.endsWith('/api/learning/assistant/intervention')){
   try{decisions.push({status,body:await response.json()});}catch{}
  }
 });
 const scenarioLabel={decline:'结束帮助',change:'换场景',check:'独立检查',range:'距离示例',expiry:'真实到期'}[scenario];
 const toolId=scenario==='range'?'show-comparison':'calculate-example';
 const snapshot=()=>page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot());
 const api=(url,body)=>page.evaluate(async({url,body})=>{const r=await fetch(url,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+state.authToken,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const b=await r.json();if(!r.ok)throw Error(url+' '+r.status+' '+b.message);return b;},{url,body});
 const select=async(point,type)=>{
  await page.evaluate(async({point,type})=>{
   ensureAgenticPath().pendingPlan=null;
   const unit=getUnit(point);
   if(!unit||!(state.submittedQuizzes||[]).includes('V14-C1-pre')||LearnerSetup.preparation?.stage!=='ready'){
    throw Error('The support fixture requires a submitted pretest and saved help settings');
   }
   // Each case starts in its target resource. Sequence navigation has its own browser suite.
   currentChapterId=unit.chapterId;
   currentUnitId=unit.id;
   renderAll();
   if(!LearningWorkspace.openAlternate(type))throw Error('Unable to open fixture scene '+point+'/'+type);
   state.selectedKnowledgeScenes[point]=selectedKnowledgeSceneType(unit);
   await syncLearningSnapshot('synthetic_r10_unit');
  },{point,type});
  const frame=page.frameLocator('iframe[data-courseware-frame]');
  await frame.locator('.r9-native').waitFor();
  return frame;
 };
 const flush=()=>page.evaluate(()=>analyticsFlushUntilSettled(20000));
 const inspectNativeActions=async(frame)=>{
  await page.locator('.knowledge-proactive-inline-offer-detail:visible').first().waitFor();
  const frameUrl=await page.locator('iframe[data-courseware-frame]').evaluate(node=>node.src);
  const documentResponse=coursewareDocuments.findLast(row=>row.url===frameUrl);
  assert.ok(documentResponse,'必须捕获当前iframe实际HTML响应');assert.equal(documentResponse.status,200);
  const html=await documentResponse.body;
  if(html instanceof Error)throw html;
  const expectedCss=fs.readFileSync(path.resolve(__dirname,'../lib/courseware/functions-limits-r10/lecture-style.css'),'utf8').replace(/\r\n/g,'\n').trim();
  assert.ok(html.replace(/\r\n/g,'\n').includes(expectedCss),'当前iframe的HTTP响应必须包含工作区最新lecture-style.css，不能只依赖已缓存课程数据');
  resourceEvidence={url:frameUrl,htmlSha256:crypto.createHash('sha256').update(html).digest('hex'),lectureCssSha256:crypto.createHash('sha256').update(expectedCss).digest('hex')};checks.push('当前iframe实际HTTP响应包含最新r10讲解样式，已记录HTML及CSS摘要');
  for(const viewport of [{width:1440,height:1000},{width:1366,height:768}]){
   await page.setViewportSize(viewport);await page.waitForTimeout(350);
   const outer=await page.locator('iframe[data-courseware-frame]').evaluate(node=>({rect:node.getBoundingClientRect().toJSON(),offsetWidth:node.offsetWidth,offsetHeight:node.offsetHeight,clientLeft:node.clientLeft,clientTop:node.clientTop}));
   const inner=await frame.locator('.r9-actions button').evaluateAll(nodes=>({width:innerWidth,height:innerHeight,scroll:{x:scrollX,y:scrollY,content:document.querySelector('.r9-content')?.scrollTop||0},buttons:nodes.map(node=>{const r=node.getBoundingClientRect(),dx=Math.min(8,r.width/4),dy=Math.min(8,r.height/4),points=[{x:r.x+r.width/2,y:r.y+r.height/2},{x:r.left+dx,y:r.top+dy},{x:r.right-dx,y:r.top+dy},{x:r.left+dx,y:r.bottom-dy},{x:r.right-dx,y:r.bottom-dy}],style=getComputedStyle(node);return {label:node.textContent.trim(),rect:r.toJSON(),points,withinFrame:r.width>0&&r.height>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,displayed:style.display!=='none'&&style.visibility!=='hidden',internalHits:points.map(p=>{const hit=document.elementFromPoint(p.x,p.y);return {visible:hit===node||node.contains(hit),hit:hit?.tagName||null};})};})}));
   assert.ok(inner.buttons.length,'当前原生任务必须有可检查的主操作按钮');
   const scaleX=outer.rect.width/outer.offsetWidth,scaleY=outer.rect.height/outer.offsetHeight,mapped=inner.buttons.map(button=>({...button,parentRect:{left:outer.rect.left+(outer.clientLeft+button.rect.left)*scaleX,top:outer.rect.top+(outer.clientTop+button.rect.top)*scaleY,right:outer.rect.left+(outer.clientLeft+button.rect.right)*scaleX,bottom:outer.rect.top+(outer.clientTop+button.rect.bottom)*scaleY},parentPoints:button.points.map(p=>({x:outer.rect.left+(outer.clientLeft+p.x)*scaleX,y:outer.rect.top+(outer.clientTop+p.y)*scaleY}))}));
   const parentHits=await page.evaluate(buttons=>{const frame=document.querySelector('iframe[data-courseware-frame]');return {scroll:{x:scrollX,y:scrollY},buttons:buttons.map(button=>({label:button.label,withinViewport:button.parentRect.left>=-1&&button.parentRect.top>=-1&&button.parentRect.right<=innerWidth+1&&button.parentRect.bottom<=innerHeight+1,hits:button.parentPoints.map(p=>{const hit=document.elementFromPoint(p.x,p.y);return {visible:hit===frame,hit:hit?hit.tagName+(hit.id?'#'+hit.id:'')+(typeof hit.className==='string'&&hit.className?'.'+hit.className.split(/\s+/).join('.'):''):null};})}))};},mapped);
   const evidence={viewport,iframe:outer,inner,buttons:mapped,parent:parentHits,noTestScroll:true};layoutEvidence.push(evidence);
   const failures=mapped.filter((button,i)=>!button.withinFrame||!button.displayed||button.internalHits.some(h=>!h.visible)||!parentHits.buttons[i].withinViewport||parentHits.buttons[i].hits.some(h=>!h.visible));
   await page.screenshot({path:path.join(out,'帮助初现-'+scenarioLabel+'-'+viewport.width+'x'+viewport.height+'.png')});
   if(failures.length)fs.writeFileSync(path.join(out,'帮助分栏-'+scenarioLabel+'-'+viewport.width+'x'+viewport.height+'诊断.json'),JSON.stringify(evidence,null,2));
   assert.equal(failures.length,0,viewport.width+'×'+viewport.height+' 提示初次出现后，原生按钮必须完整可见且无遮挡：'+failures.map(b=>b.label).join('、'));
   checks.push(viewport.width+'×'+viewport.height+' 帮助初现且未滚动：原生主按钮跨iframe边界可见，内外文档五点命中均通过');
  }
  await page.setViewportSize({width:1440,height:1000});
 };
 try{
  await page.goto(base+'/?study=B');await page.locator('#app-loader.hidden').waitFor({state:'attached'});await page.locator('[data-auth-mode="register"]').click();await page.locator('#nickname').fill('直接提示交互合成'+Date.now());await page.locator('#register-password').fill('Synthetic-r9-course-123');await page.locator('#register-password-confirm').fill('Synthetic-r9-course-123');await page.locator('#login-submit').click();await page.locator('#auth-gate').waitFor({state:'hidden'});await page.locator('[data-view="learn"]').first().click();
  const dialog=page.locator('#three-arm-dialog');
  await dialog.getByRole('button',{name:'进入体验',exact:true}).click();
  await dialog.getByRole('button',{name:'保存并继续',exact:true}).waitFor();
  const survey=(await api('api/study/survey?stage=baseline')).data;await api('api/study/survey',{stage:'baseline',answers:Object.fromEntries(survey.items.map(q=>[q.id,q.type==='text'?'合成回答':q.options?.find(o=>o.value===3)?.value??3]))});
  await dialog.getByRole('button',{name:'稍后继续',exact:true}).click();
  await page.reload();
  await page.locator('#app-loader.hidden').waitFor({state:'attached'});
  await page.waitForTimeout(2200);if(await page.getByRole('button',{name:'进入知识前测',exact:true}).isVisible())await page.getByRole('button',{name:'进入知识前测',exact:true}).click();
  await page.locator('[data-view="learn"]').first().click();await page.locator('.question-card').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.support-inquiry:visible').count(),0);checks.push('前测期间没有主动帮助');
  const run=await page.evaluate(()=>ThreeArmStudyUI.run),bank=instruments.forVersion(instruments.versionForRun(run));
  const questions=bank.questions('pre',run.assessmentOrder[0]),cards=page.locator('.question-card');for(let i=0;i<await cards.count();i++){const card=cards.nth(i),id=await card.getAttribute('data-question'),q=questions.find(q=>q.id===id);assert.ok(q,id);if(q.type==='short_answer')await card.locator('textarea').fill('这是合成工程验收回答，保留人工批改状态。');else await card.locator('input[value="'+q.answer[0]+'"]').check();}
  await page.locator('[data-submit-quiz]').click();await page.waitForFunction(()=>state.submittedQuizzes.includes('V14-C1-pre'));
  await page.getByRole('button',{name:'开始学习',exact:true}).first().click();
  await page.getByRole('button',{name:'下一步',exact:true}).click();
  const sandbox=page.locator('[data-guide-demo]');
  for(const name of ['我先自己试','先不演示，我自己算','← 回到题目自己试','用一道题独立检验']){
    await sandbox.getByRole('button',{name,exact:true}).click();
  }
  await page.getByRole('button',{name:'继续设置',exact:true}).click();
  await page.locator('#learner-setup[open]').waitFor();
  const prefs=(await api('api/learning/learner-preferences')).data,answers=prefs.record.answers;for(const a of Object.values(answers))a.reason='default';answers.D5.value='cue';if(scenario==='range')answers.D3.value='example';await api('api/learning/learner-preferences',{answers,expectedRevision:prefs.record.revision,selectionSource:'synthetic_r10_browser_fixture'});
  await page.reload();await page.locator('#app-loader.hidden').waitFor({state:'attached'});await page.locator('[data-view="learn"]').first().click();
  // Fixture opens each target unit; task interactions and support delivery use the real UI and API.
  await page.waitForTimeout(1200);if(await page.locator('[data-guide-pause]').isVisible())await page.locator('[data-guide-pause]').click();
  if(await page.locator('[data-quiz-path-action="pilot-next"]').first().isVisible())await page.locator('[data-quiz-path-action="pilot-next"]').first().click();
  await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().unitType==='knowledge');

  const raw=(decision,command={})=>page.evaluate(async({decision,toolId,command})=>{
    const response=await fetch('api/learning/proactive/'+decision.decisionId+'/activity',{method:'POST',headers:{Authorization:'Bearer '+state.authToken,'Content-Type':'application/json'},body:JSON.stringify({action:'tool',operation:'authorize',toolId,chapterId:'V14-C1',unitId:decision.unitId,sceneType:decision.sceneType,...command})});
    return {status:response.status,body:await response.json()};
  },{decision,toolId,command});
  const frame=await select(scenario==='range'?'GH-02-K01':'GH-01-K02','mindMap');
  if(scenario==='range'){
    const distance=frame.getByRole('slider',{name:'取样离 8 的距离',exact:true});
    const nearby=frame.getByRole('button',{name:'左右两侧的读数变了',exact:true});
    await frame.getByRole('button',{name:'只改中央的读数',exact:true}).click();
    await distance.press('Home');await nearby.click();
    await distance.press('ArrowUp');await nearby.click();
  }
  else{await frame.getByRole('button',{name:'按草稿画实际点值',exact:true}).click();await frame.getByRole('slider',{name:'准备画的f(2)',exact:true}).press('ArrowUp');await frame.getByRole('button',{name:'按草稿画实际点值',exact:true}).click();}await flush();
  await page.waitForFunction(id=>KnowledgeAssistant.designSpaceSnapshot().offer?.assistanceActions?.some(tool=>tool.id===id),toolId,{timeout:25000});
  await inspectNativeActions(frame);
  const {offer,researchControls}=await snapshot();
  assert.equal(researchControls.profile.authorityLevel,'A2');
  assert.equal(offer.authority.level,'A2');
  assert.equal(await page.locator('.support-inquiry:visible').count(),0);
  if(foreignOffer){assert.equal((await raw(foreignOffer)).status,404);checks.push('其他合成账号不能操作这条提示');}
  const tool=offer.assistanceActions.find(item=>item.id===toolId);
  const control=page.locator('.support-assistance-tool:visible').filter({has:page.getByText(tool.label,{exact:true})}).first();
  await control.locator('summary').click();
  const resultPanel=control.locator('.support-assistance-result');
  assert.equal(await resultPanel.count(),0);
  const authorized=page.waitForResponse(r=>r.url().endsWith('/activity')&&r.request().postDataJSON()?.toolId===toolId);
  await control.getByRole('button',{name:'允许这一次',exact:true}).click();
  assert.equal((await authorized).status(),200);
  await resultPanel.waitFor({state:'visible'});
  const receipts=(await snapshot()).offer.toolActions;
  const receipt=receipts.find(item=>item.toolId===toolId);
  assert.equal(receipt.status,'authorized');
  if(scenario==='range'){
    assert.equal(offer.supportLevel,'L5');
    const distances=await resultPanel.locator('tbody tr').evaluateAll(rows=>rows.map(row=>row.cells[0].textContent));
    assert.deepEqual(distances,['0.1','0.01']);
    checks.push('D3局部示例经D5直接显示，授权后对照两种取样距离的输出');
  }
  await page.evaluate(()=>KnowledgeAssistant.refreshSupportSurface());
  assert.ok((await resultPanel.innerText()).includes(receipt.result.title));
  assert.equal((await raw(offer,{toolId:'forged'})).status,400);
  assert.equal((await raw(offer,{unitId:'GH-02-K03'})).status,409);
  const repeated=await raw(offer);
  assert.equal(repeated.status,200);
  assert.deepEqual(repeated.body.data.toolActions,receipts);
  checks.push('授权回执在重绘后保留，重复操作返回同一回执，伪造操作和错误知识点请求被拒绝');
  if(!expiryOnly)await page.screenshot({path:path.join(out,'直接提示-'+scenarioLabel+'.png')});
  if(expiryOnly){
    const expiresAt=offer.supportSpec?.expiresAt||decisions.find(d=>d.body.decisionId===offer.decisionId)?.body.decision.supportSpec.expiresAt,expires=Date.parse(expiresAt);assert.ok(Number.isFinite(expires));
    console.log(JSON.stringify({waitingForExpiry:true,decisionId:offer.decisionId,expiresAt,secondsRemaining:Math.ceil((expires-Date.now())/1000)}));
    while(Date.now()<expires-1500)await page.waitForTimeout(Math.min(30000,expires-1500-Date.now()));
    assert.equal((await raw(offer)).status,200);await page.waitForTimeout(Math.max(1,expires+1200-Date.now()));
    assert.equal((await raw(offer)).status,409);assert.equal((await snapshot()).unitId,offer.unitId);assert.equal((await snapshot()).sceneType,offer.sceneType);checks.push('同一知识点和场景保持不变：到期前请求成功，到期后服务器拒绝');
    assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'D5真实到期检查.json'),JSON.stringify({passed:true,at:new Date().toISOString(),synthetic:true,expiresAt,checks,errors},null,2));console.log(JSON.stringify({passed:true,expiryOnly:true,checks}));return;
  }
  if(scenario==='decline'){const acknowledged=page.waitForResponse(r=>r.url().endsWith('/resolution')&&r.request().postDataJSON()?.resolution==='cue_closed');await page.getByRole('button',{name:'结束本轮帮助',exact:true}).first().click();assert.equal((await acknowledged).status(),200);await page.waitForFunction(()=>!KnowledgeAssistant.designSpaceSnapshot().offer);assert.equal((await raw(offer)).status,409);checks.push('结束本轮帮助并收到保存回执后，旧活动请求被拒绝');}
  if(scenario==='change'){
    assert.equal(await page.evaluate(()=>LearningWorkspace.openAlternate('game')),true);
    await page.evaluate(()=>{state.selectedKnowledgeScenes[currentUnitId]=selectedKnowledgeSceneType(getUnit());return syncLearningSnapshot('r10_direct_scene_change');});
    assert.equal((await raw(offer)).status,409);checks.push('换场景后旧提示不能操作');
  }
  if(scenario==='check'){
    await page.getByRole('button',{name:'用一道题独立检验',exact:true}).click();await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().check);assert.equal((await raw(offer)).status,409);assert.equal(await resultPanel.isVisible(),false);checks.push('进入独立检查后，演示隐藏且服务器拒绝旧操作');
    const check=(await snapshot()).check;
    const adapter=check.id.endsWith('-r50') ? require('../lib/proactive-policy/adapters/functions-limits-r50')
      : require('../lib/assessment-option-order').enabled(run)
      ? require('../lib/proactive-policy/adapters/functions-limits-r37')
      : require('../lib/proactive-policy/adapters/functions-limits-r10');
    const answer=check.options.find(o=>adapter.gradeVerificationCheck({knowledgePointId:offer.unitId,supportLevel:check.supportLevel||offer.supportLevel,checkId:check.id,response:o.value})?.correct);
    assert.ok(answer,`Expected a correct option for ${check.id}`);
    await page.getByRole('radiogroup').getByRole('radio').nth(check.options.indexOf(answer)).click();await page.getByRole('button',{name:'提交检查',exact:true}).click();await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().feedback?.tone==='success');assert.equal((await snapshot()).check,null);assert.equal((await raw(offer)).status,409);checks.push('学生从实际按钮进入新题，服务器判分后显示通过反馈并结束独立检查');
    await page.screenshot({path:path.join(out,'直接提示-独立检查反馈.png')});
  }
  const exported=await fetch(base+'/api/admin/three-arm/export').then(r=>r.json()),rows=exported.data.tables.events;
  const logs=rows.map(r=>({r,p:typeof r.payload==='string'?JSON.parse(r.payload):r.payload})).filter(({r,p})=>Date.parse(r.created_at)>=startedAt&&p?.eventType==='proactive_support_tool_authorized'&&p.data?.decisionId===offer.decisionId);
  assert.deepEqual(logs.map(({p})=>p.data.receipt),[receipt]);
  checks.push('授权记录只入库一次，并可在导出中核对');
  const row=exported.data.tables.proactive_interventions.find(r=>r.decision_id===offer.decisionId);assert.ok(row);const presentation=typeof row.presentation==='string'?JSON.parse(row.presentation):row.presentation,{supportSpec,...content}=presentation;assert.deepEqual(presentation.assistanceActions,offer.assistanceActions);assert.equal(supportSpec.contentHash,crypto.createHash('sha256').update(JSON.stringify(content)).digest('hex'));assert.equal(supportSpec.contentHash,offer.supportSpec.contentHash);checks.push('导出的提示正文及可授权操作与浏览器所见一致，内容摘要覆盖两者');
  assert.deepEqual(errors,[]);const result={passed:true,scenario,at:new Date().toISOString(),synthetic:true,checks,activityEvents:logs.length,resourceEvidence,layoutEvidence,errors};fs.writeFileSync(path.join(out,'D5直接提示-'+scenarioLabel+'检查.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,scenario,checks,activityEvents:logs.length,layoutChecks:layoutEvidence.length,errors}));return {offer,result};
 }catch(e){await page.screenshot({path:path.join(out,expiryOnly?'到期失败诊断.png':'失败诊断.png')}).catch(()=>{});console.error((await page.locator('body').innerText()).slice(-1800));fs.writeFileSync(path.join(out,expiryOnly?'到期诊断.json':'诊断.json'),JSON.stringify({checks,errors,decisions,resourceEvidence,layoutEvidence},null,2));throw e;}finally{await browser.close();}
}
async function run(){if(expiryOnly)return main('expiry');const selected=process.argv.find(a=>a.startsWith('--scenario='))?.slice(11),scenarios=selected?[selected]:['decline','change','check','range'];assert.ok(scenarios.every(s=>['decline','change','check','range'].includes(s)));const results=[];let previous;for(const scenario of scenarios){const completed=await main(scenario,previous);previous=completed.offer;results.push(completed.result);}if(!selected)fs.writeFileSync(path.join(out,'D5直接提示平台检查.json'),JSON.stringify({passed:true,at:new Date().toISOString(),synthetic:true,scenarios:results},null,2));}
run().catch(e=>{console.error(e);process.exitCode=1;});
