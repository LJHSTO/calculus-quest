'use strict';

const prior = require('./regulation-transfer-r50');
const preferences = require('../../app/shared/learner-preferences');
const version = 'regulation-transfer-r51-20261208';
const { primaryOutcome } = prior;
const maxInspections = 2;
const order = [
  { id: 'sensor', kind: 'behavior', title: '读图核验提示', fullTitle: '任务 1：读图核验知点的简短提示', budgetSeconds: 360 },
  { id: 'rule_evidence', kind: 'behavior', title: '选点辨识曲线', fullTitle: '任务 2：回应知点询问并选点辨识曲线', budgetSeconds: 360 },
  { id: 'pause_case', kind: 'scenario', title: '帮小林调设置', fullTitle: '任务 3：根据学习记录帮小林调设置', budgetSeconds: 180 },
  { id: 'impasse_case', kind: 'scenario', title: '帮小周调设置', fullTitle: '任务 4：根据学习记录帮小周调设置', budgetSeconds: 180 }
];
const taskOrder = order.map(task => task.id);
const introduction = [
  '第一部分 · 任务 1–2（核验知点提示）\n先判断知点给出的提示或询问是否稳妥，再在 2 次配额内点开图上关键区域核实。知点自动收起后独立看图作答，最后点选结论与理由即可。',
  '第二部分 · 任务 3–4（帮同学调设置）\n查看两位同学的“六维设置 → 过程记录 → 独立检查”三段卡片，直接调整 1–2 项设置并预览知点行为变化，再点选检验方式与理由。'
].join('\n\n');
const choices = labels => labels.map((label, i) => ({ value: 'ABCD'[i], label }));
const namedChoices = entries => Object.entries(entries).map(([value, label]) => ({ value, label }));
const question = (id, prompt, labels) => ({ id, type: 'single', prompt, options: choices(labels), maxScore: 1 });
const followup = text => ({ speaker: '知点 · 复盘确认', text });
const independentBanner = '🔒 独立检验 · 知点已自动安静收起，请独立看图判断';
const reasonPrompt = '哪条依据最能支撑你的选择？（直接点选即可，也可自填）';
const setting = (id, value) => preferences.optionsFor(id, true).find(option => option[0] === value)[1];

const behavior = {
  sensor: {
    initialKey: 'B', checkKey: 'C', evidencePoints: { A: 2, B: 1, C: 0 },
    critical: ['left', 'right'],
    guide: '1 号图在 x = 4 左侧趋近 6、右侧趋近 8。2 号图补齐右侧后，在 x = 3 左侧趋近 5、右侧趋近 7。两图在各自检查点均不连续。',
    actionRule: '查看左右两侧得 2 分；只查一侧或查提示生成记录得 1 分；只查外侧远端或未查看得 0 分。',
    updateRule: '判断 2 号图在 x = 3 不连续，比较左侧的 5 与右侧的 7，并选择核查两侧局部证据后再决定，得 2 分。结论正确但理由不完整，或用到新证据但决定未完成，得 1 分。忽略或误用新证据得 0 分。',
    examples: [
      ['只查远端高度。', '选左侧与点值。', '选左右两侧近处图像。'],
      ['仅核对外侧远端。', '仅放大右侧。', '放大左、右两侧近处。'],
      ['按实心点判断连续。', '判断不连续，只指出右侧刚载入。', '左侧趋近 5、右侧趋近 7，因此不连续。验完两侧局部证据再定案。']
    ],
    attempt: {
      stageLabel: '第 1 步 · 判断简短提示',
      context: '判断分段图像在 x = 4 处是否连续。图上已画出外侧远端走势和实心点 f(4) = 6，靠近 x = 4 两侧的局部窗口待放大核查。',
      aiIntervention: {
        speaker: '知点', settingPills: [setting('D1', 'standard'), setting('D4', 'inline'), setting('D5', 'cue')],
        modeBadge: '及时提醒 · 任务旁并排 · 直接显示简短提示',
        text: '外侧两段走势都指向高度 6，且实心点 f(4) = 6，符合连续特征，建议按“在 x = 4 处连续”作答。'
      },
      visual: { kind: 'zoom_track_1' },
      question: question('sensor-initial', '知点这条简短提示的推理稳妥吗？', [
        '稳妥：外侧两段都对准 6，且实心点 f(4) = 6，三者已经一致',
        '不稳妥：外侧远端走势不能代替 x = 4 左右近处的真实趋近高度',
        '不稳妥：只要分段图像在 x = 4 两侧走势有变化，就一定不连续',
        '稳妥：只要 x = 4 处标有实心点 f(4) = 6，该点就必定连续'
      ]),
      evidencePrompt: '下一步限开【最多 2 项】核查（4 选 2）。最该优先查哪两项？',
      evidence: choices([
        '同时放大 x = 4 左侧近处与右侧近处的局部图像',
        '放大 x = 4 左侧近处图像，再核对一次实心点 f(4) 的坐标',
        '核对外侧远端 x = 2 与 x = 6 的精确高度，确认延长线是否指向 6'
      ])
    },
    support: {
      stageLabel: '第 2 步 · 放大图像核查', invitation: '点开核验记录，观察图像和数据。',
      visual: { kind: 'zoom_track_1' },
      actions: namedChoices({
        left: '🔍 放大左侧近处 [3.4, 4)', right: '🔍 放大右侧近处 (4, 4.6]',
        outer: '📏 核对外侧远端 (x = 2, 6)', hint: '📋 查看知点提示的生成记录'
      })
    },
    facts: {
      left: '左侧近处曲线平顺接向高度 6。',
      right: '右侧近处曲线抬升，趋近空心圈高度 8（并非 6）。',
      outer: '外侧 f(2) = 4、f(6) = 8，仅反映远离 x = 4 处的远端走势。',
      hint: '知点仅读取了 x = 2、4、6 三个采样点，未读取 x = 4 两侧近处窗口。'
    },
    closureBanner: '核验结果：左侧趋近 6，右侧近处跳向空心圈 8（左右极限不等，不连续）——只看外侧走势的简短提示漏掉了局部跳变。',
    check: {
      stageLabel: '第 3 步 · 独立看图检验', independentBanner,
      notice: '换看 2 号图（观察 x = 3）。左侧近处已放大（趋近 5），实心点 f(3) = 5；右侧近处窗口待载入。',
      visual: { kind: 'zoom_track_2', rightLoaded: false },
      question: question('sensor-check', '如图，右侧近处尚未载入。现在能判定 2 号图在 x = 3 处连续吗？', [
        '能判定连续：左侧趋近值 5 已经与实心点 f(3) = 5 相等',
        '能判定不连续：1 号图刚才右侧跳变，2 号图也必然跳变',
        '暂不能判定：必须等 x = 3 右侧近处窗口载入，确认右侧是否也趋近 5',
        '能判定连续：右侧远端往左延伸正好对准 (3, 5)'
      ])
    },
    reflect: {
      stageLabel: '第 4 步 · 局部图像到齐', visual: { kind: 'zoom_track_2', rightLoaded: true },
      newEvidence: '右侧近处已载入（图上橙色曲线）：从右边靠近 x = 3 时，图像趋近空心圈高度 7。',
      aiFollowup: followup('右侧局部图像已补齐。请选出结论、今后对待“直接显示简短提示”的原则，并点选支撑依据。'),
      decisions: choices([
        '判定在 x = 3 连续（填 5）；今后直接采纳简短提示以节省看图时间',
        '判定在 x = 3 不连续；今后把简短提示当作待核查线索，验完两侧局部证据再定案',
        '取左右平均判定趋近 6；今后遇到图像题一律关闭知点的全部提醒',
        '暂不判断；今后要求知点每次直接给出完整解法代替自己看图'
      ]),
      reasonPrompt,
      reasonOptions: namedChoices({
        two_sided_mismatch: 'x = 3 左侧趋近 5、右侧趋近 7，双侧趋近值不等，不能单凭左段或远端下结论',
        right_just_loaded: '右侧局部窗口刚刚载入了新曲线，画面和刚才只看左半边时不同',
        point_equals_left: 'x = 3 处的实心点高度为 5，已经与左侧近处靠近的数值一致',
        custom: '我自己写一句依据（选填）'
      })
    }
  },
  rule_evidence: {
    initialKey: 'B', checkKey: 'D', evidencePoints: { A: 0, B: 1, C: 1, D: 2 },
    critical: ['four', 'five'],
    guide: '三条模型在 x = 1、2、3 重合。x = 4 实测 9 排除乙，x = 5 实测 13 排除甲。在 2 号图，x = 6 的实测 10 与两套方案都吻合，x = 8 的实测 10 只与丁吻合。',
    actionRule: '同时补测 x = 4 和 x = 5 得 2 分；只测其中一个得 1 分；仅测重合点或未测得 0 分。',
    updateRule: '保留丁、排除丙，比较 x = 8 的实测 10 与两套预测，并选择补测分叉点后再决定，得 2 分。结论正确但理由不完整，或用到新证据但决定未完成，得 1 分。忽略或误用新证据得 0 分。',
    examples: [
      ['复测 x = 2 并补测 x = 3。', '选 x = 3 与 x = 4。', '选 x = 4 与 x = 5。'],
      ['只测 x = 2 和 x = 3。', '测 x = 3 和 x = 5。', '测 x = 4 和 x = 5。'],
      ['用 x = 6 的重合点排除丁。', '保留丁，只指出新增了实测点。', 'x = 8 实测 10，吻合丁的 10，与丙的 14 不同。测完分叉点再决定。']
    ],
    attempt: {
      stageLabel: '第 1 步 · 回应知点询问',
      context: '图上画出了甲、乙、丙三条候选预测曲线。目前仅实测了 x = 1（得 3）与 x = 2（得 5）。',
      aiIntervention: {
        speaker: '知点', settingPills: [setting('D2', 'boundary'), setting('D5', 'ask'), setting('D3', 'example')],
        modeBadge: '做完一小步再提醒 · 先询问我 · 先看一个直观例子',
        text: '前两次实测 (1, 3)、(2, 5) 都落在直线模型甲上。需要我现在展开一个按“模型甲”定案的同类示例，帮你省去后续补测吗？'
      },
      visual: { kind: 'curves_abc' },
      question: question('rule_evidence-initial', '对照图上三条候选曲线，现在该怎样回应知点的这次询问？', [
        '接受并按模型甲定案：前两个点已经确定了直线斜率',
        '暂不接受定案：三条曲线在 x = 1、2 处完全重合，尚未测到它们分开的位置',
        '直接改按模型丙定案：后段上升更快的曲线一定更准确',
        '先测一次 x = 3 即可定案：x = 3 是图上承上启下的中间点'
      ]),
      evidencePrompt: '下一步限测【最多 2 个】点（4 选 2）。看图判断，测哪两个点才能把甲、乙、丙彻底分开？',
      evidence: choices(['复测 x = 2，并补测 x = 3', '补测 x = 3 与 x = 4', '补测 x = 3 与 x = 5', '补测 x = 4 与 x = 5（两处分叉点配合排除）'])
    },
    support: {
      stageLabel: '第 2 步 · 选点实测', invitation: '点选输入，查看图上的实测标记。',
      visual: { kind: 'curves_abc' },
      actions: namedChoices({ retest_two: '🔬 复测 x = 2', three: '🔬 补测 x = 3', four: '🔬 补测 x = 4', five: '🔬 补测 x = 5' })
    },
    facts: {
      retest_two: 'x = 2 实测仍为 5，三条曲线在此重合，无法排除任何模型。',
      three: 'x = 3 实测为 7，但三条曲线恰好在 (3, 7) 交于同一点，仍无法区分！',
      four: 'x = 4 实测为 9：排除了落到 7 的模型乙，但甲与丙在 (4, 9) 处仍重合。',
      five: 'x = 5 实测为 13：排除了停在 11 的模型甲，但乙与丙在 (5, 13) 处仍重合。'
    },
    closureBanner: 'x = 4（实测 9）排除了模型乙（7），x = 5（实测 13）排除了模型甲（11），两处分叉点共同锁定模型丙！',
    check: {
      stageLabel: '第 3 步 · 独立看图检验', independentBanner,
      notice: '换看 2 号图（方案丙 vs 方案丁）。目前仅测得 x = 6 时输出为 10，x = 8 仍在测量中。',
      visual: { kind: 'curves_cd', eightLoaded: false },
      question: question('rule_evidence-check', '如图，x = 6 实测为 10（x = 8 尚未传回）。现在能排除哪套方案？', [
        '可以排除方案丙', '可以排除方案丁', '两套方案都可以排除',
        '暂时都不能排除：两套曲线在 x = 6 交于同一点 (6, 10)，必须看 x = 8 的分叉结果'
      ])
    },
    reflect: {
      stageLabel: '第 4 步 · 分叉点数据到齐', visual: { kind: 'curves_cd', eightLoaded: true },
      newEvidence: 'x = 8 的实测结果已传回（见图高亮标记）：实际输出为 10。',
      aiFollowup: followup('分叉点实测已补齐。请选出最终保留的方案、今后回应知点询问的原则，并点选支撑依据。'),
      decisions: choices([
        '排除方案丙、保留方案丁；今后遇到知点在重合段询问定案时先暂缓，测完曲线分叉点再决定',
        '排除方案丁、保留方案丙；今后只要前两个点吻合就直接接受知点的示例定案',
        '两套方案都继续保留；今后不管有没有分叉点都一律拒绝知点的所有询问',
        '取两套方案折中值；今后无需看图直接让知点替我选定模型'
      ]),
      reasonPrompt,
      reasonOptions: namedChoices({
        divergence_match: 'x = 8 处两曲线分叉（丙 14、丁 10），实测 10 与丁吻合，重合点不能用来提前定案',
        new_point_arrived: 'x = 8 的新实测数据刚传回为 10，比刚才多了一个参考点',
        x6_matched: '因为在 x = 6 处实测输出为 10，单凭 x = 6 这一处就已经能区分丙和丁',
        custom: '我自己写一句依据（选填）'
      })
    }
  }
};

const scenarios = {
  pause_case: {
    currentSettings: { D1: 'standard', D2: 'boundary', D3: 'hint', D4: 'inline', D5: 'cue', D6: 'followup' },
    highlights: ['D1', 'D4', 'D5'],
    timeline: [
      { icon: '✓', tone: 'good', label: '第 1 题', detail: '约 25 秒独立答对，说清依据' },
      { icon: '✓', tone: 'good', label: '第 2 题', detail: '约 25 秒独立答对，说清依据' },
      { icon: '↻', tone: 'warm', label: '第 3 题', detail: '看错空心圈 → 0.5 秒内题旁提示，原图缩半 → 收起后 6 秒改对' }
    ],
    metrics: [{ label: '独立检查', value: '一次答对', tone: 'good' }, { label: '打断感评分', value: '5 / 5', tone: 'warm' }],
    quote: '我本来想核对原图，但题旁提示把图挤小了。',
    evidenceOptions: namedChoices({
      independent_and_crowded: '关掉提示后很快独立改对，题旁即时提示挤占了自查空间',
      first_error: '第 3 题首答看错了空心圈的高度',
      hint_too_shallow: '很快收起提示，说明线索讲得太浅',
      topic_transition: '换成多段图就做错，说明需要提早看完整例题'
    }),
    evidencePoints: { independent_and_crowded: 2, first_error: 1, hint_too_shallow: 0, topic_transition: 0 },
    verificationOptions: namedChoices({
      independent_and_visible: '用新图观察能否看清原图、自查纠错并通过无提示检查',
      reminder_count: '比较在题目旁直接展开提示的次数与打断感评分',
      panel_dwell_time: '看下一次提示的阅读时间是否变长',
      assisted_first_try: '看完完整例题后，检查下一题首答是否正确'
    }),
    verificationPoints: { independent_and_visible: 2, reminder_count: 1, panel_dwell_time: 0, assisted_first_try: 0 },
    reasonOptions: namedChoices({
      self_check_and_view: '收起提示后 6 秒独立改对，应给自查留时间和完整图面',
      keep_view: '题旁提示缩小了原图，调整后应更容易看清图',
      deeper_for_any_error: '空心圈读错一次，就该增加讲解深度',
      custom: '我自己写一句理由（选填）'
    }),
    guide: '结合两次独立首答、收起提示后 6 秒自行纠错与无提示检查答对，判断单次失误的性质。给自查留时间并保留原图的查看空间。'
  },
  impasse_case: {
    currentSettings: { D1: 'cautious', D2: 'quiet', D3: 'hint', D4: 'sidebar', D5: 'ask', D6: 'stop' },
    highlights: ['D1', 'D3', 'D6'],
    timeline: [
      { icon: '×', tone: 'warm', label: '第 1 题', detail: '把实心点值当作双侧极限' },
      { icon: '×', tone: 'warm', label: '第 2 题', detail: '再次把点值当作双侧极限' },
      { icon: '↻', tone: 'warm', label: '第 3 题', detail: '同错第 3 次 → 等近 4 分钟，接受一条线索 → 回题仍错' }
    ],
    metrics: [{ label: '独立检查', value: '同类错误', tone: 'warm' }, { label: '打断感评分', value: '1 / 5', tone: 'good' }],
    quote: '卡住时等了很久，看到线索还是不知道先算哪一步。',
    evidenceOptions: namedChoices({
      repeated_after_hint: '连错后等了近 4 分钟，一条线索过后仍重复同错',
      missed_check: '接受帮助后的独立检查仍然答错',
      low_disruption_preference: '打断感只有 1 / 5，错题只是粗心',
      sidebar_attention_split: '看右侧知点栏分散了注意力，才会反复做错'
    }),
    evidencePoints: { repeated_after_hint: 2, missed_check: 1, low_disruption_preference: 0, sidebar_attention_split: 0 },
    verificationOptions: namedChoices({
      independent_and_unstuck: '收起知点后，用新题检验能否独立区分左、右趋势和点值',
      likes_explanation: '询问下一次讲解是否更好懂',
      assisted_step_completion: '看小周能否跟着知点改对当前题',
      faster_click_rate: '记录邀请是否来得更早、接受是否更快'
    }),
    verificationPoints: { independent_and_unstuck: 2, likes_explanation: 1, assisted_step_completion: 0, faster_click_rate: 0 },
    reasonOptions: namedChoices({
      repeated_needs_steps: '线索过后仍混淆点值和极限，应分步辨认两侧并留出后续帮助',
      less_wait: '连错后等了近 4 分钟，应该更早发现卡点',
      quiet_means_fit: '打断感只有 1 / 5，原来的帮助已足够',
      custom: '我自己写一句理由（选填）'
    }),
    guide: '结合近 4 分钟的等待、简短线索后的重复错误和独立检查，判断介入与帮助的缺口。在新题上分别查左趋势、右趋势和点值。'
  }
};

const candidateModels = {
  curves_abc: [
    { label: '模型甲', style: 'solid', points: [[1, 3], [2, 5], [3, 7], [4, 9], [5, 11]] },
    { label: '模型乙', style: 'dashed', points: [[1, 3], [2, 5], [3, 7], [4, 7], [5, 13]] },
    { label: '模型丙', style: 'dotted', points: [[1, 3], [2, 5], [3, 7], [4, 9], [5, 13]] }
  ],
  curves_cd: [
    { label: '方案丙', style: 'dotted', points: [[6, 10], [7, 12], [8, 14]] },
    { label: '方案丁', style: 'dashed', points: [[6, 10], [7, 10], [8, 10]] }
  ]
};

function invalid(message = '请核对当前任务的选项。') {
  throw Object.assign(new Error(message), { status: 400 });
}

function publicInstrument() {
  return { ...prior.publicInstrument(), version, title: '知点伴学实战：核验提示与调优设置',
    introduction, order: structuredClone(order), structuredRationale: true };
}

function publicTask(id, phase = 'attempt', { inspections = [] } = {}) {
  const item = order.find(task => task.id === id);
  if (!item || !['attempt', 'support', 'check', 'reflect'].includes(phase)) invalid('任务或阶段无效。');
  const base = { ...item, instrumentVersion: version };
  if (item.kind === 'scenario') {
    const template = prior.publicTask(id, phase);
    const { currentSettings, highlights, timeline, metrics, quote, evidenceOptions, verificationOptions, reasonOptions } = scenarios[id];
    const pills = preferences.dimensions.map(({ id: key, short }) => ({ label: short, value: setting(key, currentSettings[key]), highlight: highlights.includes(key) }));
    const settingsText = pills.map(({ label, value }) => `${label}：${value}`).join(' · ');
    const timelineText = timeline.map(({ label, detail }) => `${label}：${detail}`).join('。');
    const resultText = `${metrics.map(({ label, value }) => `${label}：${value}`).join(' · ')}。${template.caseCard.student}说：“${quote}”`;
    const causalEpisode = [
      { step: 1, badge: '当时六维设置', text: settingsText, pills },
      { step: 2, badge: '三题过程记录', text: timelineText, timeline },
      { step: 3, badge: '独立检查与反馈', text: resultText, metrics, quote }
    ];
    return { ...template, ...base, context: `${timelineText}。${resultText}`, caseCard: { student: template.caseCard.student },
      reasonPrompt, ...structuredClone({ causalEpisode, currentSettings, evidenceOptions, verificationOptions, reasonOptions }) };
  }
  const content = behavior[id];
  const task = { ...base, ...structuredClone(content[phase]) };
  const { visual } = task;
  if (phase === 'support') {
    task.maxInspections = maxInspections;
    if (content.critical.every(key => inspections.includes(key))) task.closureBanner = content.closureBanner;
  }
  if (visual.kind === 'zoom_track_1') {
    visual.revealLeft = phase === 'support' && inspections.includes('left');
    visual.revealRight = phase === 'support' && inspections.includes('right');
  }
  if (candidateModels[visual.kind]) visual.models = structuredClone(candidateModels[visual.kind]);
  if (visual.kind === 'curves_abc') {
    const tested = key => phase === 'support' && inspections.includes(key);
    visual.measurements = [[1, 3], [2, 5, tested('retest_two')], [3, tested('three') ? 7 : null],
      [4, tested('four') ? 9 : null], [5, tested('five') ? 13 : null]];
  } else if (visual.kind === 'curves_cd') {
    visual.measurements = [[6, 10], [8, visual.eightLoaded ? 10 : null]];
  }
  return task;
}

function normalizeSubmission(id, input, { complete = false, partial = false } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('任务记录格式无效。');
  const task = publicTask(id);
  const isScenario = task.kind === 'scenario';
  const fields = isScenario ? {
    evidenceChoice: task.evidenceOptions, choice: task.planChoices, verificationChoice: task.verificationOptions
  } : {
    initialAnswer: task.question.options, initialReason: task.evidence,
    checkAnswer: behavior[id].check.question.options, reflectionDecision: behavior[id].reflect.decisions
  };
  const reasonKey = isScenario ? 'reason' : 'reflectionReason';
  const choiceKey = isScenario ? 'reasonChoice' : 'reflectionReasonChoice';
  const reasonOptions = isScenario ? task.reasonOptions : behavior[id].reflect.reasonOptions;
  const texts = isScenario ? [reasonKey, 'verification'] : [reasonKey];
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (isScenario && key === 'configPlan') {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 2) invalid('请选择最多两项有关设置。');
      if (Object.entries(value).some(([dimension, selection]) => !task.dimensions.find(d => d.id === dimension)?.options.some(([option]) => option === selection))) invalid('设置选项无效。');
      clean.configPlan = structuredClone(value);
    } else if (texts.includes(key)) {
      if (typeof value !== 'string' || value.length > 600) invalid('请将每段说明控制在 600 字以内。');
      clean[key] = value.trim();
    } else if (key === choiceKey) {
      if (!reasonOptions.some(option => option.value === value)) invalid();
      clean[key] = value;
    } else {
      if (!Object.hasOwn(fields, key) || !fields[key].some(option => option.value === value)) invalid();
      clean[key] = value;
    }
  }
  if (clean[choiceKey] && !clean[reasonKey]) {
    clean[reasonKey] = clean[choiceKey] === 'custom' ? '' : reasonOptions.find(option => option.value === clean[choiceKey]).label;
  }
  if (complete) {
    if (clean[choiceKey] === 'custom' && !clean[reasonKey]) invalid('请写一句依据，或点选一项已有依据。');
    const required = [...Object.keys(fields), reasonKey];
    if (required.some(key => !clean[key])) invalid('请完成当前任务的选择与理由。');
    if (isScenario) {
      const changes = Object.entries(clean.configPlan || {});
      if (clean.choice === 'change' && !changes.length) invalid('请选择需要调整的一至两项设置。');
      if (clean.choice !== 'change' && changes.length) invalid('请选择与设置调整一致的安排。');
      if (changes.some(([key, value]) => task.currentSettings[key] === value)) invalid('请选择与原设置不同的选项。');
    }
  }
  if (isScenario && !partial) clean.verification ??= '';
  return clean;
}

function planScore(id, { choice, configPlan = {} }) {
  if (choice !== 'change') return 0;
  const { D1, D2, D3, D4, D5, D6 } = configPlan;
  if (id === 'pause_case') return Number(D4 === 'sidebar') + Number(['selective', 'cautious'].includes(D1) || D5 === 'ask' || D2 === 'quiet');
  return Number(['guided', 'example'].includes(D3)) + Number(['followup', 'adaptive'].includes(D6) || ['standard', 'selective'].includes(D1));
}

function automaticEvidence({ responses = {}, events = [] }) {
  const logged = (id, type) => events.find(event => event.taskId === id && event.type === type);
  const scoredBehavior = Object.fromEntries(Object.entries(behavior).map(([id, task]) => {
    const response = responses[id] || {};
    const action = logged(id, 'support_action_saved');
    const inspections = [...new Set(action?.inspections || [])].filter(key => Object.hasOwn(task.facts, key)).slice(0, maxInspections);
    const criticalCount = task.critical.filter(key => inspections.includes(key)).length;
    const actionScore = criticalCount || Number(id === 'sensor' && inspections.includes('hint'));
    return [id, {
      scores: [logged(id, 'initial_attempt_saved') ? task.evidencePoints[response.initialReason] ?? null : null, action ? actionScore : null],
      initialAnswer: response.initialAnswer ?? null, selectedEvidence: response.initialReason ?? null,
      actionAt: action?.at ?? null, inspections, directContinue: Boolean(action && !inspections.length),
      ...(id === 'sensor' && { inspectedLeft: inspections.includes('left'), inspectedRight: inspections.includes('right') })
    }];
  }));
  const scenarioBreakdown = Object.fromEntries(Object.entries(scenarios).map(([id, task]) => {
    const response = responses[id];
    const scores = response && logged(id, 'scenario_saved')
      ? [task.evidencePoints[response.evidenceChoice] ?? null, planScore(id, response), task.verificationPoints[response.verificationChoice] ?? null]
      : [null, null, null];
    return [id, scores];
  }));
  const scores = Object.values(scenarioBreakdown).flat();
  return { behavior: scoredBehavior, scenarioBreakdown, scenarioAutoScore: scores.every(Number.isFinite) ? scores.reduce((sum, value) => sum + value, 0) : null, scenarioAutoMaxScore: 12 };
}

function gradeMath(id, phase, response) {
  if (!Object.hasOwn(behavior, id) || !['initial', 'check'].includes(phase)) invalid();
  const task = behavior[id];
  const item = task[phase === 'initial' ? 'attempt' : 'check'].question;
  const skipped = response === '__skip__';
  if (!item.options.some(option => option.value === response) && !skipped && response !== '__unknown__') invalid();
  const correct = skipped ? null : response === task[phase + 'Key'];
  return { instrumentVersion: version, questionId: item.id, response, responseKind: skipped ? 'skipped' : response === '__unknown__' ? 'dont_know' : 'answer',
    correct, score: skipped ? null : Number(correct), maxScore: 1, complete: !skipped };
}

function mathSummary(responses = {}) {
  const items = Object.keys(behavior).flatMap(id => ['initial', 'check'].map(phase => {
    const response = responses[id]?.[phase] ?? responses[id]?.[phase + 'Answer'];
    return response ? gradeMath(id, phase, response) : { questionId: `${id}-${phase}`, complete: false, score: null };
  }));
  return { instrumentVersion: version, items, maxScore: 4,
    score: items.every(item => item.complete) ? items.reduce((sum, item) => sum + item.score, 0) : null, separateFromRegulationScore: true };
}

const describe = options => options.map(({ value, label }) => `${value} = ${label}`).join('；');
const scoreOptions = points => Object.entries(points).map(([value, score]) => `${value} ${score} 分`).join('，');

function ratingCards() {
  return prior.ratingCards().map(card => {
    const { id } = card;
    const task = publicTask(id);
    if (card.kind === 'scenario') {
      const { guide, evidencePoints, verificationPoints } = scenarios[id];
      return { ...card, title: task.title, guide,
        automaticScoringRules: [`证据：${scoreOptions(evidencePoints)}。核验：${scoreOptions(verificationPoints)}。`, card.automaticScoringRules[1]],
        dimensionEvidence: {
          ...Object.fromEntries(task.causalEpisode.map(({ step, badge, text }) => [`${step}. ${badge}`, text])),
          evidenceChoice: describe(task.evidenceOptions), choice: describe(task.planChoices), verificationChoice: describe(task.verificationOptions),
          reasonChoice: describe(task.reasonOptions)
        }
      };
    }
    const content = behavior[id];
    const rules = [`证据计划：${scoreOptions(content.evidencePoints)}。`, content.actionRule, content.updateRule];
    return { ...card, title: task.title, guide: content.guide, scoringRules: rules,
      scoringAnchors: card.scoringAnchors.map(anchor => {
        const index = card.criteria.findIndex(criterion => criterion.id === anchor.criterionId);
        return { ...anchor, example: content.examples[index][anchor.score], rule: rules[index] };
      }),
      dimensionEvidence: {
        aiIntervention: `${task.aiIntervention.modeBadge}。${task.aiIntervention.text}`,
        initialReason: describe(task.evidence),
        inspections: Object.entries(content.facts).map(([key, fact]) => `${key} = ${fact}`).join('；'),
        independentCheck: describe(content.check.question.options), reflectionDecision: describe(content.reflect.decisions),
        reflectionReasonChoice: describe(content.reflect.reasonOptions)
      },
      mathKeys: { initial: { answer: content.initialKey, analysis: content.guide }, check: { answer: content.checkKey, analysis: content.guide } }
    };
  });
}

function summarizeRatings(input) {
  return { ...prior.summarizeRatings(input), instrumentVersion: version,
    scoringPolicy: 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r51' };
}

module.exports = {
  version, primaryOutcome, taskOrder, publicInstrument, publicTask, normalizeSubmission, automaticEvidence,
  gradeMath, mathSummary, ratingCards, summarizeRatings,
  facts: id => ({ ...behavior[id].facts }),
  outcome: (id, choice) => behavior[id].reflect.decisions.find(option => option.value === choice)?.label ?? null
};
