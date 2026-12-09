'use strict';

const prior = require('./regulation-transfer-r51');
const version = 'regulation-transfer-r53-20261208';
const { primaryOutcome, taskOrder, facts, outcome } = prior;
const maxSelect = 2;
const options = (labels, keys = 'ABCD') => labels.map((label, index) => ({ value: keys[index], label }));
const reasonPrompt = '哪条依据最能支撑你的选择？';

const behavior = {
  sensor: {
    planPrompt: '下一步最多打开两条记录。请先选出你最想看的 1–2 条。',
    plan: options([
      '放大 x = 4 左侧近处 [3.4, 4) 的局部图像',
      '放大 x = 4 右侧近处 (4, 4.6] 的局部图像',
      '读取外侧 x = 2 与 x = 6 处的精确高度',
      '查看知点生成这条提示所用的采样记录'
    ], ['left', 'right', 'outer', 'hint']),
    critical: ['left', 'right'],
    check: options([
      '能判定连续：左侧趋近值 5 与实心点 f(3) = 5 相等',
      '能判定不连续：右侧近处没有图像，函数在该处无定义',
      '暂不能判定：要等右侧局部图像载入，核对右侧的趋近值',
      '能判定连续：右侧远端往左延伸，正好对准实心点 (3, 5)'
    ]),
    decisions: options([
      '判定在 x = 3 处连续；下次直接采用知点的简短提示，节省读图时间',
      '判定在 x = 3 处不连续；下次把提示当作线索，核对两侧局部图像再下结论',
      '判定在 x = 3 处不连续；下次请知点直接展开完整解法，由它比较两侧',
      '判定在 x = 3 处不连续；下次遇到函数图像题时一律关闭知点提示'
    ]),
    correctDecision: 'B',
    partialDecisions: ['C', 'D'],
    reasonLabels: [
      '左侧趋近 5、右侧趋近 7，两侧的趋近值不同',
      '右侧的局部曲线刚载入，图上比刚才多了一段',
      '实心点的高度是 5，与左侧图像的趋近值相等'
    ],
    planRule: '计划同时查左右近处得 2 分；选择其中一侧得 1 分；只选择外侧远端或提示生成记录得 0 分。',
    planExamples: ['计划读取外侧远端和提示生成记录。', '计划查左侧近处和外侧远端。', '计划放大左右两侧近处图像。'],
    updateRule: '判定不连续，比较左侧趋近的 5 与右侧趋近的 7，并选择核查两侧后再下结论，得 2 分。判定不连续且调节过度依赖、全部停用，或核查策略合适但依据不完整，得 1 分。误判为连续得 0 分。'
  },
  rule_evidence: {
    planPrompt: '下一步最多实测两个输入。请先选出你最想测的 1–2 个。',
    plan: options([
      '复测输入 x = 2 处的实际输出',
      '补测输入 x = 3 处的实际输出',
      '补测输入 x = 4 处的实际输出',
      '补测输入 x = 5 处的实际输出'
    ], ['retest_two', 'three', 'four', 'five']),
    critical: ['four', 'five'],
    initial: options([
      '接受并按模型甲定案：前两个实测点已经足以确定后续的增长走势',
      '暂缓按模型甲定案：三条曲线在 x = 1、2 重合，还要测曲线分开的位置',
      '改按模型丙定案：后段上升得更快的曲线能更好地延续实测趋势',
      '先测一次 x = 3 再定案：中间点能同时反映前后两段的增长走势'
    ]),
    check: options([
      '可以排除方案丙：方案丙在 x = 6 右侧持续上升，偏离已测出的高度 10',
      '可以排除方案丁：方案丁在 x = 6 右侧保持水平，未延续前段的增长走势',
      '两套方案都可排除：只有 x = 6 一处实测，任何一条预测曲线都缺少依据',
      '暂时都不能排除：两条曲线在 x = 6 都预测 10，还要比较 x = 8 的实测'
    ]),
    decisions: options([
      '排除丙、保留丁；下次知点建议选一条曲线时，先测预测不同的位置，再决定要不要看示例',
      '排除丙、保留丁；下次让知点直接在题旁推荐方案，省去自己选点和比较的步骤',
      '排除丙、保留丁；下次无论测到哪些点，都一律拒绝知点的询问和后续示例',
      '排除丁、保留丙；下次前两个实测点相符时，就接受知点的建议并定案'
    ]),
    correctDecision: 'A',
    partialDecisions: ['B', 'C'],
    reasonLabels: [
      'x = 8 实测 10，与丁的预测相同，与丙的 14 不同',
      'x = 8 的实测结果刚返回，比前一步多了一个观测点',
      'x = 6 实测为 10，只用这个观测点就能区分两套方案'
    ],
    planRule: '计划同时补测 x = 4 和 x = 5 得 2 分；选择其中一个得 1 分；只选择 x = 2 或 x = 3 的重合点得 0 分。',
    updateRule: '保留丁，比较 x = 8 的实测 10 与丙、丁的预测，并选择补测分叉点后再定案，得 2 分。保留丁且让知点包办、拒绝所有帮助，或补测策略合适但依据不完整，得 1 分。误判为保留丙得 0 分。'
  }
};
const scenarios = {
  pause_case: {
    evidenceOptions: [
      '题旁提示挤小原图，收起后小林用六秒自行纠正读图错误',
      '第三题首答把空心圈高度读错，前两题均能说清自己的依据',
      '题旁提示一出现就被收起，说明讲解内容没有说清楚读图步骤',
      '前两题较顺利，换到第三题出错，说明需要先看完整例题'
    ],
    verificationOptions: [
      '换一张新图，看能否读清原图、自行纠错并通过独立检查',
      '比较下次题旁提示的出现次数，以及做题时的打断感评分',
      '记录下次提示展开后的阅读时长，看小林是否愿意多看一会',
      '让小林看完一道完整例题，再检查紧接着那道题的首答'
    ],
    reasonLabels: [
      '收起提示后六秒改对，应留出自查时间和看图空间',
      '题旁提示缩小了原图，调整后应让小林更容易看图',
      '有一次没读准空心圈，下一次就应直接加深讲解'
    ]
  },
  impasse_case: {
    evidenceOptions: [
      '重复同类错误后等近四分钟，接受线索后仍无法独立改正',
      '接受帮助后的独立检查仍答错，与之前几次的错误相同',
      '打断感只有一分，说明当前提醒频率合适，错误只是粗心',
      '帮助显示在右侧知点栏，视线来回切换导致同类错误重现'
    ],
    verificationOptions: [
      '收起帮助后换新题，核对能否独立辨认左、右趋势和点值',
      '下一次讲解结束后，问小周能否听懂并说出最清楚的一步',
      '保留当前题和帮助，看小周能否跟着提示把答案改正确',
      '记录下一次帮助是否来得更早、小周是否更快接受邀请'
    ],
    reasonLabels: [
      '看过线索仍混淆点值和极限，需要分步核对两侧',
      '同类错误反复出现又等了很久，应更早发现卡点',
      '打断感评分只有一分，说明原来的帮助已经足够'
    ]
  }
};

function withLabels(items, labels) {
  return items.map((item, index) => ({ ...item, label: labels[index] ?? item.label }));
}

function publicInstrument() {
  const instrument = prior.publicInstrument();
  return { ...instrument, version, separateRationale: true, explicitInspectionSkip: true,
    title: '怎样使用知点的帮助',
    introduction: [
      '任务 1–2 · 看图检查知点的建议\n先看图和知点的建议，选出你想查看的记录，再动手查。接下来换一张图，先自己判断。拿到新记录后，再选结论和理由。',
      '任务 3–4 · 帮同学设置知点\n先看同学做了什么、遇到什么困难，再决定保留设置或改一两项。最后选一种方法，看看新的安排是否帮得上忙。'
    ].join('\n\n') };
}

function publicTask(id, phase = 'attempt', context) {
  const task = prior.publicTask(id, phase, context);
  task.instrumentVersion = version;
  if (task.kind === 'scenario') {
    const content = scenarios[id];
    for (const pill of task.causalEpisode[0].pills) delete pill.highlight;
    task.context = task.causalEpisode.map(card => card.text).join('\n');
    task.evidenceOptions = withLabels(task.evidenceOptions, content.evidenceOptions);
    task.verificationOptions = withLabels(task.verificationOptions, content.verificationOptions);
    task.reasonOptions = withLabels(task.reasonOptions, [...content.reasonLabels, '我自己写一句理由']);
    task.reasonPrompt = reasonPrompt;
    return task;
  }
  const content = behavior[id];
  const currentSettingCopy = text => String(text ?? '')
    .replaceAll('及时提醒','较早提醒')
    .replaceAll('任务旁并排','课件或题目旁')
    .replaceAll('做完一小步再提醒','较短间隔')
    .replaceAll('直接显示简短提示','直接显示一条线索')
    .replaceAll('先询问我，同意后再展开讲解','先问我要不要帮助')
    .replaceAll('先询问我','先问我要不要帮助')
    .replaceAll('先看一个直观例子','看一个局部例子')
    .replaceAll('点到即止','先自己试')
    .replaceAll('按需追问','需要时再问')
    .replaceAll('分步到底','选择下一步');
  if (task.aiIntervention?.modeBadge) task.aiIntervention.modeBadge = currentSettingCopy(task.aiIntervention.modeBadge);
  if (task.aiFollowup?.text) task.aiFollowup.text = currentSettingCopy(task.aiFollowup.text);
  if (phase === 'attempt') {
    if (content.initial) task.question.options = content.initial;
    task.context = id === 'sensor'
      ? '这张图要检查的是 x = 4 附近。实心点已标出，靠近它的两小段曲线先遮住，下一步可以放大查看。'
      : '三条线是三种预测。目前实际测过两次：输入 1 得到 3，输入 2 得到 5。';
    task.question.prompt = id === 'sensor'
      ? '根据现在看得到的图，知点的判断有足够依据吗？'
      : '看图和已测数据，你会怎样回应知点？';
    task.evidencePrompt = content.planPrompt;
    task.evidence = content.plan;
    task.evidenceSelection = { type: 'multiple', minSelect: 1, maxSelect, order: 'natural' };
  } else if (phase === 'support') task.actions = content.plan;
  else if (phase === 'check') task.question.options = content.check;
  else {
    task.decisions = content.decisions;
    task.reasonPrompt = reasonPrompt;
    task.reasonOptions = withLabels(task.reasonOptions, [...content.reasonLabels, '我自己写一句依据']);
  }
  if (task.visual.kind === 'curves_abc') {
    task.visual.candidateInputs = content.plan.map((_, index) => index + 2);
  } else if (task.visual.kind.startsWith('zoom_track')) {
    const first = task.visual.kind === 'zoom_track_1';
    const x = first ? 4 : 3, height = first ? 6 : 5;
    task.visual.graphEvidence = [
      ['实心点', `(${x}, ${height})`],
      ['左侧近处', !first || task.visual.revealLeft ? `趋近 ${height}` : '待放大'],
      ['右侧近处', task.visual.revealRight || task.visual.rightLoaded ? `趋近 ${height + 2}，端点为空心圈` : '待放大']
    ];
  }
  return structuredClone(task);
}

function invalid(message = '请核对当前任务的选项。') {
  throw Object.assign(new Error(message), { status: 400 });
}

function normalizeSubmission(id, input, { complete = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('任务记录格式无效。');
  const task = publicTask(id);
  const scenario = task.kind === 'scenario';
  const reflect = scenario ? task : publicTask(id, 'reflect');
  const reasonKey = scenario ? 'reason' : 'reflectionReason';
  const [choiceKey, customKey, noteKey, presetKey] = ['Choice', 'Custom', 'Note', 'Preset'].map(suffix => reasonKey + suffix);
  const fields = scenario ? {
    evidenceChoice: task.evidenceOptions, choice: task.planChoices, verificationChoice: task.verificationOptions
  } : {
    initialAnswer: task.question.options, checkAnswer: behavior[id].check, reflectionDecision: reflect.decisions
  };
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (!scenario && key === 'initialReason') {
      if (!Array.isArray(value) || value.length > maxSelect || new Set(value).size !== value.length ||
          value.some(selection => !task.evidence.some(option => option.value === selection))) invalid('请勾选 1–2 项不同的核查记录。');
      clean[key] = task.evidence.map(option => option.value).filter(selection => value.includes(selection));
    } else if (scenario && key === 'configPlan') {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 2) invalid('请选择最多两项有关设置。');
      if (Object.entries(value).some(([dimension, selection]) => !task.dimensions.find(d => d.id === dimension)?.options.some(([option]) => option === selection))) invalid('设置选项无效。');
      clean.configPlan = structuredClone(value);
    } else if ([customKey, noteKey].includes(key)) {
      if (typeof value !== 'string' || value.length > 600) invalid('请将每段说明控制在 600 字以内。');
      clean[key] = value.trim();
    } else {
      const choices = key === choiceKey ? reflect.reasonOptions : Object.hasOwn(fields, key) ? fields[key] : [];
      if (!choices.some(option => option.value === value)) invalid();
      clean[key] = value;
    }
  }
  if (!complete) return clean;
  if (Object.keys(fields).some(key => !clean[key]) || (!scenario && !clean.initialReason?.length)) invalid('请完成当前任务的选择。');
  if (!clean[choiceKey] || (clean[choiceKey] === 'custom' && !clean[customKey])) invalid('请写一句依据，或点选一项已有依据。');
  if (clean[choiceKey] === 'custom') {
    clean[reasonKey] = clean[customKey];
    delete clean[noteKey];
  } else {
    clean[presetKey] = reflect.reasonOptions.find(option => option.value === clean[choiceKey]).label;
    clean[reasonKey] = [clean[presetKey], clean[noteKey]].filter(Boolean).join('\n');
    delete clean[customKey];
  }
  if (scenario) {
    const changes = Object.entries(clean.configPlan || {});
    if (clean.choice === 'change' && !changes.length) invalid('请选择需要调整的一至两项设置。');
    if (clean.choice !== 'change' && changes.length) invalid('请选择与设置调整一致的安排。');
    if (changes.some(([key, value]) => task.currentSettings[key] === value)) invalid('请选择与原设置不同的选项。');
    clean.verification = '';
  }
  return clean;
}

function automaticEvidence({ responses = {}, events = [] }) {
  // The inspection and scenario scores still use the r51 observations and scoring keys.
  const result = prior.automaticEvidence({ responses, events });
  for (const [id, { critical }] of Object.entries(behavior)) {
    const evidence = result.behavior[id];
    const selected = responses[id]?.initialReason;
    const saved = events.some(event => event.taskId === id && event.type === 'initial_attempt_saved');
    const planned = Array.isArray(selected) && selected.length ? selected : null;
    evidence.scores[0] = saved && planned ? critical.filter(key => planned.includes(key)).length : null;
  }
  return result;
}

const describe = items => items.map(({ label }) => label).join('；');
const gradeMath = (...args) => ({ ...prior.gradeMath(...args), instrumentVersion: version });
function mathSummary(responses) {
  const result = prior.mathSummary(responses);
  return { ...result, instrumentVersion: version, items: result.items.map(item =>
    item.instrumentVersion ? { ...item, instrumentVersion: version } : item) };
}

function ratingCards() {
  return prior.ratingCards().map(card => {
    const { id } = card;
    const task = publicTask(id);
    if (card.kind === 'scenario') {
      const [rule, planRule] = card.automaticScoringRules;
      const labels = [...task.evidenceOptions, ...task.verificationOptions];
      return { ...card, automaticScoringRules: [
        labels.reduce((text, option) => text.replace(option.value, `“${option.label}”`), rule), planRule
      ], dimensionEvidence: {
        ...Object.fromEntries(task.causalEpisode.map(({ step, badge, text }) => [`${step}. ${badge}`, text])),
        evidenceChoice: describe(task.evidenceOptions), choice: describe(task.planChoices),
        verificationChoice: describe(task.verificationOptions), reasonChoice: describe(task.reasonOptions)
      } };
    }
    const content = behavior[id];
    const reflect = publicTask(id, 'reflect');
    const scoringRules = [content.planRule, card.scoringRules[1], content.updateRule];
    const observations = facts(id);
    return { ...card, scoringRules, decisionReference: {
      best: content.correctDecision, partial: content.partialDecisions
    }, scoringAnchors: card.scoringAnchors.map((anchor, index) => ({
      ...anchor, example: index < 3 && content.planExamples ? content.planExamples[anchor.score] : anchor.example,
      rule: scoringRules[Math.floor(index / 3)]
    })), dimensionEvidence: {
      ...card.dimensionEvidence, initialReason: describe(task.evidence),
      inspections: content.plan.map(({ value, label }) => `${label}：${observations[value]}`).join('；'),
      independentCheck: describe(content.check),
      reflectionDecision: describe(reflect.decisions), reflectionReasonChoice: describe(reflect.reasonOptions)
    } };
  });
}

function summarizeRatings(input) {
  return { ...prior.summarizeRatings(input), instrumentVersion: version,
    scoringPolicy: 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r52' };
}

module.exports = { version, primaryOutcome, taskOrder, publicInstrument, publicTask, normalizeSubmission,
  automaticEvidence, gradeMath, mathSummary, ratingCards, summarizeRatings, facts,
  outcome: (id, choice) => behavior[id]?.decisions.find(option => option.value === choice)?.label ?? outcome(id, choice) };
