(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProactiveTiming = api;
})(globalThis, function () {
  'use strict';
  const snoozeMs = 180000;
  const coreRecoveryWaitMs = 45000;
  const coreRecoveryQuietMs = 8000;
  const coreFailureWindowMs = 300000;
  const formativeReviewWaitMs = {retry_first:20000,cautious_all:45000};
  function thresholds(profile = {}) {
    const cautious = profile.interventionFocus === 'cautious_all' || profile.minimumEvidenceFamilies > 1;
    return {
      dwellThresholdMs: cautious ? 90000 : 45000,
      readingDwellThresholdMs: cautious ? 120000 : 75000,
      backtrackDwellThresholdMs: cautious ? 75000 : 45000,
      unproductiveThresholdMs: cautious ? 150000 : 90000,
      cooldownMs: profile.cooldownSeconds === 180 ? 120000 : 30000,
      formativeReviewWaitMs: formativeReviewWaitMs[profile.interventionFocus] || 0
    };
  }
  const stageReadingGraceMs=25000;
  function slideMetadata(slide){
    if(!slide)return null;
    if(Number.isFinite(slide.charCount)&&Number.isFinite(slide.formulaCount))return {charCount:slide.charCount,formulaCount:slide.formulaCount};
    if(!Array.isArray(slide.elements))return null;
    let charCount=0,formulaCount=0;
    for(const element of slide.elements){
      if(['latex','formula','equation'].includes(element.type)){formulaCount++;continue;}
      const texts=[element.content,element.text?.content,...(Array.isArray(element.data)?element.data.flatMap(row=>Array.isArray(row)?row.map(cell=>cell?.text):[]):[])];
      for(const text of texts){
        if(typeof text!=='string')continue;
        const plain=text.replace(/<[^>]*>/g,'').replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+\$/g,()=>{formulaCount++;return '';});
        charCount+=Array.from(plain.replace(/\s/g,'')).length;
      }
    }
    return charCount||formulaCount?{charCount,formulaCount}:null;
  }
  function readingThresholdMs(config,metadata,shortened=false){
    if(Number.isFinite(metadata?.charCount)&&metadata.charCount>=0&&Number.isFinite(metadata?.formulaCount)&&metadata.formulaCount>=0)
      return 1000*Math.max(45,Math.min(150,Math.round((metadata.charCount/3.2+metadata.formulaCount*10)*2)));
    return shortened?config.backtrackDwellThresholdMs:config.readingDwellThresholdMs;
  }
  const microEvents = new Set([
    'interactive_input','interactive_click','interactive_change','interactive_submit','interactive_drag_start',
    'interactive_drag_end','interactive_scroll','interactive_wheel','ui_wheel','slide_page_view','answer_select',
    'short_answer_input','parameter_change','parameter_commit','courseware_exploration_observed',
    'courseware_observable_evidence_captured','courseware_attempt_submitted','courseware_interaction_complete',
    'courseware_formative_check_submitted','courseware_challenge_result','courseware_independent_check_completed',
    'knowledge_context_selected','knowledge_question_asked','knowledge_answer_received','assistant_open','assistant_close',
    'resource_fullscreen','support_cycle_closed','support_cycle_check_result'
  ]);
  function start(at, stageId = '', {taskReading=false,page=1,readingMetadata=null} = {}) {
    return {lastProgressAt:at,lastMicroActivityAt:at,lastSlideActivityAt:at,pageEnteredAt:at,
      stageId,stageReadingUntil:at+(taskReading?stageReadingGraceMs:0),page,slideMetadata:readingMetadata,
      flips:[],slideThrashing:false,slideBacktrackFromFailure:false};
  }
  function activity(state, type, at, {page,stageId,slide,progress=false} = {}) {
    if (type==='courseware_stage_enter' && stageId && stageId!==state.stageId) {
      state.stageId=stageId;
      state.stageReadingUntil=at+stageReadingGraceMs;
      progress=true;
    }
    if(type==='slide_page_view'&&(slide||page!==state.page))state.slideMetadata=slide||null;
    if (progress) {
      state.lastProgressAt = at;
      if (stageId) state.stageId = stageId;
    }
    if (progress || microEvents.has(type)) {
      state.lastMicroActivityAt = at;
      state.lastSlideActivityAt = at;
    }
    if (type !== 'slide_page_view' || !Number.isInteger(page) || page < 1 || page === state.page) return;
    state.flips = state.flips.filter(flip => at - flip.at <= 60000);
    state.flips.push({at,from:state.page,to:page});
    const flips = state.flips.slice(-3);
    state.slideThrashing = flips.length === 3 && flips[0].from === flips[1].to && flips[1].from === flips[2].to;
    state.page = page;
    state.pageEnteredAt = at;
    state.stageId = 'slide:' + page;
  }
  function dwell(state, now, reading, timing) {
    if (reading) {
      const shortened = state.slideBacktrackFromFailure || state.slideThrashing;
      const threshold = readingThresholdMs(timing,state.slideMetadata,shortened);
      const elapsed = now - state.pageEnteredAt;
      return elapsed >= threshold && now - state.lastSlideActivityAt >= 6000
        ? {dwellSeconds:Math.floor(elapsed/1000),slideDwellTriggered:true} : null;
    }
    const idle = now - Math.max(state.lastMicroActivityAt,state.stageReadingUntil), elapsed = now - Math.max(state.lastProgressAt,state.stageReadingUntil);
    if (elapsed >= timing.unproductiveThresholdMs && idle >= 8000)
      return {dwellSeconds:Math.floor(elapsed/1000),unproductiveStageDwell:true};
    if (idle >= timing.dwellThresholdMs) return {dwellSeconds:Math.floor(idle/1000)};
    return null;
  }
  return {thresholds,slideMetadata,readingThresholdMs,start,activity,dwell,microEvents,snoozeMs,
    coreRecoveryWaitMs,coreRecoveryQuietMs,coreFailureWindowMs};
});
