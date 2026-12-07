'use strict';

const optionalPurposes = new Set(['reflection_opportunity', 'enrichment_opportunity']);
const {coreRecoveryWaitMs,coreRecoveryQuietMs,coreFailureWindowMs}=require('../../app/shared/proactive-timing');

function isNativeV2(opportunity) {
  return opportunity?.originalVersion === 'openmaic-core-v2';
}

function errorFocus(opportunity) {
  if (opportunity?.conceptualError || /^(reason:|class:|repair_decision$|point_change$)/.test(opportunity?.stageId || '')) return 'concept';
  return opportunity?.errorFocus === 'concept' ? 'concept' : 'slip';
}

function verifiedTaskError(opportunity, {cautious = false, interventionFocus, confirmedGapCount = 0} = {}) {
  if (!opportunity?.verified) return false;
  const failed = isNativeV2(opportunity) ? opportunity.verifiedAttempt === true && opportunity.latestCorrect === false
    : opportunity.completed === true && opportunity.correct === false;
  if (!failed) return false;
  if (interventionFocus === 'retry_first') return opportunity.distinctFailures >= 2;
  const reserve = interventionFocus === 'cautious_all' || (!interventionFocus && cautious)
    || (interventionFocus === 'slip_first' && errorFocus(opportunity) === 'concept');
  return !reserve || opportunity.distinctFailures >= 2 || confirmedGapCount > 0;
}

function recoveryEvidence(opportunity, visit, now, {stalled,submissionBoundary}) {
  if(!verifiedTaskError(opportunity)||!visit||visit.stageId!==opportunity.stageId
    ||opportunity.latestAt<visit.anchor.at||now-opportunity.latestAt>=coreFailureWindowMs)return null;
  const repeated=Boolean(submissionBoundary&&opportunity.distinctFailures>=2);
  const waited=Boolean(stalled&&now-opportunity.latestAt>=coreRecoveryWaitMs
    &&now-visit.lastMicroActivityAt>=coreRecoveryQuietMs);
  return repeated||waited?{stageId:opportunity.stageId,attemptId:opportunity.attemptId,repeated,waited}:null;
}

function turnFocus(kind, evidence = {}) {
  if (kind === 'task_difficulty') return errorFocus(evidence.classroomOpportunity || evidence.practiceOpportunity);
  if (kind === 'quiet_dwell') return 'dwell';
  if (['exploration_reflection','mastery_enrichment'].includes(kind)) return 'enrichment';
  if (['quiz_review','formative_outcome','independent_attempt_outcome'].includes(kind)) return 'review';
  return 'concept';
}
function turnProfile(profile, focus, distinctFailures = 0) {
  if (profile.followupPolicy === 'none' || (profile.followupPolicy === 'adaptive' && focus === 'slip' && distinctFailures < 2))
    return {...profile,supportFollowups:0,maxEscalations:0};
  if (profile.followupPolicy==='adaptive') return {...profile,supportFollowups:1,maxEscalations:1};
  return profile;
}

function stageRef(opportunity) {
  if (!isNativeV2(opportunity)) return null;
  const { originalVersion, taskId, stageId, attemptId } = opportunity;
  if (![taskId, stageId, attemptId].every(value => typeof value === 'string' && value)) return null;
  return { originalVersion, taskId, stageId, attemptId };
}

function optionalOpportunityRef(opportunity) {
  const stage = stageRef(opportunity);
  if (!stage || !opportunity.verified || !opportunity.comparisonVerified) return null;
  if (!(opportunity.sources || []).some(source => source.serverRechecked === true
    && typeof source.id === 'string' && source.id
    && source.stageId === stage.stageId && source.attemptId === stage.attemptId
    && Number.isFinite(Date.parse(source.capturedAt)))) return null;
  return stage;
}

function optionalOpportunityBlock(opportunity, previous, now) {
  const stage = optionalOpportunityRef(opportunity);
  if (!stage) return 'classroom_opportunity_stage_unverified';
  if (previous.some(cycle => optionalPurposes.has(cycle.inquiry?.purpose))) {
    return 'point_optional_opportunity_already_offered';
  }
  if (!previous.length) return '';
  if (previous.some(cycle => {
    if (!(Date.parse(cycle.blockedUntil) > now)) return false;
    const priorStage=cycle.snoozeStageId||cycle.stageId||cycle.inquiry?.stage?.stageId;
    return cycle.closeReason!=='inquiry_postponed'||!priorStage||priorStage===stage.stageId;
  })) return 'point_help_cooling_down';
  if (previous.some(cycle => !['closed', 'expired'].includes(cycle.status))) return 'point_help_active';
  const endedAt = Math.max(...previous.map(cycle => Date.parse(cycle.updatedAt || cycle.createdAt) || 0));
  const earlierSources = new Set(previous.flatMap(cycle => cycle.inquiry?.sourceIds || []));
  if (previous.some(cycle => {
    const prior = cycle.inquiry?.stage;
    return prior && prior.taskId === stage.taskId && prior.stageId === stage.stageId && prior.attemptId === stage.attemptId;
  })) return 'classroom_opportunity_attempt_already_offered';
  const newSource = (opportunity.sources || []).some(source => source.serverRechecked === true
    && source.attemptId === stage.attemptId && source.stageId === stage.stageId
    && Date.parse(source.capturedAt) > endedAt && !earlierSources.has(source.id));
  return newSource ? '' : 'classroom_opportunity_new_stage_absent';
}

module.exports = { optionalPurposes, isNativeV2, verifiedTaskError, recoveryEvidence, errorFocus, turnFocus, turnProfile, stageRef,
  optionalOpportunityRef, optionalOpportunityBlock };
