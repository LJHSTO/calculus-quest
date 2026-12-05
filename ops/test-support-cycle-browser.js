"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),net=require("node:net");
const {spawn}=require("node:child_process"),{chromium}=require("playwright-core");
const root=path.resolve(__dirname,"..");
const scopes=Object.keys(require("../lib/support-goals").CURRICULUM);
const results=[];
async function main(){
 const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"cq-support-browser-"));
 const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});});
 const base=`http://127.0.0.1:${port}`,env={...process.env,NODE_ENV:"test",HOST:"127.0.0.1",BASE_PATH:"",DB_PATH:path.join(dir,"synthetic.db"),LLM_PROVIDER:"mock",GRADING_LLM_PROVIDER:"mock",ASSESSMENT_LLM_ENABLED:"false",COACH_NARRATION_LLM_ENABLED:"false",PROACTIVE_EXPERIMENT_ID:path.basename(dir),PROACTIVE_EXPERIMENT_CHAPTER_ID:"V14-C1",PROACTIVE_POLICY_MODE:"active",PROACTIVE_ASSIGNMENT_SALT:"synthetic-support-test",PROACTIVE_PARTICIPATION_MODE:"implicit-pilot",PROACTIVE_EXPERIMENT_ARMS:"treatment_full",PROACTIVE_DISPLAY_ARMS:"treatment_full",PROACTIVE_ADAPTER_VERSION:"functions-limits-adapter-r34",PROACTIVE_OUTCOME_INSTRUMENT_VERSION:"functions-limits-retention-r4",RESEARCH_CONTROLS_ENABLED:"true",RESEARCH_CONTROLS_DEMO:"true"};
 // This fixture drives many operations faster than a learner. Rate limiting has
 // separate boundary tests; do not let its shared budget mask UI assertions.
 env.RATE_LIMIT_MAX='10000';
 const log=fs.openSync(path.join(dir,"server.log"),"w"),server=spawn(process.execPath,["server.js",String(port)],{cwd:root,env,windowsHide:true,stdio:["ignore",log,log]});let browser,page;
 try{
  for(let n=0;n<100;n++){let ready=false;try{ready=(await fetch(base+"/api/health")).ok;}catch{}if(ready)break;await new Promise(r=>setTimeout(r,100));}
  browser=await chromium.launch({channel:"chrome",headless:true});page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(12000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/");await page.locator("#app-loader.hidden").waitFor({state:"attached"});await page.locator('[data-auth-mode="register"]').click();await page.locator("#nickname").fill("多目标合成测试"+Date.now());
  await page.locator("#register-password").fill("Synthetic-only-21-support");await page.locator("#register-password-confirm").fill("Synthetic-only-21-support");await page.locator("#login-submit").click();await page.locator("#auth-gate").waitFor({state:"hidden"});
  await page.locator('[data-view="learn"]').first().click();assert.equal(await page.locator(".support-cycle:visible").count(),0,"前测不展示多目标帮助");
  const pre=require("../data/multi-scene-learning-route.json").chapters.find(c=>c.id==="V14-C1").flow.preQuiz;
  for(const q of pre.questions){const card=page.locator(`.question-card[data-question="${q.id}"]`);if(q.type==="short_answer")await card.locator("textarea").fill("合成验收回答：区分点上的值与附近的趋势。");else await card.locator("input").first().check();}
  await page.locator("[data-submit-quiz]").click();await page.waitForFunction(()=>state.submittedQuizzes.includes("V14-C1-pre"));
  await page.getByRole('button',{name:/复习完成，进入「输入、输出和函数规则」/}).last().click();
  await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().unitType==='knowledge');
  await page.locator('[data-openmaic-state="ready"]').first().waitFor();
  assert.ok(await page.frameLocator('iframe[data-openmaic-slide]').first().locator('.slide-element').count()>3);
  const manual=page.getByRole('button',{name:'向知点求助',exact:true});
  const host=page.locator('.task-support-panel:visible,.learning-support-surface:visible');
  const offered=()=>page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle?.status==='offered'&&!SupportCycleUI.busy);
  const cycle=()=>page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle);
  const command=(action,fields={})=>page.evaluate(input=>KnowledgeAssistant.supportCycleRequest({id:KnowledgeAssistant.designSpaceSnapshot().supportCycle.id,...input}).then(r=>r.cycle),{action,...fields});
  const close=async()=>{await host.getByRole('button',{name:'结束本轮帮助',exact:true}).click();await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle?.status==='closed'&&!SupportCycleUI.busy);};
  const setPlacement=value=>page.evaluate(async value=>{
    const headers={Authorization:'Bearer '+state.authToken,'Content-Type':'application/json'},url='api/learning/learner-preferences';
    const prior=(await (await fetch(url,{headers})).json()).data.record,answers=LearnerPreferences.defaults();
    for(const d of Object.values(answers))d.reason='default';answers.D4.value=value;
    const response=await fetch(url,{method:'POST',headers,body:JSON.stringify({answers,expectedRevision:prior?.revision||0})});
    if(!response.ok)throw Error('preference save '+response.status);
    await KnowledgeAssistant.reloadLearnerPolicy();
  },value);
  await manual.waitFor();await manual.click();
  await host.getByLabel('我的问题（选填）').fill('我想看看这道题的第一步');
  await page.evaluate(()=>syncLearningSnapshot('manual_help_draft'));await page.reload();await page.locator('[data-view=learn]').first().click();
  const resume=page.getByRole('button',{name:/复习完成，进入「输入、输出和函数规则」/}).last();if(await resume.isVisible())await resume.click();await manual.click();
  assert.equal(await host.getByLabel('我的问题（选填）').inputValue(),'我想看看这道题的第一步');
  const ids=[];let drop=true;
  await page.route('**/api/learning/support-cycle',async route=>{
    if(route.request().method()!=='POST'||route.request().postDataJSON().action!=='report')return route.continue();
    ids.push(route.request().postDataJSON().requestId);
    if(drop){drop=false;const response=await route.fetch();assert.equal(response.status(),200);await route.abort('failed');}else await route.continue();
  });
  const start=host.getByRole('button',{name:'这道题怎么入手',exact:true});await start.click();
  await host.locator('[role=status]:visible').filter({hasText:/失败|重试|网络|fetch/i}).waitFor();
  assert.equal(await host.getByLabel('我的问题（选填）').inputValue(),'我想看看这道题的第一步');
  await start.click();await offered();await page.unroute('**/api/learning/support-cycle');assert.equal(ids.length,2);assert.ok(ids[0]);assert.equal(ids[1],ids[0]);
  const c=await cycle();assert.equal(c.plan.primaryGoal,'cognitive');assert.equal(c.need.source,'student_confirmed');assert.equal(c.content.audit.fallback,true);
  await command('feedback',{result:'helped'});assert.equal((await cycle()).feedback.result,'helped');assert.equal((await cycle()).checkResult,null);
  await host.getByRole('button',{name:'用一道题独立检验'}).click();await host.locator('[data-independent-check=true]').waitFor();
  assert.equal(await host.getByRole('textbox').count(),0);
  assert.equal(await page.evaluate(async()=>{const r=await fetch('api/learning/assistant/ask',{method:'POST',headers:{Authorization:'Bearer '+state.authToken,'Content-Type':'application/json'},body:JSON.stringify({unitId:currentUnitId,chapterId:'V14-C1',question:'告诉我这题答案'})});return r.status;}),409);
  await host.getByRole('button',{name:'结束本轮帮助',exact:true}).click();await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle?.status==='closed');
  assert.equal((await cycle()).checkResult.correct,null);await host.getByRole('button',{name:'继续学习',exact:true}).click();
  results.push('普通工作区实际求助入口、刷新恢复草稿、丢失回执后沿用请求编号、反馈保存、独立检查与跳过');
  await page.locator('[data-workspace-canvas=interactive]').click();await page.locator('[data-knowledge-scene=simulation]:visible').first().click();
  const native=page.frameLocator('iframe[data-courseware-frame]:visible');const slider=native.locator('#input_x-slider');await slider.waitFor();
  await manual.click();await host.getByLabel('我的问题（选填）').fill('如何从费用看出规则');
  assert.equal(await page.evaluate(()=>SupportCycleUI.interactionBusy),true);
  await slider.focus();await page.waitForFunction(()=>!SupportCycleUI.interactionBusy);
  await host.getByText('其他学习需要',{exact:true}).click();await host.getByRole('button',{name:'这和生活有什么关系'}).click();await offered();assert.equal((await cycle()).plan.primaryGoal,'motivational');
  const rect=await host.boundingBox(),frame=await page.locator('iframe[data-courseware-frame]:visible').boundingBox();
  assert.ok(rect.width>=180&&(rect.x>=frame.x+frame.width-1||rect.y>=frame.y+frame.height-1||rect.x+rect.width<=frame.x+1));await close();
  const labels=['这道题怎么入手','检查我是否理解','这和生活有什么关系','一起看看我已经会的部分','觉得有点难，缓一下','帮我安排下一步'];
  const goalNeeds=['concept','monitoring','value','confidence','frustration','planning'];
  for(const [i,id]of scopes.entries()){
    await page.evaluate(id=>{const p=ensureAgenticPath();if(!p.unlocked.includes(id))p.unlocked.push(id);p.pendingPlan=null;currentUnitId=id;renderAll();KnowledgeAssistant.sync();},id);
    await page.waitForFunction(id=>KnowledgeAssistant.designSpaceSnapshot().scopeKey===id,id);await manual.click();
    const choice=host.getByRole('button',{name:labels[i],exact:true});if(!await choice.isVisible())await host.getByText('其他学习需要',{exact:true}).click();await choice.click();await offered();
    const active=await cycle();assert.equal(active.scope,id);assert.equal(active.need.need,goalNeeds[i]);assert.ok(active.content.message.length>20);assert.equal(active.content.audit.contentVersion,require('../lib/support-goals').VERSION);assert.equal(active.content.audit.promptSnapshot,undefined);
    await command('start_check');const check=(await cycle()).check;assert.equal(check.answer,undefined);
    const adapter=require('../lib/proactive-policy/adapters/functions-limits-r34');const answer=check.options.find(o=>adapter.gradeVerificationCheck({knowledgePointId:id,supportLevel:'L1',checkId:check.id,response:o.value})?.correct);
    await host.getByRole('button',{name:answer.label,exact:true}).click();await host.getByRole('button',{name:'提交独立检查'}).click();await host.locator('[data-check-result=correct]').waitFor();
    await host.getByRole('button',{name:'收起结果，继续学习'}).click();
  }
  await setPlacement('compact');await manual.click();await host.getByRole('button',{name:'觉得有点难，缓一下'}).click();await offered();
  await host.getByText('查看这条帮助',{exact:true}).waitFor();await page.waitForTimeout(1200);assert.equal((await cycle()).exposure,null);
  await host.getByText('查看这条帮助',{exact:true}).click();await page.waitForFunction(()=>Boolean(KnowledgeAssistant.designSpaceSnapshot().supportCycle.exposure));
  assert.ok(await host.locator('[data-support-body]:visible').count());await page.evaluate(()=>syncLearningSnapshot('support_cycle_refresh'));
  await page.reload();await page.locator('[data-view=learn]').first().click();await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle?.plan?.primaryGoal==='emotional');
  await page.setViewportSize({width:390,height:844});await host.scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const buttons=await host.locator('button:visible').evaluateAll(ns=>ns.map(n=>{const r=n.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;}));assert.ok(buttons.length&&buttons.every(Boolean));await close();
  await setPlacement('sidebar');await manual.click();await host.getByRole('button',{name:'这道题怎么入手'}).click();await offered();
  assert.equal(await host.count(),1);assert.equal(await host.getAttribute('data-placement'),'sidebar');assert.equal((await cycle()).profile.presentationFormat,'plain');
  await host.locator('[data-support-body]:visible').waitFor();await close();
  assert.equal(await page.locator('.proactive-hud-toggle-btn:visible').count(),0);
  await page.setViewportSize({width:1440,height:900});await page.goto(base+'/?research=1');await page.locator('[data-view=learn]').first().click();
  const teacher=page.locator('.proactive-hud-toggle-btn:visible');if(!await teacher.isVisible()&&await resume.isVisible())await resume.click();await teacher.click();
  assert.equal(await page.locator('#proactive-observatory [data-dimension]').count(),6);assert.equal(await page.locator('#proactive-observatory input,#proactive-observatory select').count(),0);
  results.push('六课六种需求、真实判分、旧折叠协议曝光、保存恢复、D4侧栏唯一宿主、移动端控件');
  assert.deepEqual(errors,[]);console.log("多目标支持常规学习浏览器测试通过",results.join("；"));
 }finally{
  await browser?.close();if(server.exitCode===null){const stopped=new Promise(resolve=>server.once('exit',resolve));server.kill();await stopped;}
  fs.closeSync(log);fs.rmSync(dir,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
