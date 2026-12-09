'use strict';

const instrument = structuredClone(require('./three-arm-measures-r51'));
instrument.version = 'three-arm-measures-functions-r54';

const trustPairs = [
  ['B10', 'P17a', 'post_trust_correctness', '根据今天的体验，我相信知点给出的数学提示通常是正确的。'],
  ['B11', 'P17b', 'post_trust_detection', '根据今天的体验，我相信知点能比较可靠地判断我什么时候确实需要帮助。'],
  ['B12', 'P17c', 'post_trust_goal', '根据今天的体验，我相信知点提供帮助是为了让我理解题目，而不是只让我更快得到答案。']
];
const trustResponse = {
  allowNotApplicable: true,
  notApplicableLabel: '无法判断',
  notApplicableValue: 'unknown',
  instructions: '请选择认同程度；也可以选择“无法判断”。'
};
const postTrust = trustPairs.map(([baselineCode, code, id, text]) => {
  const baseline = instrument.surveys.find(item => item.code === baselineCode);
  Object.assign(baseline, trustResponse);
  return {
    ...structuredClone(baseline),
    code, id, text,
    time: '即时后测后',
    stageLabel: '即时后测后',
    section: '使用知点后的信任',
    construct: '使用知点后的信任',
    measurementRole: 'experienced_ai_trust'
  };
});
const afterConfidence = instrument.surveys.findIndex(item => item.id === 'efficacy_evidence') + 1;
instrument.surveys.splice(afterConfidence, 0, ...postTrust);

module.exports = instrument;
