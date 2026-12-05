'use strict';

// Run against a disposable local review service; --live also checks the delivered provider.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const preferences = require('../app/shared/learner-preferences');
const base = process.env.ZHIDI_LOCAL_URL || '';
assert.match(base, /^http:\/\/(?:127\.0\.0\.1|localhost):\d+\//, 'Set ZHIDI_LOCAL_URL to the isolated review service');
const live = process.argv.includes('--live');
const sizes = [[1440,900], [1280,800], [390,844]];
const button = (host,name) => host.getByRole('button',{name,exact:true});
const hosts = '.task-support-panel:visible,.learning-support-surface:visible';
const failures = [];
let liveReplies=0;
async function screenshot(page,name){
  if(!process.env.ZHIDI_QA_OUTPUT)return;
  const fs=require('node:fs'),path=require('node:path');
  fs.mkdirSync(process.env.ZHIDI_QA_OUTPUT,{recursive:true});
  await page.screenshot({path:path.join(process.env.ZHIDI_QA_OUTPUT,name+'.png')});
}

async function learner(browser, placement, authority, unit='GH-01-K01',followup='followup',depth='hint') {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>failures.push(error.message));
  page.on('console',msg=>{if(msg.type()==='error') failures.push(msg.text().replace(/https?:\/\/\S+/g,'[页面资源]'));});
  page.on('response',r=>{if(r.status()>=400)failures.push(`${r.status()} ${new URL(r.url()).pathname}`);});
  await page.goto(base+'?study=B');
  await page.getByLabel('体验环节').selectOption(unit);
  await button(page,'进入环节').click();
  await page.waitForFunction(id=>getUnit()?.id===id&&KnowledgeAssistant.designSpaceSnapshot().loaded,unit);
  const profile=await page.evaluate(async ({placement,authority,defaults,followup,depth})=>{
    const headers={Authorization:'Bearer '+state.authToken,'Content-Type':'application/json'};
    const url='api/learning/learner-preferences';
    const prior=(await (await fetch(url,{headers})).json()).data.record;
    const answers=structuredClone(prior?.answers||defaults);
    for(const [id,a] of Object.entries(answers)){a.value=({D1:'standard',D2:'boundary',D3:depth,D4:placement,D5:authority,D6:followup})[id];a.reason='try';}
    const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({answers,expectedRevision:prior?.revision||0})});
    if(!r.ok)throw Error('preference save '+r.status);
    await KnowledgeAssistant.reloadLearnerPolicy();return (await r.json()).data.record.profile;
  },{placement,authority,defaults:preferences.defaults(),followup,depth});
  assert.equal(profile.placement,placement);assert.equal(profile.authorityLevel,authority==='ask'?'A1':'A2');
  return page;
}

async function coreIntervention(page,authority,placement,submissions=['4','6']) {
  const next=page.locator('#learning-action-dock [data-learning-primary-action]:visible');
  for(let i=0;i<5;i++){
    await page.waitForFunction(()=>['lecture_next','enter_interaction','attempt_interaction'].includes(LearningWorkspace.knowledgePrimaryAction()?.kind));
    const kind=await page.evaluate(()=>LearningWorkspace.knowledgePrimaryAction().kind);
    if(kind==='attempt_interaction')break;
    await next.click();if(kind==='enter_interaction')break;
  }
  const frame=page.frameLocator('[data-original-core-task] iframe[data-core-scene=true]');
  await frame.locator('#input-grid button').filter({hasText:/^2$/}).click();
  for(const wrong of submissions){
    await frame.locator('#out-a').fill('5');await frame.locator('#out-b').fill(wrong);
    await frame.locator('button[onclick="submitComparison()"]').click();
  }
  if(submissions.at(-1)==='7')await frame.locator('#options-container button').filter({hasText:'只是公式的写法不同'}).click();
  await page.waitForFunction(kind=>{const s=KnowledgeAssistant.designSpaceSnapshot();return kind==='ask'?s.supportCycle?.status==='awaiting_confirmation':s.offer?.authority.level==='A2';},authority,{timeout:30000}).catch(async error=>{
    const info=await page.evaluate(()=>{const s=KnowledgeAssistant.designSpaceSnapshot();return {scene:s.sceneType,profile:s.researchControls?.profile?.authorityLevel,cycle:s.supportCycle?.status,offer:s.offer?.kind,phase:s.policyState?.lifecycle?.phase,reasons:s.observation?.d2?.reasons};});
    throw Error(`${error.message} ${JSON.stringify(info)}`);
  });
  const host=page.locator(hosts),notice=page.locator('#workspace-support-notice:visible');
  await host.or(notice).first().waitFor();
  if(placement==='sidebar'&&!await host.count())await notice.click();
  await host.waitFor();assert.equal(await host.count(),1);assert.equal(await host.getAttribute('data-placement'),placement);
  return host;
}

async function visibleStart(locator) {
  await locator.waitFor({state:'visible'});
  await locator.page().waitForFunction(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  const seen=await locator.evaluate(n=>{
    const rect=n.getBoundingClientRect();const x=Math.max(0,rect.left)+Math.min(15,rect.width/2),y=rect.top+Math.min(12,rect.height/2);
    const hit=document.elementFromPoint(x,y);return {seen:hit===n||n.contains(hit),top:Math.round(rect.top),height:Math.round(rect.height),hit:hit?.className?.toString().slice(0,90)};
  });
  assert.ok(seen.seen,`${await locator.textContent().then(t=>t.slice(0,48))} outside readable area: ${JSON.stringify(seen)}`);
}

async function geometry(page,host,invite){
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if(!await host.isVisible()){
      const entry=page.locator(width<=1180?'.workspace-mobile-nav [data-workspace-pane=assistant]:visible,#workspace-tools-toggle[aria-expanded=false]:visible,#workspace-support-notice:visible':'#workspace-support-notice:visible,#workspace-tools-toggle[aria-expanded=false]:visible');
      await host.or(entry).first().waitFor();
      if(!await host.isVisible())await entry.first().click();
    }
    await host.waitFor();
    assert(await host.evaluate(n=>n.scrollWidth<=n.clientWidth+2&&document.documentElement.scrollWidth<=innerWidth+1));
    if(invite){
      const group=host.getByRole('group',{name:'回应知点邀请'});await group.scrollIntoViewIfNeeded();
      const [primary,left,right]=await page.waitForFunction(()=>{
        const g=[...document.querySelectorAll(':is(.task-support-panel,.learning-support-surface) [aria-label="回应知点邀请"]')].find(n=>n.getBoundingClientRect().height>0);
        if(!g||g.children.length!==3)return false;
        return [...g.children].map(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return {x:r.x,y:r.y,w:r.width,h:r.height,margin:[s.marginLeft,s.marginRight,s.marginTop,s.marginBottom],bg:s.backgroundColor};});
      }).then(h=>h.jsonValue());
      for(const b of [primary,left,right])assert.deepEqual(b.margin,['0px','0px','0px','0px'],JSON.stringify(b));
      assert.equal(left.y,right.y);assert.ok(primary.y+primary.h<left.y&&Math.abs(left.w-right.w)<1);
      assert.ok(Math.abs(primary.w-left.w-right.w-8)<2);assert.notEqual(primary.bg,left.bg);
      if(width===390){
        const bar=await page.evaluate(()=>{
        const nav=document.querySelector('.workspace-mobile-nav'),header=document.querySelector('.app-header');
          return {scroll:scrollY,header:header.getBoundingClientRect().bottom,nav:nav.getBoundingClientRect().top,sticky:getComputedStyle(nav).position,inset:getComputedStyle(nav).top};
        });
        if(bar.scroll&&bar.sticky==='sticky')assert(Math.abs(bar.header-bar.nav)<3,JSON.stringify(bar));
      }
    }
    await screenshot(page,`${await host.getAttribute('data-placement')}-${invite?'invitation':'cue'}-${width}`);
  }
  await page.setViewportSize({width:1440,height:900});
}

// Delay dispatch at the network boundary so the pending state can be inspected even on localhost.
// Continue the original request and read the real server response in every case.
async function turn(page,host,control,question,action,expectedLevel) {
  const cycle=['report','feedback'].includes(action),endpoint=cycle?'/support-cycle':'/assistant/ask';
  const matches=req=>req.method()==='POST'&&req.url().endsWith(endpoint)&&(!cycle||req.postDataJSON()?.action===action);
  const routePattern='**/api/learning'+endpoint;
  let release, count=0;const gate=new Promise(resolve=>{release=resolve;});
  const intercept=async route=>{if(matches(route.request())){count++;await gate;}await route.continue();};
  await page.route(routePattern,intercept);
  try{
    const response=page.waitForResponse(r=>matches(r.request()),{timeout:65000});
    const request=page.waitForRequest(matches);
    await control.click();const sent=(await request).postDataJSON();assert.equal(cycle?sent.note:sent.question,question);
    const mine=host.locator('.task-student-message:visible,.knowledge-message.user:visible').filter({hasText:question}).last();
    await visibleStart(mine);
    const pending=host.locator('[role=status]:visible,.knowledge-message.assistant:visible').filter({hasText:/正在|准备回复/}).last();await pending.waitFor();
    const pageTop=await page.evaluate(()=>scrollY);
    release();const delivered=await response;assert.equal(delivered.status(),200);
    await page.waitForFunction(()=>{const s=KnowledgeAssistant.designSpaceSnapshot();return !s.busy&&!s.supportBusy;},null,{timeout:65000});
    assert.equal(count,1,'one activation makes one teaching request');
    const answer=cycle?host.locator('.support-goal-message:not(.support-inquiry) [data-support-body]:visible'):host.locator('.task-conversation-reply[data-latest-reply] > [role=note]:visible,.knowledge-message.assistant[data-latest-reply]:visible').last();
    await visibleStart(mine);await visibleStart(answer);
    const text=await answer.innerText();assert.ok(text.trim().length>=10);
    const info=await page.evaluate(cycle=>{
      const s=KnowledgeAssistant.designSpaceSnapshot();
      if(cycle){
        const {content,plan}=s.supportCycle,{audit,message,nextStep}=content;
        return {
          provider:audit.provider,fallback:audit.fallback,level:plan.knowledgeScaffoldLevel,guard:audit.responseGuard,
          reason:audit.reason,reportedModel:audit.model?.reportedModel,exampleSource:audit.exampleSource,
          nextStepRepaired:audit.nextStepRepaired,reply:nextStep&&!message.includes(nextStep)?message+' '+nextStep:message
        };
      }
      const last=s.taskMessages.at(-1);
      return {provider:last.provider,fallback:last.fallback,reply:last.content};
    },cycle);
    if(!cycle){
      const done=(await delivered.text()).trim().split('\n').map(line=>JSON.parse(line)).find(e=>e.type==='done');
      const audit=done?.message?.modelAudit;
      assert.equal(audit?.replacedModelText,undefined,'rejected model text must stay out of the learner stream');
      if(audit?.reportedModel)info.reportedModel=audit.reportedModel;
      if(audit?.exampleSource)info.exampleSource=audit.exampleSource;
      if(audit?.responseValidation?.valid===false)info.issues=audit.responseValidation.issues;
    }
    if(expectedLevel){if(cycle)assert.equal(info.level,expectedLevel);if(expectedLevel==='L5')assert.match(text,/\d|(?:输入|输出|加|高度|读数|靠近|趋向|点值为|得到|由|从)[负零一二三四五六七八九十]/);}
    if(live){
      if(info.guard==='unfinished_interactive_stage'){assert.equal(info.provider,'courseware');assert(info.reportedModel);}
      else if(info.provider==='course-math-guard'){assert(info.reportedModel);assert(info.issues?.length);}
      else {assert(!info.fallback&&!['mock','courseware','fallback','grounding-guard','conversation-control'].includes(info.provider),JSON.stringify(info));liveReplies++;}
    }
    assert(Math.abs(await page.evaluate(()=>scrollY)-pageTop)<3,'a reply should scroll inside help without moving the page');
    console.log(JSON.stringify({question,placement:await host.getAttribute('data-placement')||'chat',action,...info}));
    await screenshot(page,`reply-${page.viewportSize().width}-${await host.getAttribute('data-placement')||'chat'}`);
    return info;
  }finally{release();await page.unroute(routePattern,intercept);}
}

async function askCase(browser,placement,preset,follow,measure){
  const page=await learner(browser,placement,'ask');
  try{
    const host=await coreIntervention(page,'ask',placement);
    if(measure)await geometry(page,host,true);
    const width=preset.includes('例子')?390:preset==='opening'?1440:1280;
    await page.setViewportSize({width,height:width===390?844:width===1280?800:900});
    await host.waitFor();
    const opening=preset==='opening';await host.getByText('为什么现在提醒？ · 换个问题问',{exact:true}).click();
    const control=opening?host.locator('.task-opening-questions button').first():button(host,preset);
    const text=await control.innerText();await turn(page,host,control,text,'report',opening?'L2':preset.includes('例子')?'L5':preset.includes('步骤')?'L3':'L2');
    await turn(page,host,button(host,follow),follow,'feedback',follow.includes('例子')?'L5':'L3');
    const prior=host.locator('.support-earlier-rounds');await prior.locator('summary').click();
    assert((await prior.innerText()).includes(text));await prior.locator('summary').click();
    assert.equal(await host.locator('[data-support-choice=followup]').count(),0);
    assert.equal(await page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().researchControls.profile.initialSupportLevel),'L2');
    const typed='我想核对刚才算乙的那一步。';await host.locator('.task-response-form textarea').fill(typed);
    await turn(page,host,host.locator('.task-response-form [type=submit]'),typed,'ask');
    await button(host,'用一道题独立检验').click();await host.locator('[data-independent-check=true]').waitFor();
    await screenshot(page,`check-${width}-${placement}`);
    if(placement==='inline')assert(await host.evaluate(n=>{const r=n.getBoundingClientRect(),p=n.parentElement.getBoundingClientRect();return r.width>=Math.min(550,p.width-5)&&Math.abs((r.x+r.width/2)-(p.x+p.width/2))<5;}),'centered independent check');
  }finally{await page.close();}
}
async function stopCase(browser,authority,followup='stop'){
  const page=await learner(browser,'inline',authority,'GH-01-K01',followup);
  try{
    const host=await coreIntervention(page,authority,'inline',followup==='adaptive'?['6']:undefined);
    if(followup==='adaptive')assert.equal(await page.evaluate(()=>{const s=KnowledgeAssistant.designSpaceSnapshot();return (s.offer||s.supportCycle).errorFocus;}),'slip');
    if(authority==='ask'){
      await host.getByText('为什么现在提醒？ · 换个问题问',{exact:true}).click();
      await turn(page,host,button(host,'这道题怎么入手'),'这道题怎么入手','report','L2');
    }
    assert.equal(await button(host,'再拆细一点').count(),0);
    const question='看同类例子';await host.locator('.task-response-form textarea').fill(question);
    await turn(page,host,host.locator('.task-response-form [type=submit]'),question,'ask','L5');
    assert.equal(await button(host,'看同类例子').count(),0);
  }finally{await page.close();}
}
async function cueCase(browser,placement){
  const page=await learner(browser,placement,'cue');
  try{
    const host=await coreIntervention(page,'cue',placement);await geometry(page,host,false);
    await page.setViewportSize(placement==='inline'?{width:390,height:844}:{width:1280,height:800});await host.waitFor();
    const label=placement==='inline'?'再拆细一点':'看同类例子';
    const {reply}=await turn(page,host,button(host,label),label,'ask',placement==='inline'?'L3':'L5');
    if(placement==='sidebar'){
      // The learner already tried input 2. Repeating the expression for that input is not a separate example.
      const exampleText=reply.split(/回到(?:你|本|这|原|当前|课件)/)[0];
      const numericInputs=Array.from(exampleText.matchAll(/(?:输入|换成|x\s*=)\s*(?:为|是|取)?\s*([−-]?\d+(?:\.\d+)?|负?[零一二两三四五六七八九十百]+)/gi),m=>m[1]);
      const differentCase=numericInputs.length?numericInputs.some(input=>Number(input)!==2&&!['二','两'].includes(input)):
        /(?:另|例如|比如|假设|例子)/.test(exampleText)&&/[\d零二三四五六七八九十百]/.test(exampleText);
      assert(differentCase,
        'the explicit example should introduce another numeric case: '+reply);
    }
    assert.equal(await button(host,label).count(),0,'D6 budget survives the transition from offered to accepted');
  }finally{await page.close();}
}
async function quizCase(browser,placement,authority,legacy=false,fromInvitation=false){
  const page=await learner(browser,placement,authority,'GH-01-K02');
  try{
    // Enter the target assessment in the local rehearsal; submission, intervention and chat use the real APIs.
    const unit='GH-01-K02-formative';
    await page.evaluate(async id=>{ensureAgenticPath().pendingPlan=null;agenticUnlockUnit(id,'synthetic_quiz_review');selectUnit(id);await syncLearningSnapshot('synthetic_quiz_review');},unit);
    if(legacy){
      await page.route(/\/api\/learning\/(?:assistant\/intervention|proactive\/state)(?:\?|$)/,async route=>{
        const response=await route.fetch(),data=await response.json();
        for(const offer of [data.decision,...(data.study?.directOffers||[]),...(data.data?.directOffers||[])]){
          if(offer?.intervene){assert(offer.body);delete offer.assistantPrompt;}
        }
        await route.fulfill({response,json:data});
      });
    }
    const bank=require('../lib/assessments/functions-limits-registry');
    const questions=bank.formative(1,bank.version);
    for(const q of questions){
      const card=page.locator(`.question-card[data-question="${q.id}"]`),wrong=q.options.find(o=>!q.answer.includes(o.value));
      await card.locator(`input[value="${wrong.value}"]`).check();
    }
    await page.locator('[data-submit-quiz]:visible').click();
    await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().offer?.questionId,null,{timeout:30000});
    const host=page.locator(hosts),offer=await page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().offer);
    if(legacy)assert.equal(offer.assistantPrompt,undefined);
    const notice=page.locator('#workspace-support-notice:visible');
    await host.or(notice).first().waitFor();if(!await host.isVisible())await notice.click();
    await geometry(page,host,authority==='ask');
    if(fromInvitation)await host.getByText('为什么现在提醒？ · 换个问题问',{exact:true}).click();
    else if(authority==='ask')await button(host,'请知点点拨一下').click();
    const option=host.locator(fromInvitation?'.task-opening-questions button':'.knowledge-proactive-reply-options button').first();
    await option.waitFor();const question=await option.innerText();
    await turn(page,host,option,question,'ask');
    assert.equal(await host.locator('.knowledge-proactive-reply-options button:visible').count(),0);
    assert.equal(await page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().replyQuestionId),offer.questionId);
  }finally{await page.close();}
}
async function invitationControls(browser){
  for(const [name,expected,placement] of [
    ['我先自己试','student_declined','sidebar'],
    ['5 分钟后再看','inquiry_postponed','inline'],
    ['本节免打扰','student_or_protocol_disabled','inline']
  ]){
    const page=await learner(browser,placement,'ask');
    try{
      const host=await coreIntervention(page,'ask',placement);
      const active=await page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle);
      const heading=host.locator('.task-support-heading,.support-surface-header');
      await button(heading,'先收起 ▾').click();
      await host.locator('.support-inquiry').waitFor({state:'hidden'});
      assert.deepEqual(await page.evaluate(()=>{
        const c=KnowledgeAssistant.designSpaceSnapshot().supportCycle;return [c.id,c.status,c.blockedUntil];
      }),[active.id,active.status,active.blockedUntil]);
      await button(page,'知点 · 本轮点拨进行中 · 点此继续').click();
      if(name==='本节免打扰')await host.getByText('为什么现在提醒？ · 换个问题问',{exact:true}).click();
      await button(host,name).click();
      await page.waitForFunction(reason=>KnowledgeAssistant.designSpaceSnapshot().supportCycle?.closeReason===reason,expected);
      const after=await page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle);
      if(expected==='student_declined')assert.equal(Date.parse(after.blockedUntil)-Date.parse(after.responseAt),90000);
      if(expected==='inquiry_postponed'){
        assert.equal(Date.parse(after.blockedUntil)-Date.parse(after.responseAt),300000);
        await page.getByText('已暂缓提醒：接下来 5 分钟内不再主动弹出，你随时可点知点提问。',{exact:true}).filter({visible:true}).first().waitFor();
      }
      if(expected==='student_or_protocol_disabled')await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().muted);
      if(expected!=='student_declined'){
        await page.evaluate(()=>KnowledgeAssistant.open({focus:false}));
        const chat=page.locator('.knowledge-assistant-panel:visible');
        const question='为什么同一个输入只能有一个输出？';
        await chat.locator('[data-knowledge-input]').fill(question);
        await turn(page,chat,chat.locator('[data-knowledge-send]'),question,'ask');
      }

    }finally{await page.close();}
  }
}

async function manualCase(browser){
  const page=await learner(browser,'sidebar','cue');
  try{
    await page.evaluate(()=>KnowledgeAssistant.open({focus:false}));
    const host=page.locator('.knowledge-assistant-panel:visible'),start=host.locator('[data-knowledge-quick] button').first();
    await turn(page,host,start,await start.innerText(),'ask');
    const rephrase=host.locator('[data-assistant-intent=rephrase]').last();
    if(!await rephrase.count()){
      const typed='为什么同一个输入只能有一个输出？';await host.locator('[data-knowledge-input]').fill(typed);await turn(page,host,host.locator('[data-knowledge-send]'),typed,'ask');
    }
    await turn(page,host,rephrase,'请换一种方式解释刚才这部分，尽量更直观一些。','ask');
    const self=host.locator('[data-assistant-intent=self_check]').last();await self.click();assert.equal(await host.locator('[data-knowledge-input]').inputValue(),'我理解为：');
    await turn(page,host,host.locator('[data-assistant-intent=practice]').last(),'请围绕刚才的内容出一道小题，先不要给答案。','ask');
    assert.equal(await host.locator('[data-knowledge-input]').inputValue(),'我理解为：');
  }finally{await page.close();}
}
async function issueArchivedMasteryActivity(page, point) {
  // The current independent challenge and the archived optional-help flow are separate surfaces.
  const challenge=page.locator('[data-challenge-mode=mastery_no_hint]');
  if(await challenge.isVisible())await button(challenge,'收起挑战').click();
  const result = await page.evaluate(async unitId => {
    await analyticsFlushUntilSettled();
    const sceneType = CoreLearningTask.originalScenes[unitId].sceneType;
    const response = await fetch('api/learning/assistant/intervention', {
      method: 'POST', headers: { Authorization: 'Bearer '+state.authToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({ chapterId: 'V14-C1', unitId, sceneType, signal: { kind: 'mastery_enrichment' } })
    });
    const payload = await response.json();
    await KnowledgeAssistant.reloadLearnerPolicy();
    return { status: response.status, reasons: payload.study?.observation?.d2?.reasons, code: payload.code };
  }, point);
  assert.equal(result.status,200,JSON.stringify(result));
  return result;
}

async function activityCase(browser,point,kind){
  const page=await learner(browser,'inline','ask',point);
  try{
    await require('./test-three-arm-browser').nativeLesson(page,point,'',{openQuiz:false});
    // Batch 3 offers an independent challenge after mastery. Exercise the archived optional-activity path with a server-issued offer.
    const issued=await issueArchivedMasteryActivity(page,point);
    const host=page.locator(hosts);
    await host.getByText('为什么现在提醒？ · 换个问题问',{exact:true}).click().catch(error=>{throw Error(error.message+' '+JSON.stringify(issued));});
    const label='看个简单例子对照';
    await turn(page,host,button(host,label),label,'report','L5');
    const a=await page.evaluate(()=>KnowledgeAssistant.designSpaceSnapshot().supportCycle.content.activity);
    assert.equal(a.kind,kind);await host.getByText(a.title,{exact:true}).first().click();
    const items=kind==='checklist'?[...a.items,a.items.at(-1)]:a.items;
    for(const item of items){
      const selected=host.locator(`[data-support-choice="${item.id}"]`);
      const receipt=page.waitForResponse(r=>r.url().endsWith('/support-cycle')&&r.request().postDataJSON()?.itemId===item.id);
      await selected.click();assert.equal((await receipt).status(),200);
      await page.waitForFunction(()=>!SupportCycleUI.busy);
      const detail=host.locator('.support-activity-detail:visible');
      await visibleStart(detail);assert((await detail.innerText()).includes(item.body));
      assert((await selected.getAttribute('class')).includes('is-current'));
    }
    console.log('Activity',point,kind,items.length,'recorded choices');
  }finally{await page.close();}
}
async function cueActivityReceipt(browser, restoredActivity=false){
  const point='GH-01-K01',page=await learner(browser,'sidebar','cue',point,'followup','example');
  try{
    if(restoredActivity){
      // Older help cards carried this optional example on the direct cue itself.
      // Keep the issued decision, activity, item IDs and backend receipts for the real learner clicks.
      await page.route(/\/api\/learning\/proactive\/state(?:\?|$)/,async route=>{
        const response=await route.fetch(),data=await response.json();
        for(const offer of data.data?.directOffers||[]){
          if(offer?.kind==='mastery_enrichment'&&offer.activity?.kind==='compare'){
            offer.kind='repeated_parameter';
            offer.title='看看另一组输入和输出';
            offer.body='选一个关于函数规则的问题，对照两组输入的结果。';
            offer.assistantPrompt=offer.body;
          }
        }
        await route.fulfill({response,json:data});
      });
    }
    await require('./test-three-arm-browser').nativeLesson(page,point,'',{openQuiz:false});
    // Batch 3 offers an independent challenge after mastery. Exercise the archived optional-activity path with a server-issued offer.
    const issued=await issueArchivedMasteryActivity(page,point);
    await page.waitForFunction(()=>KnowledgeAssistant.designSpaceSnapshot().offer?.activity?.items.length).catch(error=>{throw Error(error.message+' '+JSON.stringify(issued));});
    const selection=await page.evaluate(()=>{
      const offer=KnowledgeAssistant.designSpaceSnapshot().offer,activity=offer.activity,item=activity.items[0];
      return {activityId:activity.id,expected:item.id,decisionId:offer.decisionId,body:item.body};
    });
    if(restoredActivity){
      await page.reload();
      await page.waitForFunction(id=>{const offer=KnowledgeAssistant.designSpaceSnapshot().offer;return offer?.decisionId===id&&offer.kind==='repeated_parameter';},selection.decisionId);
      const host=page.locator(hosts),notice=page.locator('#workspace-support-notice:visible');
      await host.or(notice).first().waitFor();if(!await host.isVisible())await notice.click();
      await host.locator('.support-activity-details > summary').click();
      const receipt=page.waitForResponse(r=>r.url().endsWith('/activity')&&r.request().postDataJSON()?.itemId===selection.expected);
      const choice=host.locator(`[data-support-choice="${selection.expected}"]`);
      await choice.click();assert.equal((await receipt).status(),200);
      const detail=host.locator('.support-activity-detail:visible');
      await visibleStart(detail);assert((await detail.innerText()).includes(selection.body));
      assert((await choice.getAttribute('class')).includes('is-current'));
    }else{
      const result=await page.evaluate(async({activityId,expected,decisionId})=>{
        const {activityState}=await KnowledgeAssistant.proactiveActivityRequest({decisionId,activityId,operation:'select',itemId:expected});
        return activityState.selected;
      },selection);
      assert.equal(result,selection.expected);
    }
    await page.reload();
    await page.waitForFunction(({decisionId,expected})=>{const offer=KnowledgeAssistant.designSpaceSnapshot().offer;return offer?.decisionId===decisionId&&offer.activityState?.selected===expected;},selection);
    console.log('Direct cue activity receipt restored after reload',restoredActivity?'from a visible option':'from the activity endpoint');
  }finally{await page.close();}
}
if(require.main===module)(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const cases={manual:()=>manualCase(browser),opening:()=>askCase(browser,'inline','opening','再拆细一点',true),hint:()=>askCase(browser,'sidebar','这道题怎么入手','看同类例子',true),steps:()=>askCase(browser,'inline','帮我拆成小步骤','看同类例子',false),example:()=>askCase(browser,'sidebar','看个简单例子对照','再拆细一点',false),cueInline:()=>cueCase(browser,'inline'),cueSidebar:()=>cueCase(browser,'sidebar')};
    cases.invitationControls=()=>invitationControls(browser);
    cases.quizAsk=()=>quizCase(browser,'inline','ask');
    cases.quizCue=()=>quizCase(browser,'sidebar','cue',true);
    cases.quizAskSidebar=()=>quizCase(browser,'sidebar','ask',false,true);
    cases.quizCueInline=()=>quizCase(browser,'inline','cue');
    cases.askStop=()=>stopCase(browser,'ask');cases.cueStop=()=>stopCase(browser,'cue');
    cases.cueActivityReceipt=()=>cueActivityReceipt(browser);
    cases.cueActivityButton=()=>cueActivityReceipt(browser,true);
    for(const [point,kind] of [['GH-01-K01','compare'],['GH-01-K02','steps'],['GH-01-K03','cases'],['GH-02-K03','checklist']]){
      cases['activity-'+kind]=()=>activityCase(browser,point,kind);
    }
    const selected=process.argv.slice(2).filter(s=>s!=='--live');
    for(const key of selected.length?selected:Object.keys(cases)){console.log('Testing',key);await cases[key]();}
    if(live)assert(liveReplies>0,'expected a real model reply visible to the learner');
    assert.deepEqual(failures,[]);console.log('PASS intervention panel replies, pending state, visibility, configuration and layout');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

module.exports={learner,coreIntervention,stopCase};
