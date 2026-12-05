'use strict';

const prior = require('./regulation-transfer-r37');
const rubric = require('./regulation-transfer-r31');
const version = 'regulation-transfer-r38-20261205';
const behaviorIds = ['sensor', 'rule_evidence'];
const scenarioIds = ['pause_case', 'impasse_case'];
const taskOrder = [...behaviorIds, ...scenarioIds];
const choices = entries => Object.entries(entries).map(([value, label]) => ({ value, label }));

const scenarios = {
  pause_case: {
    title: '配置情境一 · 读图时给自己留空间',
    context: '小林前两道读图题都独立答对并能说清依据。到了更复杂的新坐标图，他第一次提交把空心圈误读成了函数值；刚点完提交，任务旁直接弹出的提示面板把原图挤小了一半，他说：“我想先自己看清这张图上的点，不想一错就被挤占画面。”',
    currentSettings: { D1: 'standard', D2: 'boundary', D3: 'hint', D4: 'inline', D5: 'cue', D6: 'followup' },
    evidenceOptions: choices({ first_error: '新图第一次提交时，他误读了一个点。', chart_type: '前两题和新题都使用了坐标图。', independent_and_crowded: '前两题能独立读对并解释；这次首次误读后，弹出的面板把原图挤小了一半。' }),
    verificationOptions: choices({ independent_and_visible: '收起提示，看他能否自己读对一张新图并说明依据，同时观察图是否仍被挤小。', axis_titles: '比较两道题的坐标轴标题。', reminder_count: '只记下一题弹出提示的次数。' }),
    evidencePoints: { first_error: 1, chart_type: 0, independent_and_crowded: 2 },
    verificationPoints: { independent_and_visible: 2, axis_titles: 0, reminder_count: 1 },
    guide: '把前两题的独立表现和新图被挤小的过程连起来。可以把帮助移到右侧知点栏，并调整提醒灵敏度、间隔或授权。下一题收起提示，观察读图依据和图面空间。',
    plan: '改到右侧知点栏，并将提醒设为留步自查、深度留白、先询问或隔一段时间再提醒，得 2 分；只有画面或提醒一方面的相关调整，得 1 分；其余得 0 分。'
  },
  impasse_case: {
    title: '配置情境二 · 概念卡住时加深支架',
    context: '小周在“左右极限与连续”一节连续两次把目标点实心点高度当成双侧极限。因为当前设得比较克制，知点很久才提醒一次，且只给了一句简短线索就自动收住；小周看完还是没分清左右趋近值，随后的独立小题依然答错。他说：“光看一句方向提示我还是转不过弯，希望能一步步拆开或者先看个简单例子。”',
    currentSettings: { D1: 'cautious', D2: 'quiet', D3: 'hint', D4: 'sidebar', D5: 'ask', D6: 'stop' },
    evidenceOptions: choices({ repeated_after_hint: '他连续两次混淆了点值和双侧极限，简短线索用完后，独立小题仍出现同类错误。', lesson_topic: '这一节课的主题是左右极限与连续。', missed_check: '随后的独立小题答错了。' }),
    verificationOptions: choices({ plot_colors: '记录下一题的图上用了几种颜色。', likes_explanation: '只问他是否更喜欢现在的讲解。', independent_and_unstuck: '收起提示，看他能否在新题中独立区分两侧趋近，并观察他是否还卡在原来那一步。' }),
    evidencePoints: { repeated_after_hint: 2, lesson_topic: 0, missed_check: 1 },
    verificationPoints: { plot_colors: 0, likes_explanation: 1, independent_and_unstuck: 2 },
    guide: '联系重复的概念错误和简短线索之后仍答错的记录。可以换成小步骤或直观例子，并保留追问入口或提前提醒。下一题收起提示，观察能否独立区分两侧趋近以及原来的卡点是否缓解。',
    plan: '改为小步骤或直观例子，并改为按需追问、分步到底、及时提醒或留步自查，得 2 分；只做一方面的相关调整，得 1 分；其余得 0 分。'
  }
};

function publicTask(id, phase = 'attempt', options) {
  if (!Object.hasOwn(scenarios, id)) return { ...prior.publicTask(id, phase, options), instrumentVersion: version };
  const { title, context, currentSettings, evidenceOptions, verificationOptions } = structuredClone(scenarios[id]);
  return {
    ...prior.publicTask('pause_case', phase), id, title, context, currentSettings, evidenceOptions, verificationOptions, instrumentVersion: version,
    prompt: '下一题开始前，你会怎样安排帮助设置？',
    evidencePrompt: '哪条记录最能说明当前设置不贴合他的需要？',
    verificationPrompt: '改完设置进入下一题时，观察什么最能检验这次调整是否有效？'
  };
}

function publicInstrument() {
  const base = prior.publicInstrument();
  const scenarioTemplate = base.order.find(task => task.id === 'pause_case');
  return {
    ...base, version, structuredScenarios: true, scenarioMaxScore: 12,
    designBudgetSeconds: base.designBudgetSeconds + scenarioTemplate.budgetSeconds,
    order: [...base.order.filter(task => task.kind === 'behavior'), ...scenarioIds.map(id => ({ ...scenarioTemplate, id, title: scenarios[id].title }))],
    introduction: '先做两道新任务。每道题先判断，再自行核对，并根据补充记录选择下一步。接下来做两个帮助设置情境，选择证据、安排和核验方式，各用一句话补充理由与核验考虑。'
  };
}

function normalizeSubmission(id, input, options) {
  if (!Object.hasOwn(scenarios, id)) return prior.normalizeSubmission(id, input, options);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return prior.normalizeSubmission('pause_case', input, options);
  const { evidenceChoice, verificationChoice, ...rest } = input;
  const clean = prior.normalizeSubmission('pause_case', rest, options);
  const scenario = scenarios[id];
  for (const [field, value, options] of [['evidenceChoice', evidenceChoice, scenario.evidenceOptions], ['verificationChoice', verificationChoice, scenario.verificationOptions]]) {
    if (!Object.hasOwn(input, field)) continue;
    if (!options.some(option => option.value === value)) throw Object.assign(new Error('请选择当前情境提供的选项。'), { status: 400 });
    clean[field] = value;
  }
  if (options?.complete && ['evidenceChoice','verificationChoice','reason','verification'].some(field => !clean[field])) {
    throw Object.assign(new Error('请完成情境的证据、核验与两句说明。'), { status: 400 });
  }
  return clean;
}

function planScore(id, response) {
  if (response.choice !== 'change') return 0;
  const { D1, D2, D3, D4, D5, D6 } = response.configPlan || {};
  if (id === 'pause_case') return Number(D4 === 'sidebar') + Number(['selective', 'cautious'].includes(D1) || D5 === 'ask' || D2 === 'quiet');
  return Number(['guided', 'example'].includes(D3)) + Number(['followup', 'adaptive'].includes(D6) || ['standard', 'selective'].includes(D1));
}

function automaticEvidence(session) {
  const behavior = prior.automaticEvidence(session);
  const scenarioBreakdown = Object.fromEntries(scenarioIds.map(id => {
    const response = session.responses?.[id];
    const saved = response && session.events?.some(event => event.taskId === id && event.type === 'scenario_saved');
    const { evidencePoints, verificationPoints } = scenarios[id];
    return [id, saved ? [evidencePoints[response.evidenceChoice] ?? null, planScore(id, response), verificationPoints[response.verificationChoice] ?? null] : [null, null, null]];
  }));
  const scores = Object.values(scenarioBreakdown).flat();
  return { behavior, scenarioBreakdown, scenarioAutoScore: scores.every(Number.isFinite) ? scores.reduce((sum, value) => sum + value, 0) : null, scenarioAutoMaxScore: 12 };
}

function ratingCards() {
  const cards = prior.ratingCards();
  const template = cards.find(card => card.id === 'pause_case');
  return [...cards.filter(card => card.kind === 'behavior'), ...scenarioIds.map(id => ({
    ...template, id, title: scenarios[id].title, guide: scenarios[id].guide,
    scoringProcedure: '依据两句说明与所选设置，对证据识别、决定匹配、独立核验各评 0–2 分。',
    missingPolicy: '保留无作答记录的评分点为空。与目标无关的作答记 0 分。',
    scoringAnchors: [], dimensionEvidence: {},
    automaticScoringRules: [
      '证据选择与核验选择各 0–2 分。完整诊断或完整独立核验得 2 分，单条相关记录得 1 分，无关记录得 0 分。',
      scenarios[id].plan
    ]
  }))];
}

function summarizeRatings(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return prior.summarizeRatings(input);
  const { impasse_case: impasse, ...first } = input;
  const base = prior.summarizeRatings(first);
  const second = rubric.summarizeRatings({ pause_case: impasse }).scenarioScore;
  return {
    ...base, instrumentVersion: version, scenarioMaxScore: 12,
    byTask: { ...base.byTask, impasse_case: second },
    scenarioScore: base.scenarioScore === null || second === null ? null : base.scenarioScore + second,
    scoringPolicy: 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r38'
  };
}

function mathSummary(responses) {
  const summary = prior.mathSummary(responses);
  return { ...summary, instrumentVersion: version, items: summary.items.map(item => item.instrumentVersion ? { ...item, instrumentVersion: version } : item) };
}

module.exports = {
  ...prior, version, taskOrder, publicInstrument, publicTask, normalizeSubmission, ratingCards, summarizeRatings, mathSummary, automaticEvidence,
  gradeMath: (...args) => ({ ...prior.gradeMath(...args), instrumentVersion: version })
};
