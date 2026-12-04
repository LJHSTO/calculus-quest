'use strict';
const assert=require('node:assert/strict');
(async()=>{
  const SQL=await require('sql.js')(),database=new SQL.Database();let time=Date.now();
  database.run('CREATE TABLE events(id TEXT PRIMARY KEY,user_id TEXT,type TEXT,payload TEXT,created_at TEXT)');
  const db={getDbSync:()=>database,saveNow(){},upsertUser(){},currentLearningGeneration:()=>1,getQuizResultsByUser:()=>[]};
  const preferences=require('../lib/learner-preferences').createStore({db}),study=require('../lib/three-arm-study').createStore({db,preferences,clock:()=>time}),budget=require('../lib/first-session-budget');
  const r26=require('../lib/assessments/three-arm-measures-r26'),legacy=require('../lib/assessments/three-arm-design-v1'),runs={};
  // The store creates current previews. Bind these in-memory runs to the
  // stored r26 instrument, review policy and clock that this test exercises.
  const budgetVersion='common-activity-90min-r26';
  const protocol={...study.protocol(),id:'fixture-r26',fingerprint:'fixture-r26-hash',version:'learner-design-feedback-functions-r26',
    instruments:r26,measuresVersion:r26.version,feedbackPolicy:'matched-facts-r26',orientationPolicy:'common-functions-operations-r26',
    reviewTimingPolicy:'visible-heartbeat-v1',configurationTimingPolicy:'exclude_configuration_ui_v1',
    firstSessionPlan:{...budget.start(new Date(time).toISOString(),budgetVersion)},optionOrderRandomized:false,structuredStageGate:false};
  delete protocol.firstSessionPlan.startedAt;
  database.run('INSERT INTO three_arm_protocols VALUES(?,?)',[protocol.id,JSON.stringify(protocol)]);
  function frozenRun(owner,arm){
    const run=study.resolve({id:owner},arm);
    Object.assign(run,{studyId:protocol.id,studyVersion:protocol.version,protocolFingerprint:protocol.fingerprint,
      firstSessionBudget:budget.start(run.createdAt,budgetVersion),optionOrderRandomized:false,structuredStageGate:false});
    database.run('UPDATE three_arm_runs SET study_id=?,document=? WHERE id=?',[protocol.id,JSON.stringify(run),run.id]);
    return study.get(run.id);
  }
  for(const arm of ['A','B','C']){
    const run=frozenRun('owner-'+arm,arm);runs[arm]=run;
    assert.equal(study.orientation(run.id).status,'pending');
    assert.equal(study.editWindow(run,{}).allowed,false);
    assert.throws(()=>study.confirm(run.id),/共同功能介绍/);
    assert(!JSON.stringify(study.orientation(run.id)).includes('correctValue'));
    const bad=Object.fromEntries(r26.onboardingChecks.map(q=>[q.id,q.options.find(o=>o.value!==q.correctValue).value]));
    assert.throws(()=>study.completeOrientation(run.id,{answers:bad}),e=>e.code==='orientation_retry'&&e.itemFeedback.length===2);
    assert.equal(study.orientation(run.id).status,'pending');
    study.completeOrientation(run.id,{answers:Object.fromEntries(r26.onboardingChecks.map(q=>[q.id,q.correctValue]))});
    assert.equal(study.readRecord(run.id,'function_orientation').attemptCount,2);
    assert.deepEqual(study.readRecord(run.id,'function_orientation').firstResponses,bad);
    assert.equal(study.editWindow(study.get(run.id),{}).allowed,arm!=='A');
    const items=study.surveyItems(run.id,'final');assert(items.some(q=>q.id==='mc_linked_review'));assert(!items.some(q=>q.id==='scenario_timing'));
    study.configurationTime(run.id,{action:'open',sessionId:'session-'+arm});
    time+=5000;study.configurationTime(run.id,{action:'open',sessionId:'session-'+arm});time+=5000;
    assert.equal(study.publicRun(study.get(run.id)).firstSessionClock.pausedForConfiguration,true);
    study.confirm(run.id);const timing=study.get(run.id).configurationTiming;
    assert.equal(timing.creditedMs,10000);assert.equal(timing.active,null);assert.equal(timing.episodes[0].status,'completed');
    const review=study.review(run.id);assert.equal(review.reviewFactsPolicy,'matched-facts-r26');assert.equal(review.configurationHistory.length,1);assert.equal(review.configurationHistory[0].revision,1);
    assert.equal(Array.isArray(review.linked),arm==='B');assert.equal(review.phases.length,2);
  }
  assert.deepEqual(study.orientation(runs.A.id).introduction,study.orientation(runs.C.id).introduction);
  const stale=frozenRun('stale','C');study.completeOrientation(stale.id,{answers:Object.fromEntries(r26.onboardingChecks.map(q=>[q.id,q.correctValue]))});
  study.configurationTime(stale.id,{action:'open',sessionId:'stale-session'});time+=60000;
  const clock=study.publicRun(study.get(stale.id)).firstSessionClock;assert.equal(clock.pausedForConfiguration,false);assert.equal(clock.excludedConfigurationSeconds,15);assert.equal(clock.elapsedSeconds,45,'失联不会永久暂停共同预算');
  study.configurationTime(stale.id,{action:'pause',sessionId:'stale-session'});assert.equal(study.get(stale.id).configurationTiming.episodes[0].status,'interrupted');
  study.configurationTime(stale.id,{action:'open',sessionId:'stale-submit'});time+=60000;study.confirm(stale.id);
  const interrupted=study.get(stale.id).configurationTiming;assert.equal(interrupted.episodes.at(-1).status,'interrupted','失联后直接提交不能将未知空档算成完成配置成本');assert(interrupted.configurationSubmittedAt);assert(study.get(stale.id).configuredAt);
  const old={...study.protocol(),id:'old-frozen-protocol',fingerprint:'old-frozen-hash',measuresVersion:legacy.version,instruments:legacy,feedbackPolicy:'round-history-content-exposure-v4'};delete old.orientationPolicy;delete old.configurationTimingPolicy;
  database.run('INSERT INTO three_arm_protocols VALUES(?,?)',[old.id,JSON.stringify(old)]);
  const oldRun={...runs.C,id:'old-run',studyId:old.id,protocolFingerprint:old.fingerprint,firstSessionBudget:budget.start(new Date(time).toISOString(),budget.legacyVersion)};
  database.run('INSERT INTO three_arm_runs VALUES(?,?,?,?,?,?)',[oldRun.id,oldRun.ownerId,oldRun.studyId,oldRun.mode,oldRun.arm,JSON.stringify(oldRun)]);
  assert(study.surveyItems(oldRun.id,'final').some(q=>q.id==='scenario_timing'),'历史问卷保留原题');
  assert.equal(study.publicRun(oldRun).instrumentVersion,legacy.version);assert.equal(study.orientation(oldRun.id).required,false);assert.equal(study.configurationTime(oldRun.id,{action:'open'}),null);
  assert.equal(budget.project(oldRun,time+60000).elapsedSeconds,60);
  console.log('r26通过：共同操作训练与可重试门槛、A真实固定、三组相同事实、正式问卷与历史版本分离、配置时间单计及失联租期。');
})().catch(e=>{console.error(e);process.exitCode=1;});
