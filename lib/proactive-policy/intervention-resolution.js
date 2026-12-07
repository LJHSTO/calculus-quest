'use strict';

const OPTIONAL_CANDIDATES = new Set(['exploration_reflection', 'mastery_enrichment']);
const { snoozeMs: SNOOZE_MS, coreRecoveryWaitMs, coreRecoveryQuietMs } = require('../../app/shared/proactive-timing');

function isDirectCue(presentation = {}) {
  return presentation.authority?.level === 'A2'
    && presentation.followupConfirmationRequired !== true
    && presentation.action !== 'switch_representation';
}

function responseTiming(resolution, existingStreak, cooldownSeconds) {
  const priorStreak = Math.max(0, Number(existingStreak) || 0);
  const quiet = cooldownSeconds === 180 || cooldownSeconds === 'quiet';
  const declined = ['dismissed','declined','student_declined'].includes(resolution);
  const finished = ['accepted','cue_closed','student_closed','independent_check_finished','student_stop'].includes(resolution);
  const streak = declined ? Math.min(3, priorStreak + 1) : finished ? 0 : priorStreak;
  const cooldownMs = ['snoozed','postponed','inquiry_postponed'].includes(resolution) ? SNOOZE_MS
    : declined ? (streak >= 2 ? (quiet ? 300000 : 180000) : (quiet ? 180000 : 90000))
    : finished ? (quiet ? 120000 : 30000) : 0;
  return { streak, cooldownMs };
}

function responseGate(prior, evidence, kind, now) {
  if (!prior) return '';
  const {resolution,stageId,sceneType,at,until} = prior;
  const changedScene = Boolean(sceneType && evidence.sceneType && sceneType !== evidence.sceneType);
  const changedStage = Boolean(stageId && evidence.stageId && stageId !== evidence.stageId);
  const freshFailure = evidence.lastStageFailureAt > Date.parse(at);
  const recovery=evidence.coreRecovery;
  if(kind==='task_difficulty'&&recovery&&!changedScene&&!changedStage
    && (recovery.repeated&&freshFailure&&now-Date.parse(at)>=coreRecoveryQuietMs
      || recovery.waited&&now-Date.parse(at)>=coreRecoveryWaitMs)) return 'core_stage_recovery';
  const formative = evidence.lastFormativeSubmissionAt ? evidence.lastFormativeSubmissionAt>Date.parse(at) : evidence.freshFormativeSubmission === true;
  if (['snoozed','postponed','inquiry_postponed'].includes(resolution)) {
    if (changedStage) return 'stage_progression_unlocked';
    return Date.parse(until) > now ? 'policy_cooldown_active' : '';
  } else if (['dismissed','declined','student_declined'].includes(resolution)) {
    if (changedStage || changedScene) return 'stage_progression_unlocked';
    if (kind === 'quiet_dwell' && !freshFailure) return 'declined_stage_waiting_for_attempt';
  } else if (formative || ((changedScene || changedStage) && (freshFailure || evidence.slideDwellTriggered || evidence.unproductiveStageDwell))) {
    return 'stage_progression_unlocked';
  }
  return Date.parse(until) > now ? 'policy_cooldown_active' : '';
}
// An issued intervention is a dispatch record, not a visibility receipt.
// The decision/intervention pair exists even if its UI never met the research
// exposure threshold.  Count that dispatch for the per-point optional budget,
// but never manufacture a shown or learner-response event from this ledger.
function issuedForPoint(database, {userId, scope, generation, experimentId}) {
  const stmt = database.prepare(`SELECT pd.id AS decision_id, pd.candidate_kind,
      pd.evidence_snapshot_json, pd.expires_at, pi.status, pi.resolution,
      pi.created_at, pi.updated_at, pi.resolved_at
    FROM proactive_decisions pd JOIN proactive_interventions pi ON pi.decision_id=pd.id
    WHERE pd.user_id=? AND pi.user_id=? AND pd.experiment_id=? AND pd.learning_generation=?
      AND COALESCE(NULLIF(pd.scope_key,''),pd.unit_id)=?
      AND pd.delivery_decision='intervene'
    ORDER BY pi.created_at DESC, pi.id DESC`);
  const rows = [];
  try {
    stmt.bind([userId,userId,experimentId,generation,scope]);
    while (stmt.step()) rows.push(stmt.getAsObject());
  } finally {
    stmt.free();
  }
  return rows;
}

function directOpportunityBlock(rows = [], opportunity = {}, lifecycle = {}, now, cooldownSeconds) {
  if (['accepted_pending_response','awaiting_independent_attempt'].includes(lifecycle.phase)) return 'point_help_active';
  if (!rows.length) return '';
  const at = value => Date.parse(value || '') || 0;
  if (rows.some(row => !row.resolved_at && (row.status === 'shown'
    || (row.status === 'offered' && at(row.expires_at) > now)))) return 'point_help_active';
  if (rows.some(row => OPTIONAL_CANDIDATES.has(row.candidate_kind))) return 'point_optional_opportunity_already_offered';
  const latest=rows[0];
  const cooldownMs=responseTiming(latest.resolution,Math.max(0,(lifecycle.lastTimedResponse?.streak||1)-1),cooldownSeconds).cooldownMs;
  const endedAt = Math.max(at(lifecycle.lastOutcomeAt),...rows.map(row =>
    at(row.resolved_at) || (row.status === 'offered' ? at(row.expires_at) : 0) || at(row.updated_at) || at(row.created_at)));
  const prior=lifecycle.lastTimedResponse;
  const snoozed=latest.resolution==='snoozed'&&prior?.decisionId===latest.decision_id;
  if (snoozed ? responseGate(prior,opportunity,'',now)==='policy_cooldown_active' : now < endedAt + cooldownMs)
    return 'point_help_cooling_down';
  if (Number(opportunity.latestAt) <= endedAt) return 'classroom_opportunity_new_stage_absent';
  const repeated = rows.some(row => {
    let previous;
    try { previous = JSON.parse(row.evidence_snapshot_json || '{}').classroomOpportunity; } catch { return false; }
    return previous?.taskId === opportunity.taskId && previous.stageId === opportunity.stageId
      && previous.attemptId === opportunity.attemptId;
  });
  return repeated ? 'classroom_opportunity_attempt_already_offered' : '';
}

module.exports = {isDirectCue, responseTiming, responseGate, issuedForPoint, directOpportunityBlock, SNOOZE_MS};
