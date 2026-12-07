'use strict';

const timing = require('../../app/shared/proactive-timing');
const core = require('../../app/shared/core-learning-task');
const practice = require('../assisted-game-evidence');

// Reconstruct the current visit using persisted events, including the time
// spent editing before a submission. A client duration never establishes a visit.
function visitEvidence(entries, point, currentScene, now) {
  let state, scene, anchor, progress, micro, lastFailureAt = 0, lastStageFailureAt = 0, taskActions=0;
  const nativeEvents=[];
  function enter(entry, nextScene) {
    scene = nextScene;
    const data=entry.row.payload?.data||{},page=scene==='slide'&&Number.isInteger(data.page)&&data.page>0?data.page:1;
    state = timing.start(entry.at, scene === 'slide' ? 'slide:'+page : '', {page,
      readingMetadata:scene==='slide'?data.readingMetadata:null,taskReading:scene!=='slide'&&data.taskReading===true});
    state.slideBacktrackFromFailure = scene === 'slide' && lastFailureAt > 0 && entry.at-lastFailureAt <= 300000;
    anchor = progress = micro = entry;
    lastStageFailureAt = 0;
    taskActions=0;
  }
  for (const entry of [...entries].reverse().filter(e=>e.at>0 && e.at<=now).sort((a,b)=>a.at-b.at)) {
    const {row,type,at} = entry, data = row.payload?.data || {};
    const recordedScene = data.scene_type || data.sceneType || row.payload?.sceneType;
    if (type === 'unit_exit' || (type === 'visibility' && data.hidden === true)) {
      state = null;
      continue;
    }
    if (['unit_enter','repeat_unit_enter','classroom_surface_enter','knowledge_scene_select','knowledge_scene_selected','visibility','switch_view','view_change'].includes(type)) {
      const next = recordedScene || currentScene;
      if (!state || next !== scene || !['classroom_surface_enter','knowledge_scene_select','knowledge_scene_selected'].includes(type)) enter(entry,next);
      continue;
    }
    if (type === 'slide_page_view' && (!state || scene !== 'slide')) enter(entry,'slide');
    const native = core.verifyOriginalEvent(point,data,type);
    if(native)nativeEvents.push({eventType:type,data});
    const attempt = type === 'courseware_challenge_result' && core.verifyAttempt(point,data);
    const admitted=native?.kind==='attempt' && (native.sceneVersion!==core.originalVersion || core.summarizeOriginal(point,nativeEvents)?.verifiedAttempt);
    const correct = native ? (admitted?native.correct:null) : attempt?.completed ? attempt.correct
      : type === 'courseware_challenge_result' ? practice.grade(data,point) : null;
    if (typeof correct === 'boolean') lastFailureAt = correct ? 0 : at;
    if (!state) continue;
    if(type==='courseware_stage_enter'&&(scene==='slide'||!core.validStage(point,data.stageId)))continue;
    const stageId = native?.completionStage || (attempt ? 'core:verify' : data.stage_id || data.stageId || data.challenge_id);
    const submitted = type==='courseware_stage_enter'&&stageId!==state.stageId || typeof correct === 'boolean' || ['interactive_submit','courseware_attempt_submitted',
      'courseware_interaction_complete','courseware_formative_check_submitted','courseware_independent_check_completed',
      'support_cycle_closed','support_cycle_check_result'].includes(type);
    const priorStage = state.stageId;
    timing.activity(state,type,at,{page:data.page,slide:data.readingMetadata,stageId,progress:submitted});
    if (state.stageId !== priorStage || correct === true) {
      lastStageFailureAt=0;
      taskActions=0;
    }
    if (correct === false) lastStageFailureAt = at;
    if(correct===false||['interactive_change','interactive_submit','interactive_drag_end','parameter_commit'].includes(type))taskActions++;
    if (submitted) progress = entry;
    if (timing.microEvents.has(type) || submitted) micro = entry;
    if (type === 'slide_page_view' && state.pageEnteredAt === at) anchor = entry;
  }
  if (!state || scene !== currentScene) return null;
  return {...state,slideBacktrackFromFailure:state.slideBacktrackFromFailure && now-lastFailureAt<=300000,anchor,progress,micro,lastStageFailureAt,taskActions};
}
module.exports = {visitEvidence};
