(function(global){
  'use strict';
  const VERSION='workspace-tour-v11',PREVIOUS_VERSIONS=['workspace-tour-v10','workspace-tour-v9','workspace-tour-v8'],FIRST='GH-01-K01',seen=new Set();
  const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
  const identity=()=>{const s=global.KnowledgeAssistant?.designSpaceSnapshot?.();return s?.signedIn?s.ownerKey+':'+s.generation:'';};
  const read=key=>{try{return [VERSION,...PREVIOUS_VERSIONS].some(version=>localStorage.getItem(version+':'+key)==='done');}catch{return false;}};
  const mark=key=>{seen.add(key);try{localStorage.setItem(VERSION+':'+key,'done');}catch{}};
  const preparing=()=>['orientation','configuration'].includes(global.LearnerSetup?.preparation?.stage)||global.LearnerSetup?.enrollment?.stage==='configuration';
  let panel=null,finish=null,owner='',step=0,requiredTour=false,orientation=null,answers={},saving=false,opening=null,openingRequired=false,progressKey='',previousFocus=null,sandboxStage=0;
  const baseSteps=[
    ['learn','每节课怎么学？','先看讲解，再动手练习，最后完成检测。页面底部会显示下一步。'],
    ['sandbox','动手练习知点的用法','按顺序完成三个操作。']
  ];
  let steps=baseSteps;
  function currentProgressKey(){
    const run=global.ThreeArmStudyUI?.run?.id||global.LearnerSetup?.enrollment?.id||'ordinary';
    return VERSION+':progress:'+identity()+':'+run+':'+(requiredTour?'required':'optional');
  }
  function readProgress(key){
    try{
      for(const version of [VERSION,...PREVIOUS_VERSIONS]){
        const saved=JSON.parse(localStorage.getItem(key.replace(VERSION,version))||'null');
        if(saved?.version===1&&Number.isInteger(saved.step)&&saved.step>=0&&saved.step<steps.length)return saved;
      }
      if(!requiredTour)return null;
      const run=global.ThreeArmStudyUI?.run?.id||global.LearnerSetup?.enrollment?.id||'ordinary';
      const prefix=PREVIOUS_VERSIONS.at(-1)+':progress:'+identity()+':'+run+':';
      for(let i=0;i<localStorage.length;i++){
        const legacyKey=localStorage.key(i);if(!legacyKey?.startsWith(prefix))continue;
        const prior=JSON.parse(localStorage.getItem(legacyKey)||'null');if(!Number.isInteger(prior?.step))continue;
        const priorStep=legacyKey.slice(prefix.length).split('-')[prior.step];
        const mapped=['assistant','notes','help'].includes(priorStep)?1:['settings','confirm'].includes(priorStep)?2:0;
        return {version:1,step:mapped,answers:{}};
      }
    }catch{}
    return null;
  }
  function saveProgress(){
    if(!panel?.isConnected||owner!==identity()||progressKey!==currentProgressKey())return;
    try{localStorage.setItem(progressKey,JSON.stringify({version:1,step,answers,sandboxStage,updatedAt:new Date().toISOString()}));}catch{}
  }
  function log(action,data={}){if(typeof trackLearningEvent==='function')Promise.resolve(trackLearningEvent('operation_guide_'+action,{guideVersion:VERSION,...data},false)).catch(()=>{});}
  function canPreview(unit){return unit?.id===FIRST&&preparing()&&owner===identity()&&Boolean(panel?.isConnected||seen.has(owner)||read(owner));}
  function close(completed=false){
    if(!panel)return;
    const same=owner===identity(),wasRequired=requiredTour;
    if(completed&&same){if(wasRequired)mark(owner);try{localStorage.removeItem(progressKey);}catch{}}else saveProgress();
    if(same)log(completed?'completed':'paused',{step:steps[step][0]});
    panel.close();panel.remove();panel=null;
    document.body.classList.remove('operation-guide-active');
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    previousFocus=null;
    if(typeof renderBottomNextButton==='function')renderBottomNextButton();
    const resolve=finish;finish=null;resolve?.(completed&&same);
  }
  function button(text,click,className=''){const b=el('button',text,className);b.type='button';b.addEventListener('click',click);return b;}
  function learnDemo(){
    const demo=el('section',undefined,'guide-learning-sequence');demo.dataset.guideDemo='';
    for(const [i,title,description] of [[1,'讲解','阅读或收听本节课程。'],[2,'互动课件','按本节目标完成操作，例如拖动、构造、诊断或挑战。'],[3,'检测','独立答题，遇到不会的题选“我不会”。']]){
      const item=el('div',undefined,'guide-learning-tile');item.append(el('span',String(i),'guide-learning-number'),el('strong',title),el('p',description));demo.append(item);
    }
    const hint=el('p','前测、后测和后续测验请独立完成。','guide-tip');demo.append(hint);
    return demo;
  }
  const operationValues={
    operation_help_entry:['proactive_trigger','open_zhidian'],operation_end_help:['end_current_help'],
    operation_check:['independent'],operation_authorize:['decline_action'],
    operation_signal:['paused'],operation_ask:['accept']
  };
  function sandbox({items=[],stage=0,onStage=()=>{},onComplete=()=>{}}={}){
    const card=el('section',undefined,'task-support-panel guide-zhidi-sandbox');card.dataset.guideDemo='';
    const steps=[
      ['自主暂缓','请点击「我先自己试」，体验先独立思考、礼貌退回邀请','刚才两次结果不一样，要一起核对吗？'],
      ['折叠与点拨后回题','请先点「先不演示，我自己算」确认授权由你掌控，再点「← 回到题目自己试」','比较两次输入变化后的输出差值'],
      ['独立小题检验','请点击「用一道题独立检验」（检验时知点会自动安静收起）','用一道新题检验刚才的思路。']
    ];
    const mapped=()=>Object.fromEntries(items.flatMap(q=>{
      const value=operationValues[q.id]?.find(value=>q.options.some(option=>option.value===value));
      return value?[[q.id,value]]:[];
    }));
    let declined=false;
    function draw(moveFocus=false){
      card.replaceChildren();card.dataset.sandboxStage=String(stage);
      if(stage===3){
        const passed=el('p','3 步实操已完成！你已掌握知点的全部核心用法。','guide-sandbox-passed');
        passed.setAttribute('role','status');card.append(passed);onComplete(mapped());return;
      }
      const [title,instruction,clue]=steps[stage];
      const heading=el('h3',`微演练 ${stage+1} / 3（${title}）`);heading.tabIndex=-1;
      const identityLine=el('div',undefined,'guide-zhidi-mark zhidi-panel-header');
      const avatar=global.KnowledgeAssistant?.createCompanionAvatar?.();if(avatar)identityLine.append(avatar);
      identityLine.append(el('strong','知点'));
      const actions=el('div',undefined,'guide-paired-actions');
      const status=el('p',undefined,'guide-help-description');status.setAttribute('role','status');
      const advance=()=>{stage++;onStage(stage);draw(true);};
      if(stage===0)actions.append(button('请知点点拨一下',()=>{status.textContent='这个按钮会展开点拨。想先独立思考，请选「我先自己试」。';}),button('我先自己试',advance,'support-primary-action'));
      if(stage===1){
        const author=el('p','要授权知点用另一组数据演示吗？');
        const back=button('← 回到题目自己试',()=>{if(declined)advance();else status.textContent='这个按钮会收起点拨。先选一下这次是否授权演示。';});
        const allow=button('允许演示',()=>{status.textContent='这个按钮会授权一次演示。这一步请体验自行计算。';});
        const deny=button('先不演示，我自己算',()=>{declined=true;author.textContent='本次演示已暂缓。';deny.disabled=allow.disabled=true;back.focus();},'support-primary-action');
        actions.append(author,allow,deny,back);
      }
      if(stage===2)actions.append(button('用一道题独立检验',advance,'support-primary-action'));
      card.append(heading,el('p',instruction),identityLine,el('p',clue,'guide-help-copy'),actions,status);
      if(moveFocus)heading.focus({preventScroll:true});
    }
    draw();return card;
  }
  function refreshReady(){
    if(!panel)return;
    const handsOn=steps[step][0]==='sandbox';
    panel.querySelector('[data-guide-count]').textContent=handsOn?'已完成 '+sandboxStage+' / 3 步':'';
    panel.querySelector('[data-guide-next]').disabled=saving||(handsOn&&sandboxStage<3);
    panel.querySelector('[data-guide-pause]').disabled=saving;
    panel.querySelector('[data-guide-back]').disabled=saving||step===0;
  }
  function draw(){
    if(!panel)return;
    const [key,title,copy]=steps[step];panel.dataset.step=key;
    panel.querySelector('[data-guide-title]').textContent=title;
    panel.querySelector('[data-guide-copy]').textContent=copy;
    panel.querySelector('[data-guide-progress]').textContent='操作指引 '+(step+1)+' / '+steps.length;
    panel.querySelector('[data-guide-feedback]').textContent='';
    panel.querySelector('[data-guide-back]').disabled=step===0;
    panel.querySelector('[data-guide-next]').textContent=step<steps.length-1?'下一步':requiredTour?'继续设置':'完成指引';
    const slot=panel.querySelector('[data-guide-content]');slot.replaceChildren();
    if(key==='learn')slot.append(learnDemo());
    if(key==='sandbox')slot.append(sandbox({items:orientation?.items,stage:sandboxStage,
      onStage:value=>{sandboxStage=value;saveProgress();refreshReady();},
      onComplete:values=>{answers=values;saveProgress();refreshReady();}}));
    if(step===steps.length-1&&requiredTour)slot.append(el('p',global.ThreeArmStudyUI?.run?.arm==='A'?global.LearnerPreferences.fixedTitle:'接下来可以选择六项帮助设置，也可以保留默认值。','guide-tip'));
    refreshReady();saveProgress();
    panel.querySelector('[data-guide-body]').scrollTop=0;panel.querySelector('[data-guide-title]').focus({preventScroll:true});
    log('step_viewed',{step:key});
  }
  async function show({required=false,previewStudyTour=false}={}){
    owner=identity();if(!owner)return false;
    orientation=null;answers={};
    if((required||previewStudyTour)&&global.ThreeArmStudyUI?.run){
      const data=await global.ThreeArmStudyUI.request('state');orientation=data.orientation;
      if(required&&orientation?.status==='complete'){mark(owner);return true;}
    }else if(required&&(seen.has(owner)||read(owner)))return true;
    if(owner!==identity())return false;
    const state=global.KnowledgeAssistant?.designSpaceSnapshot?.();
    if((state?.locked&&!preparing()&&!global.LOCAL_REVIEW)||state?.check||(!preparing()&&global.LearnerSetup?.preparation?.required&&global.LearnerSetup.preparation.stage!=='ready'))return false;
    requiredTour=required;
    progressKey=currentProgressKey();const saved=readProgress(progressKey);step=Math.min(saved?.step||0,steps.length-1);
    sandboxStage=Number.isInteger(saved?.sandboxStage)&&saved.sandboxStage>=0&&saved.sandboxStage<=3?saved.sandboxStage:0;
    previousFocus=document.activeElement;
    panel=el('dialog');panel.id='workspace-operation-tour';panel.className='operation-guide-overlay compact-operation-guide';panel.setAttribute('aria-labelledby','operation-guide-title');
    panel.innerHTML='<div data-guide-card><header><strong data-guide-progress></strong><button type="button" data-guide-pause></button></header><div data-guide-body><h2 id="operation-guide-title" data-guide-title tabindex="-1"></h2><p data-guide-copy></p><div data-guide-content></div><p data-guide-feedback role="status"></p></div><footer><button type="button" data-guide-back>上一步</button><span data-guide-count aria-live="polite"></span><button type="button" data-guide-next>下一步</button></footer></div>';
    (document.fullscreenElement||document.body).append(panel);
    panel.addEventListener('cancel',event=>{event.preventDefault();if(!requiredTour)close(false);});
    panel.querySelector('[data-guide-next]').onclick=async()=>{
      if(saving||steps[step][0]==='sandbox'&&sandboxStage<3)return;
      if(step<steps.length-1){step++;draw();return;}
      const current=panel;
      if(requiredTour&&orientation?.items?.length){
        if(orientation.items.some(q=>!q.options.some(o=>o.value===answers[q.id])))return;
        const status=panel.querySelector('[data-guide-feedback]');saving=true;refreshReady();
        try{
          const saved=await global.ThreeArmStudyUI.request('orientation',{answers});
          if(current!==panel||owner!==identity())return;
          global.ThreeArmStudyUI.setRun(saved.run);
        }catch(error){status.textContent=error.itemFeedback?.filter(q=>!q.correct).map(q=>q.explanation).join(' ')||error.message||'稍后再试。';status.scrollIntoView({block:'nearest'});return;}
        finally{saving=false;refreshReady();}
      }
      close(true);
    };
    panel.querySelector('[data-guide-back]').onclick=()=>{if(!saving&&step){step--;draw();}};
    const pause=panel.querySelector('[data-guide-pause]');pause.textContent=requiredTour?'保存并退出学习':'关闭';pause.onclick=()=>{const required=requiredTour;if(saving)return;close(false);if(required&&typeof switchView==='function')switchView('home');};
    document.body.classList.add('operation-guide-active');panel.showModal();global.Rehearsal?.trackStage(panel,'guide');draw();
    log('started',{required,unitId:typeof currentUnitId==='string'?currentUnitId:''});
    return new Promise(resolve=>finish=resolve);
  }
  function open(options={}){
    if(opening)return options.required&&!openingRequired?Promise.resolve(false):opening;
    openingRequired=Boolean(options.required);
    opening=show(options).finally(()=>{opening=null;openingRequired=false;});
    return opening;
  }
  function sceneGuide(){document.querySelectorAll('.scene-tour-highlight').forEach(n=>n.classList.remove('scene-tour-highlight'));document.querySelectorAll('.scene-tour-tip').forEach(n=>n.remove());}
  global.addEventListener('cq:proactive-state',()=>{if(panel&&owner!==identity())close(false);});
  global.addEventListener('cq:lesson-rendered',sceneGuide);
  global.addEventListener('pagehide',saveProgress);
  global.addEventListener('cq:view-changed',()=>{if(panel)close(false);});
  global.OperationGuide=Object.freeze({open,sandbox,sceneGuide,canPreview,get active(){return Boolean(panel?.isConnected);},get context(){return panel?{version:VERSION,step:steps[step][0]}:null;}});
})(window);
