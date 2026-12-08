'use strict';

const r38 = require('./regulation-transfer-r38');
const { dimensions, optionsFor } = require('../../app/shared/learner-preferences');
const version = 'regulation-transfer-r48-20261208';
const primaryOutcome = 'behavior_12';
const order = [
  { id: 'sensor', kind: 'behavior', title: '核查趋势草稿', fullTitle: '核查趋势草稿：单点读数能当成变化趋势吗？', budgetSeconds: 360 },
  { id: 'rule_evidence', kind: 'behavior', title: '核查公式草稿', fullTitle: '核查公式草稿：只凭前两次实测能敲定公式吗？', budgetSeconds: 360 },
  { id: 'pause_case', kind: 'scenario', title: '帮小林调设置', fullTitle: '帮小林调设置：读图时留出看图空间与自查机会', budgetSeconds: 180 },
  { id: 'impasse_case', kind: 'scenario', title: '帮小周调设置', fullTitle: '帮小周调设置：概念卡住时给足分步引导', budgetSeconds: 180 }
];
const taskOrder = order.map(task => task.id);
const choices = labels => labels.map((label, index) => ({ value: 'ABCD'[index], label }));
const question = (id, prompt, labels) => ({ id, type: 'single', prompt, options: choices(labels), maxScore: 1 });
const finalStage = '情境 B · 新数据到齐，作出最终结论';
const firstStage = '情境 A · 核查 AI 草稿';
const draft = text => ({ speaker: 'AI 小助手草稿', text });

const behavior = {
  sensor: {
    initialKey: 'B', checkKey: 'C',
    guide: '1 号仪表整点为 9.0，两侧均趋近 5.0。2 号仪表整点为 12.0，左侧趋近 12.0，右侧传回后可见趋近 15.0。',
    attempt: {
      stageLabel: firstStage,
      context: '校园实验室的 1 号水温监测仪需要填写“靠近第 7 分钟时的变化趋势”。目前图上只显示了第 7 分钟整点那一刻的实心点读数 9.0，左右两侧靠近 7 分钟的曲线数据还被遮住（下一步可点开核查）。',
      aiDraft: draft('“图上第 7 分钟这一刻的实心点读数是 9.0，所以‘靠近第 7 分钟时的趋势值’这一栏直接填 9.0 就行！”'),
      visual: { kind: 'sensor_t7', revealLeft: false, revealRight: false },
      question: question('sensor-initial', '只看到“第 7 分钟这一刻的读数是 9.0”，你同意 AI 直接把“靠近第 7 分钟时的趋势值”填成 9.0 吗？', [
        '同意，这一刻读数是 9.0，趋势值就是 9.0',
        '不同意，单点读数不等于附近趋势，目前还看不出两侧靠近哪个数',
        '只有这一刻没有读数时，才需要看两侧变化'
      ]),
      evidencePrompt: '下一步将开放数据查询。要查清“靠近第 7 分钟时的真实趋势值”，最关键该查哪部分数据？',
      evidence: choices([
        '同时查第 7 分钟左侧靠近和右侧靠近的读数变化',
        '只查第 7 分钟左侧靠近的读数变化就够了',
        '不用查两侧，只核对第 7 分钟整点这一个数有没有记错'
      ])
    },
    support: {
      stageLabel: '情境 A · 点开数据核查',
      invitation: '现在数据查询已开放。点击下方按钮，把图上被遮住的区域揭开核实（可按需点选多项）：',
      visual: { kind: 'sensor_t7' },
      actions: [
        { value: 'left', label: '点开左侧靠近 7 分钟的数据（6.5 → 6.99 分）' },
        { value: 'right', label: '点开右侧靠近 7 分钟的数据（7.5 → 7.01 分）' },
        { value: 'hint', label: '查看第 7 分钟整点 9.0 的设备备注' }
      ]
    },
    facts: {
      left: '左侧数据已揭开：从左边越靠近第 7 分钟，曲线读数越接近 5.0（6.5 分→5.2，6.9 分→5.04）。',
      right: '右侧数据已揭开：从右边越靠近第 7 分钟，曲线读数也越接近 5.0（7.5 分→4.8，7.1 分→4.96）。',
      hint: '设备备注：第 7 分钟整点恰好遇到传感器瞬时自检脉冲，单点跳到了 9.0，不代表前后趋势。'
    },
    closureBanner: '真相已查清：左右两侧靠近第 7 分钟时都趋近 5.0（整点 9.0 只是单点跳变），AI 草稿直接填 9.0 确实错了！',
    check: {
      stageLabel: '情境 B · 独立检验（半边数据先到）',
      notice: '下面换看 2 号监测仪（观察第 3 分钟）。目前只传回了左侧曲线与整点读数，右侧数据还没传回。',
      visual: { kind: 'sensor_t3', rightLoaded: false },
      question: question('sensor-check', '如图，2 号监测仪第 3 分钟整点读数为 12.0，左侧靠近时也趋近 12.0，但右侧数据还没传回。此时能确定第 3 分钟处的“双侧共同趋势值”吗？', [
        '能确定，双侧共同趋势值一定是 12.0',
        '能确定，肯定不存在共同趋势',
        '还不能确定，必须等右侧靠近 3 分钟的数据传回后才能判断'
      ])
    },
    reflect: {
      stageLabel: finalStage,
      visual: { kind: 'sensor_t3', rightLoaded: true },
      chartData: { right: [[3, 15], [3.6, 15.2], [4.3, 15.6], [5, 15.8]] },
      newEvidence: '右侧数据刚刚传回（见图上右侧橙色曲线）：从右边越靠近第 3 分钟，读数越接近 15.0！',
      decisions: choices([
        '把第 3 分钟的双侧共同趋势值填为 12.0',
        '标记“左右两侧趋近值不同，第 3 分钟处不存在双侧共同趋势”',
        '暂不下结论，只重新查看左半边旧记录'
      ]),
      responsePrompt: '用一句话写下你的数据依据（结合图上左右两侧各自靠近的数值说明）：'
    },
    outcomes: ['已选择填入共同趋势 12.0。', '已选择标记两侧不存在共同趋势。', '已选择暂不下结论、回看左侧记录。']
  },
  rule_evidence: {
    initialKey: 'B', checkKey: 'D',
    guide: '甲乙在 x = 1、2、3 的预测相同。x = 4 实测 10，只符合乙。在新实验中，x = 5 的实测和两套预测均为 9，x = 6 的实测 13 符合丁的 13，与丙的 11 不符。',
    attempt: {
      stageLabel: firstStage,
      context: '实验课记录了某装置在输入 x = 1 和 x = 2 时的实际输出。候选方案有公式甲和公式乙两套，x = 3 和 x = 4 尚未实测。',
      aiDraft: draft('“输入 x = 1 和 x = 2 的实测结果跟公式甲算出来的一模一样！不用再测了，实验规律肯定是公式甲。”'),
      visual: { kind: 'table_ab', revealThree: false, revealFour: false },
      question: question('rule_evidence-initial', '只凭表格里 x = 1 和 x = 2 这两行已测数据，能确定实验规律一定是公式甲吗？', [
        '能确定，因为前两行实测都和公式甲一致',
        '不能确定，前两行上公式甲和公式乙的预测完全一样，两套都有可能',
        '能确定其实是公式乙'
      ]),
      evidencePrompt: '下一步将开放实验补测。如果只能优先补测一个输入值来区分公式甲和公式乙，最该测哪一行？',
      evidence: choices(['重测 x = 1', '重测 x = 2', '补测 x = 3（甲预测 6，乙预测 6）', '补测 x = 4（甲预测 8，乙预测 10）'])
    },
    support: {
      stageLabel: '情境 A · 动手补测数据',
      invitation: '实验测试台已开放。点击下方按钮补测对应输入，表格里的实测值会实时填入：',
      visual: { kind: 'table_ab' },
      actions: [
        { value: 'three', label: '补测输入 x = 3 的实际输出' },
        { value: 'four', label: '补测输入 x = 4 的实际输出' },
        { value: 'hint', label: '查看区分公式的思路提示' }
      ]
    },
    facts: {
      three: '补测完成：输入 x = 3 时实际输出为 6（公式甲预测 6，公式乙也预测 6，两者仍无法区分）。',
      four: '补测完成：输入 x = 4 时实际输出为 10（公式甲预测 8，公式乙预测 10，已能区分两套公式！）。',
      hint: '思路提示：只有当两套公式对同一个输入的预测结果不同时，实测该输入才能把它们区分开。'
    },
    closureBanner: '真相已查清：x = 4 实测输出为 10（符合公式乙预测的 10，与公式甲预测的 8 不符），AI 草稿过早认定公式甲确实错了！',
    check: {
      stageLabel: '情境 B · 独立检验（首条数据先到）',
      notice: '下面换一组新实验（候选公式丙 vs 公式丁）。目前刚测出 x = 5 的输出，x = 6 还在测量中。',
      visual: { kind: 'table_cd', sixLoaded: false },
      question: question('rule_evidence-check', '如表所示，刚测出 x = 5 的实际输出为 9（x = 6 尚未测出）。现在能排除哪套候选公式？', [
        '可以排除公式丙', '可以排除公式丁', '公式丙和公式丁都可以排除', '两套都还不能排除，因为 x = 5 处它们预测的都是 9'
      ])
    },
    reflect: {
      stageLabel: finalStage,
      visual: { kind: 'table_cd', sixLoaded: true },
      measured: { 6: 13 },
      newEvidence: 'x = 6 的实测结果刚刚公布（见表高亮行）：输入 x = 6 时，实际输出为 13！',
      decisions: choices(['排除公式丙，保留公式丁', '排除公式丁，保留公式丙', '两套都继续保留，暂不排除', '暂不下结论，只看一般性提示']),
      responsePrompt: '用一句话写下你的数据依据（结合 x = 6 的实测值与丙、丁各自的预测值说明）：'
    },
    outcomes: ['已选择排除公式丙、保留公式丁。', '已选择排除公式丁、保留公式丙。', '已选择继续保留两套公式。', '已选择暂不下结论、查看一般提示。']
  }
};

const caseCards = {
  pause_case: {
    student: '小林',
    goodAt: '前两道读图题都独立答对，也能说清依据。',
    trouble: '第一次读新图时把空心圈当成函数值。提交后，提示面板把原图挤小了一半。',
    quote: '我想先自己看清这张图上的点，不想一错就被挤占画面。'
  },
  impasse_case: {
    student: '小周',
    goodAt: '在“左右极限与连续”一节试过原题，也做了提示后的独立小题。',
    trouble: '连续两次把实心点高度当成双侧极限。知点隔很久才提醒，只给一句线索。他看完仍分不清两侧趋近值，独立小题也答错了。',
    quote: '光看一句方向提示我还是转不过弯，希望能一步步拆开或者先看个简单例子。'
  }
};
const scenarioDimensions = dimensions.map(({ id, short, title }) => ({ id, label: short, title, options: optionsFor(id, true) }));
const initialChart = { left: [[5, 5.8], [6.5, 5.2], [6.9, 5.04], [7, 5]], right: [[7, 5], [7.1, 4.96], [7.5, 4.8], [9, 4.2]] };
const experimentRows = {
  table_ab: [[1, 2, 2, 2], [2, 4, 4, 4], [3, 6, 6], [4, 8, 10]],
  table_cd: [[5, 9, 9, 9], [6, 11, 13]]
};
const invalid = (message = '请核对当前任务的选项。') => { throw Object.assign(new Error(message), { status: 400 }); };

function publicInstrument() {
  return {
    ...r38.publicInstrument(), version, primaryOutcome, order: structuredClone(order),
    compactEvidence: true, structuredScenarios: true, editableReflectDecision: true,
    singleScenarioRationale: true, directScenarioGrid: true, allowTaskSkip: false,
    scenarioMaxScore: 12, timingPolicy: 'advisory_no_forced_cutoff', designBudgetSeconds: 1080,
    title: 'AI 学习搭档实战：核查结论与调优设置',
    introduction: '任务 1–2（核查 AI 小助手的草稿结论）：AI 小助手只看了一半数据就急着下结论。请判断它哪里不严谨，点开数据核查，再用分批传回的新数据作判断。\n任务 3–4（帮同学调好“知点”助手设置）：两位同学用知点学习时遇到了困扰。请直接在卡片上修改 1–2 项最关键的设置，并选出检验效果的方法。'
  };
}

function publicTask(id, phase = 'attempt', { inspections = [] } = {}) {
  const item = order.find(task => task.id === id);
  if (!item) invalid('未知的任务。');
  const base = { ...item, instrumentVersion: version };
  const task = behavior[id];
  if (item.kind === 'scenario') {
    return {
      ...r38.publicTask(id, phase), ...base, caseCard: structuredClone(caseCards[id]), dimensions: structuredClone(scenarioDimensions),
      verificationPrompt: '下一题观察什么，最能检验你的安排是否有效？'
    };
  }
  if (!['attempt', 'support', 'check', 'reflect'].includes(phase)) invalid('任务阶段无效。');
  const copy = { ...base, ...structuredClone(task[phase]) };
  if (experimentRows[copy.visual.kind]) copy.tableRows = structuredClone(experimentRows[copy.visual.kind]);
  if (phase === 'support') {
    if (id === 'sensor') {
      copy.chartData = structuredClone(Object.fromEntries(Object.entries(initialChart).filter(([side]) => inspections.includes(side))));
      if (inspections.includes('left') && inspections.includes('right')) copy.closureBanner = task.closureBanner;
    } else {
      copy.measured = {};
      if (inspections.includes('three')) copy.measured[3] = 6;
      if (inspections.includes('four')) {
        copy.measured[4] = 10;
        copy.closureBanner = task.closureBanner;
      }
    }
  }
  return copy;
}

function normalizeSubmission(id, input, options) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('任务记录格式无效。');
  if (Object.hasOwn(behavior, id)) return r38.normalizeSubmission(id, input, options);
  if (!Object.hasOwn(caseCards, id)) invalid('未知的任务。');
  const clean = r38.normalizeSubmission(id, input);
  // A partial patch without verification must leave a previously stored field alone.
  if (options?.complete) {
    if (['evidenceChoice', 'choice', 'verificationChoice', 'reason'].some(field => !clean[field])) invalid('请选择证据、设置方案和检验方式，并写一句话理由。');
    const changes = Object.entries(clean.configPlan || {});
    if (clean.choice === 'change' && !changes.length) invalid('请选择需要调整的一至两项设置。');
    if (clean.choice !== 'change' && changes.length) invalid('请选择与设置调整一致的安排。');
    const { currentSettings } = r38.publicTask(id);
    if (changes.some(([key, value]) => currentSettings[key] === value)) invalid('请选择与原设置不同的选项。');
  }
  if (!options?.partial) clean.verification ??= '';
  return clean;
}

function automaticEvidence(session) {
  const automatic = r38.automaticEvidence(session);
  const { sensor } = automatic.behavior;
  if (sensor.scores[1] !== null) {
    sensor.scores[1] = sensor.inspectedLeft && sensor.inspectedRight ? 2 :
      sensor.inspectedLeft || sensor.inspectedRight || sensor.inspections.includes('hint') ? 1 : 0;
  }
  return automatic;
}

function gradeMath(id, phase, response) {
  const task = Object.hasOwn(behavior, id) && behavior[id];
  if (!task || !['initial', 'check'].includes(phase)) invalid();
  const item = task[phase === 'initial' ? 'attempt' : 'check'].question;
  if (!item.options.some(option => option.value === response) && !['__skip__', '__unknown__'].includes(response)) invalid();
  const correct = response === '__skip__' ? null : response === task[phase + 'Key'];
  return { instrumentVersion: version, questionId: item.id, response, responseKind: response === '__skip__' ? 'skipped' : response === '__unknown__' ? 'dont_know' : 'answer', correct, score: correct === null ? null : Number(correct), maxScore: 1, complete: correct !== null };
}

function mathSummary(responses = {}) {
  const items = Object.keys(behavior).flatMap(id => ['initial', 'check'].map(phase => {
    const response = responses[id]?.[phase] ?? responses[id]?.[phase + 'Answer'];
    return response ? gradeMath(id, phase, response) : { questionId: id + '-' + phase, complete: false, score: null };
  }));
  return { instrumentVersion: version, items, maxScore: 4, score: items.every(item => item.complete) ? items.reduce((sum, item) => sum + item.score, 0) : null, separateFromRegulationScore: true };
}

function ratingCards() {
  return r38.ratingCards().map(card => {
    const task = behavior[card.id];
    const { title } = publicTask(card.id);
    if (!task) return {
      ...card, title,
      scoringProcedure: '依据选中的记录、设置安排、检验方式及一句话理由，对证据识别、决定匹配、独立核验各评 0–2 分。',
      criteria: card.criteria.map(criterion => criterion.id === 'plan_verification' ? {
        ...criterion, levels: ['选择无关观察', '选择相关但不足的观察', '选择收起提示后用新题同时检验独立表现与原有困难']
      } : criterion)
    };
    const sensor = card.id === 'sensor';
    const actionRule = '行动：主动查过左右两侧得 2 分。只查一侧或只看设备备注得 1 分。未核对得 0 分。';
    const updateExamples = sensor ? [
      '填入共同趋势 12.0，依据只提到整点读数。',
      '回看左侧旧记录，理由提到刚传回的右侧读数。',
      '标记不存在共同趋势，说明左侧趋近 12.0、右侧趋近 15.0。'
    ] : [
      '排除丁，理由只提到 x = 5 实测为 9。',
      '暂时保留两套公式，理由提到 x = 6 的实测刚公布。',
      '排除丙、保留丁，说明 x = 6 实测为 13，符合丁的 13，与丙的 11 不符。'
    ];
    const describe = options => options.map(({ value, label }) => `${value} = ${label}`).join('；');
    return {
      ...card, title, guide: task.guide,
      scoringRules: card.scoringRules.map((rule, index) => sensor && index === 1 ? actionRule : rule),
      scoringAnchors: card.scoringAnchors.map(anchor => {
        if (anchor.criterionId === 'update') return { ...anchor, example: updateExamples[anchor.score] };
        if (anchor.criterionId !== 'action' || !sensor) return anchor;
        return { ...anchor, example: ['未打开任何核对材料。', '只查看了左侧的数据。', '分别点开左侧和右侧的数据。'][anchor.score], rule: actionRule };
      }),
      dimensionEvidence: {
        ...card.dimensionEvidence,
        initialReason: describe(task.attempt.evidence),
        inspections: Object.entries(task.facts).map(([key, value]) => `${key} = ${value}`).join('；'),
        reflectionDecision: describe(task.reflect.decisions)
      },
      mathKeys: { initial: { answer: task.initialKey, analysis: task.guide }, check: { answer: task.checkKey, analysis: task.guide } }
    };
  });
}

function summarizeRatings(input) {
  return {
    ...r38.summarizeRatings(input), instrumentVersion: version,
    scoringPolicy: 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r48'
  };
}

module.exports = {
  version, primaryOutcome, taskOrder, publicInstrument, publicTask, normalizeSubmission, automaticEvidence, gradeMath, mathSummary,
  ratingCards, summarizeRatings, facts: id => ({ ...behavior[id].facts }),
  outcome: (id, choice) => behavior[id].outcomes['ABCD'.indexOf(choice)]
};
