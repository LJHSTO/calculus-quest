'use strict';

const assert = require('node:assert/strict');
const contract = require('../app/shared/learner-preferences');
const timing = require('../app/shared/proactive-timing');
const controls = require('../lib/research-controls');
const policy = require('../lib/proactive-policy');
const base = policy.configFromEnv({
  PROACTIVE_POLICY_MODE: 'active',
  PROACTIVE_EXPERIMENT_CHAPTER_ID: 'V14-C1',
  PROACTIVE_ASSIGNMENT_SALT: 'learner-formative-matrix',
  PROACTIVE_EXPERIMENT_ARMS: 'treatment_full',
  PROACTIVE_DISPLAY_ARMS: 'treatment_full',
  PROACTIVE_ADAPTER_VERSION: 'functions-limits-adapter-r52'
});
const context = {
  chapterId: 'V14-C1', unitId: 'GH-01-K01-formative', knowledgePointId: 'GH-01-K01',
  isQuiz: true, quizSubmitted: true, phase: 'formative', sceneType: 'quiz'
};
const levels = {hint:'L2',guided:'L3',example:'L5'};
const followups = {stop:'none',adaptive:'on_request',followup:'always'};
const label = (id, value) => contract.dimensions.find(d => d.id === id).options.find(o => o[0] === value)[1];
let cases = [{}];
for (const {id} of contract.dimensions) {
  cases = cases.flatMap(answers => contract.optionsFor(id, true).map(([value]) => ({...answers,[id]:{value,reason:'decline',note:''}})));
}
const lines = [];
for (const [index, answers] of cases.entries()) {
  const profile = contract.profile(answers, controls.defaults);
  const config = controls.effectiveConfig(base, {profile});
  function decide({incorrect = 1, quizSubmitted = true, reviewSeconds, pendingReview = 0} = {}) {
    return policy.evaluate({config,context:{...context,quizSubmitted},signal:{kind:'formative_outcome'},
      assignment:{condition:'treatment_full'},runtime:{participationStatus:'enrolled'},budget:{remaining:3},
      evidence:{families:['result'],familyStrength:{result:1},confirmedIncorrect:incorrect,pendingReview,
        freshFormativeSubmission:true,questionCount:2,naturalBoundary:true,formativeReviewSeconds:reviewSeconds}});
  }
  const wait = timing.thresholds(profile).formativeReviewWaitMs / 1000;
  assert.equal(decide({quizSubmitted:false,incorrect:2}).displayAllowed, false);
  assert.equal(decide({incorrect:0}).displayAllowed, false);
  assert.equal(decide({incorrect:2,pendingReview:1}).displayAllowed, false);
  assert.equal(decide().displayAllowed, wait===0);
  if (wait) {
    assert.equal(decide({reviewSeconds:wait-1}).displayAllowed, false);
    assert.equal(decide({reviewSeconds:wait}).displayAllowed, true);
  }
  const result = decide({incorrect:2});
  assert.equal(result.displayAllowed, true, JSON.stringify({answers,reasons:result.reasonCodes}));
  assert.equal(result.supportLevel, levels[answers.D3.value]);
  assert.equal(profile.placement, answers.D4.value);
  assert.equal(profile.authorityLevel, answers.D5.value==='ask'?'A1':'A2');
  assert.equal(profile.followupPolicy, followups[answers.D6.value]);
  assert.equal(timing.thresholds(profile).cooldownMs, answers.D2.value==='quiet'?120000:30000);
  const example = wait ? `一题错且结果页停留 ${wait} 秒，或提交时两题错` : '提交检测，至少一题错';
  lines.push([index+1,...contract.dimensions.map(({id}) => label(id,answers[id].value)),example]);
  if(index===0){
    const requestConfig=controls.effectiveConfig(base,{profile:contract.profile({...answers,D5:{value:'request',reason:'decline',note:''}},controls.defaults)});
    assert.equal(policy.evaluate({config:requestConfig,context,signal:{kind:'formative_outcome'},assignment:{condition:'treatment_full'},
      runtime:{participationStatus:'enrolled'},budget:{remaining:3},evidence:{families:['result'],confirmedIncorrect:2,naturalBoundary:true}}).displayAllowed,false);
  }
}
assert.equal(cases.length, 216);
if(process.argv.includes('--csv')){
  const header=['编号',...contract.dimensions.map(({short}) => short),'例子：本节检测提交后'];
  process.stdout.write('\ufeff'+[header,...lines].map(row => row.join(',')).join('\n')+'\n');
}else{
  console.log('216 formal profiles passed: positive and protected cases, delayed rechecks, help depth, placement, permission, cooldown, and follow-up.');
}
