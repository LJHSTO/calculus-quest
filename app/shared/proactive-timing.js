(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ProactiveTiming = api;
})(globalThis, function () {
  'use strict';
  function thresholds(profile = {}) {
    const cautious = profile.interventionFocus === 'cautious_all' || profile.minimumEvidenceFamilies > 1;
    return {
      dwellThresholdMs: cautious ? 90000 : 45000,
      readingDwellThresholdMs: cautious ? 120000 : 75000,
      backtrackDwellThresholdMs: cautious ? 75000 : 45000,
      unproductiveThresholdMs: cautious ? 150000 : 90000,
      cooldownMs: profile.cooldownSeconds === 180 ? 90000 : 30000
    };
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
  function start(at, stageId = '') {
    return {lastProgressAt:at,lastMicroActivityAt:at,lastSlideActivityAt:at,pageEnteredAt:at,
      stageId,page:1,flips:[],slideThrashing:false,slideBacktrackFromFailure:false};
  }
  function activity(state, type, at, {page,stageId,progress=false} = {}) {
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
      const threshold = shortened ? timing.backtrackDwellThresholdMs : timing.readingDwellThresholdMs;
      const elapsed = now - state.pageEnteredAt;
      return elapsed >= threshold && now - state.lastSlideActivityAt >= 6000
        ? {dwellSeconds:Math.floor(elapsed/1000),slideDwellTriggered:true} : null;
    }
    const idle = now - state.lastMicroActivityAt, elapsed = now - state.lastProgressAt;
    if (elapsed >= timing.unproductiveThresholdMs && idle >= 8000)
      return {dwellSeconds:Math.floor(elapsed/1000),unproductiveStageDwell:true};
    if (idle >= timing.dwellThresholdMs) return {dwellSeconds:Math.floor(idle/1000)};
    return null;
  }
  return {thresholds,start,activity,dwell,microEvents};
});
