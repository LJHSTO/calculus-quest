document.addEventListener('DOMContentLoaded',function(){
 'use strict';
 const bar=document.createElement('header');bar.id='cq-course-actions';
 const title=document.createElement('strong');title.textContent=document.title;bar.append(title);
 for(const [label,fn]of [['重试本页','resetGame']]){
  if(typeof window[fn]!=='function')continue;
  const native=[...document.querySelectorAll('button')].some(n=>(n.getAttribute('onclick')||'').includes(fn)|| (fn==='showHint'?/^(提示|查看提示)$/:/^(重置本页|重新开始|重置|再玩一次)$/).test(n.textContent.trim()));if(native)continue;
  const button=document.createElement('button');button.type='button';button.textContent=label;button.onclick=()=>{if(fn==='showHint')window.CQ?.hint();window[fn]();};bar.append(button);
 }
 const notice=document.createElement('aside');notice.id='cq-notice';notice.hidden=true;
 const feedback=document.createElement('span');feedback.setAttribute('role','status');
 const close=document.createElement('button');close.type='button';close.textContent='关闭';close.setAttribute('aria-label','关闭提示');
 close.onclick=()=>{notice.hidden=true;feedback.textContent='';};
 notice.append(feedback,close);
 document.body.prepend(bar,notice);
 window.alert=message=>{notice.hidden=false;feedback.textContent=String(message);};
 const hint=window.CQ?.hint;
 if(hint)window.CQ.hint=function(){window.OpenMaicLearningEvidence?.recordHint({independent:false,evidence_scope:'openmaic_game_process'});return hint.apply(this,arguments);};
 document.addEventListener('click',event=>{if(event.isTrusted&&/^(重置本页|重试本页|重新开始|再玩一次)$/.test(event.target.closest('button')?.textContent.trim()||'')){close.click();window.OpenMaicLearningEvidence?.recordReset({independent:false,evidence_scope:'openmaic_game_process'});}},true);
 document.querySelectorAll('div[onclick]').forEach(n=>{n.setAttribute('role','button');n.tabIndex=0;n.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();n.click();}});});
 // Native feedback stays in its own task area; alert-only activities use the shared notice.
 document.querySelectorAll('input:not([aria-label])').forEach(n=>{if(n.id&&!document.querySelector('label[for="'+n.id+'"]'))n.setAttribute('aria-label',n.closest('.output-row,.input-group')?.innerText.trim()||({ 'out-a':'甲输出','out-b':'乙输出' }[n.id])||n.id);});
},{once:true});
