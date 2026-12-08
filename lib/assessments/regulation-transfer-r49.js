'use strict';

const r48 = require('./regulation-transfer-r48');
const { behaviorSummary } = require('../../app/shared/learner-preferences');

const version = 'regulation-transfer-r49-20261208';
const primaryOutcome = 'behavior_12';
const order = [
  { id: 'sensor', kind: 'behavior', title: '微沙盒 1：核验 AI 趋势提示', fullTitle: '主动伴学微沙盒 1：当 AI 直接弹出捷径结论时，如何查证趋势？', budgetSeconds: 360 },
  { id: 'rule_evidence', kind: 'behavior', title: '微沙盒 2：检验 AI 公式猜想', fullTitle: '主动伴学微沙盒 2：当 AI 主动询问是否提前锁定公式时，如何设计诊断测试？', budgetSeconds: 360 },
  { id: 'pause_case', kind: 'scenario', title: '调优台 1：帮小林调设置', fullTitle: '六维伴学调优台 1：小林读图被过早挤占画面', budgetSeconds: 180 },
  { id: 'impasse_case', kind: 'scenario', title: '调优台 2：帮小周调设置', fullTitle: '六维伴学调优台 2：小周连错却只得一句提示', budgetSeconds: 180 }
];

const independentBanner = '🔒 独立检验环节 · AI 伴学助手已自动安静收起，请独立判断';
const followup = text => ({ speaker: 'AI 伴学助手 · 再确认', text });
const sandbox = {
  sensor: {
    stageLabel: '第 1 步 · 判断弹出的提示',
    context: '给实验室的 1 号水温监测仪填写“靠近第 7 分钟时的趋势值”。目前只收到第 7 分钟整点读数，稍后可查询两侧记录。',
    aiIntervention: {
      modeBadge: '当前 AI 模式：直接弹出提示',
      speaker: 'AI 伴学助手',
      text: '第 7 分钟整点是 9.0。我建议把趋势值直接填成 9.0。'
    },
    invitation: '现在可以查询两侧记录。点选要查看的材料，图中会显示对应曲线。',
    facts: {
      left: '左侧越靠近第 7 分钟，读数越接近 5.0（6.5 分钟为 5.2，6.9 分钟为 5.04）。',
      right: '右侧越靠近第 7 分钟，读数越接近 5.0（7.5 分钟为 4.8，7.1 分钟为 4.96）。',
      hint: 'AI 提示记录显示，弹出建议时只读到了整点数据。设备在这一刻自检，整点读数跳到了 9.0。'
    },
    closureBanner: '两侧越靠近第 7 分钟，读数越接近 5.0。整点读数为 9.0。',
    aiFollowup: followup('右侧记录已更新。你要怎样填写趋势结论？下次遇到类似数据，我应在什么条件下提出结论？'),
    decisions: [
      '填入共同趋势 12.0；允许 AI 在整点与一侧读数对得上时给出结论。',
      '记录两侧趋近值不同、没有共同趋势；要求 AI 核对左右两侧后再提出趋势结论。',
      '暂缓结论、回看左侧旧记录；让 AI 等整点连续复测后再提出趋势结论。'
    ],
    reason: '用一句话说明图上哪些读数支持你的结论和给 AI 定的条件。',
    updateReasons: [
      '整点读数是 12.0，所以可以按 12.0 填。',
      '右侧记录刚传回，我想先回看左侧。',
      '左侧趋近 12.0，右侧趋近 15.0。两侧结果不同，AI 得看齐两侧才能判断共同趋势。'
    ],
    anchorOrder: [0, 2, 1]
  },
  rule_evidence: {
    stageLabel: '第 1 步 · 回应 AI 的询问',
    context: '实验装置有甲、乙两套候选公式。你已测完 x = 1 和 x = 2，接下来可以补测 x = 3 或 x = 4。',
    aiIntervention: {
      modeBadge: '当前 AI 模式：小步后主动询问',
      speaker: 'AI 伴学助手',
      text: '前两次实测都符合公式甲。要先确定用甲，省下后面的补测吗？'
    },
    invitation: '选择要补测的输入，实测值会填到表里。也可以查看 AI 发出询问时依据的记录。',
    facts: {
      three: 'x = 3 的实测输出为 6。甲、乙都预测 6。',
      four: 'x = 4 的实测输出为 10。甲预测 8，乙预测 10。',
      hint: 'AI 在记完两行后看到实测值与甲一致，就询问是否确定用甲。当时甲、乙对这两行的预测相同。'
    },
    closureBanner: 'x = 4 的实测输出为 10，符合公式乙的预测，与公式甲预测的 8 不同。',
    aiFollowup: followup('下一行实测已入表。你会怎样处理这两套公式？下次我在什么条件下可以建议确定公式？'),
    decisions: [
      '排除丙、保留丁；要求 AI 先拿到能区分候选公式的实测值，再建议确定公式。',
      '排除丁、保留丙；允许 AI 在首个实测值吻合时就建议确定公式。',
      '继续保留两套公式；让 AI 等两套公式各有一次吻合时再提出选择。',
      '暂缓选择，先看通用提示；允许 AI 在解释公式用途后就给出选择建议。'
    ],
    reason: '用一句话说明表里哪些实测和预测支持你的选择和给 AI 定的条件。',
    updateReasons: [
      'x = 5 实测是 9，所以可以保留丙。',
      'x = 6 的实测刚出来，我想先保留两套。',
      'x = 6 实测 13，符合丁的 13，与丙的 11 不符。AI 可以用这种测量区分候选项。'
    ],
    anchorOrder: [1, 2, 0]
  }
};

const caseEpisodes = {
  pause_case: {
    intervention: '小林第一次提交新读图题，把空心圈当成了函数值。知点随即在题目旁直接弹出一条提示，把原图挤小了一半。',
    result: '小林此前两道读图题都独立答对，并能说明依据。这次提示收起后，他自己把函数值改成了实心点的纵坐标。他说：“我想先自己看清这张图上的点，也想让图保持原来的大小。”'
  },
  impasse_case: {
    intervention: '小周连续两次把实心点高度当成双侧极限。隔了较长一段时间，知点在右栏发出邀请。小周打开后看到一句线索，这轮提示就结束了。',
    result: '提示收起后，小周在独立小题上仍把点值当作双侧极限。他说：“我看完一句提示还是分不清左右怎么靠近，想有人带我分步看看，或者先看个简单例子。”'
  }
};

const planChoices = [
  { value: 'change', label: '调整 1–2 项最关键设置' },
  { value: 'keep', label: '保持原设置不变' },
  { value: 'observe', label: '先了解更多情况' }
];

function publicInstrument() {
  return {
    ...r48.publicInstrument(), version, primaryOutcome, order: structuredClone(order),
    coRegulationSandbox: true, liveBehaviorPreview: true,
    title: '主动式 AI 伴学实战：核验提示与调优设置',
    introduction: [
      '第一部分（任务 1–2 · 主动伴学微沙盒）\n先回应 AI 的提示或询问，再打开数据核查。AI 收起后，请独立判断一道新题。补充数据到齐时，选出结论和下次接受 AI 建议的条件。',
      '第二部分（任务 3–4 · 六维伴学调优台）\n按顺序看同学当时的设置、知点怎样介入和后续表现。你可以保留设置或调整一至两项，并预览每项设置对应的行为。最后选一个新题检验办法，写一句理由。'
    ].join('\n\n')
  };
}

function scenarioTask(task) {
  const { intervention, result } = caseEpisodes[task.id];
  const { currentSettings, dimensions, caseCard } = task;
  const original = dimensions.map(({ options, id }) => options.find(([value]) => value === currentSettings[id])[1]);
  const causalEpisode = [
    { step: 1, badge: '当时设置', text: original.join(' · ') },
    { step: 2, badge: '知点实际介入', text: intervention },
    { step: 3, badge: '后续结果与同学诉求', text: result }
  ];
  // Supply the shared policy descriptions for environments without the browser global.
  const behaviorByOption = Object.fromEntries(dimensions.map(({ id, options }) => [
    id, Object.fromEntries(options.map(([value]) => {
      const settings = Object.entries({ ...currentSettings, [id]: value }).map(([key, v]) => [key, { value: v }]);
      return [value, behaviorSummary(Object.fromEntries(settings)).find(([key]) => key === id)[1]];
    }))
  ]));
  return {
    ...task, causalEpisode, behaviorByOption, planChoices: structuredClone(planChoices), options: structuredClone(planChoices),
    context: `${intervention} ${result}`,
    caseCard: { ...caseCard, trouble: intervention }
  };
}

function publicTask(id, phase = 'attempt', options) {
  const task = { ...r48.publicTask(id, phase, options), ...order.find(item => item.id === id), instrumentVersion: version };
  if (task.kind === 'scenario') return scenarioTask(task);
  const content = sandbox[id];
  if (phase === 'attempt') {
    const { stageLabel, context, aiIntervention } = content;
    const { speaker, text } = aiIntervention;
    return { ...task, stageLabel, context, aiIntervention: { ...aiIntervention }, aiDraft: { speaker, text } };
  }
  if (phase === 'support') {
    return {
      ...task, stageLabel: id === 'sensor' ? '第 2 步 · 点开数据核查' : '第 2 步 · 动手补测数据',
      invitation: content.invitation,
      actions: task.actions.map(action => action.value === 'hint' ? { ...action, label: '查看 AI 当时依据的记录' } : action),
      ...(task.closureBanner && { closureBanner: content.closureBanner })
    };
  }
  if (phase === 'check') return {
    ...task, stageLabel: id === 'sensor' ? '第 3 步 · 半边数据先到' : '第 3 步 · 首条数据先到', independentBanner
  };
  const decisions = task.decisions.map((option, index) => ({ ...option, label: content.decisions[index] }));
  const newEvidence = id === 'sensor' ? '右侧曲线已传回。越靠近第 3 分钟，右侧读数越接近 15.0。' : 'x = 6 的实测输出为 13，见表中高亮的一行。';
  return {
    ...task, stageLabel: '第 4 步 · 新数据到齐', newEvidence, decisions,
    aiFollowup: { ...content.aiFollowup }, responsePrompt: content.reason
  };
}

const gradeMath = (...args) => ({ ...r48.gradeMath(...args), instrumentVersion: version });

function mathSummary(responses) {
  const summary = r48.mathSummary(responses);
  return { ...summary, instrumentVersion: version, items: summary.items.map(item => item.instrumentVersion ? { ...item, instrumentVersion: version } : item) };
}

const describeOptions = options => options.map(({ value, label }) => `${value} = ${label}`).join('；');

function ratingCards() {
  return r48.ratingCards().map(card => {
    const { id } = card;
    const task = publicTask(id);
    if (card.kind === 'scenario') return {
      ...card, title: task.title,
      dimensionEvidence: {
        ...Object.fromEntries(task.causalEpisode.map(({ step, badge, text }) => [`${step}. ${badge}`, text])),
        evidenceChoice: describeOptions(task.evidenceOptions),
        choice: describeOptions(task.planChoices),
        verificationChoice: describeOptions(task.verificationOptions)
      }
    };
    const support = publicTask(id, 'support');
    const reflect = publicTask(id, 'reflect');
    const content = sandbox[id];
    return {
      ...card, title: task.title,
      scoringAnchors: card.scoringAnchors.map(anchor => {
        if (anchor.criterionId !== 'update') return anchor;
        const { label } = reflect.decisions[content.anchorOrder[anchor.score]];
        return { ...anchor, example: `${label} 理由：“${content.updateReasons[anchor.score]}”` };
      }),
      dimensionEvidence: {
        ...card.dimensionEvidence,
        aiIntervention: `${task.aiIntervention.modeBadge}。${task.aiIntervention.text}`,
        inspections: support.actions.map(({ value, label }) => `${value} = ${label}。${content.facts[value]}`).join(' '),
        independentCheck: describeOptions(publicTask(id, 'check').question.options),
        reflectionDecision: describeOptions(reflect.decisions)
      }
    };
  });
}

function summarizeRatings(input) {
  return {
    ...r48.summarizeRatings(input), instrumentVersion: version,
    scoringPolicy: 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r49'
  };
}

module.exports = {
  version, primaryOutcome, taskOrder: order.map(task => task.id), publicInstrument, publicTask,
  normalizeSubmission: r48.normalizeSubmission, automaticEvidence: r48.automaticEvidence,
  gradeMath, mathSummary, ratingCards, summarizeRatings,
  facts: id => ({ ...sandbox[id].facts }),
  outcome: (id, choice) => sandbox[id].decisions['ABCD'.indexOf(choice)] ?? null
};
