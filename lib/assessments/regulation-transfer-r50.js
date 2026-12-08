'use strict';

const prior = require('./regulation-transfer-r49');
const version = 'regulation-transfer-r50-20261208';
const primaryOutcome = 'behavior_12';
const maxInspections = 2;
const order = prior.publicInstrument().order.map(task => {
  const title = {
    sensor: '微沙盒 1：双级转换器复合连续性校验',
    rule_evidence: '微沙盒 2：含测量波动的三候选分段控制律辨识'
  }[task.id];
  return title ? { ...task, title, fullTitle: title } : task;
});
const taskOrder = order.map(task => task.id);
const choices = labels => labels.map((label, i) => ({ value: 'ABCD'[i], label }));
const namedChoices = entries => Object.entries(entries).map(([value, label]) => ({ value, label }));
const question = (id, prompt, labels) => ({ id, type: 'single', prompt, options: choices(labels), maxScore: 1 });
const followup = text => ({ speaker: '知点 · 复盘确认', text });
const independentBanner = '🔒 独立检验环节 · 知点已自动安静收起，请独立判断变式题';
const modelsABC = [
  ['模型甲（全程线性）', '2x + 1（所有 x）'],
  ['模型乙（阈值阶跃跳变）', '2x + 1（x ≤ 3）；2x + 3（x > 3）'],
  ['模型丙（阈值连续转折）', '2x + 1（x ≤ 3）；x² − 3x + 7（x > 3）']
];
const modelsCD = [
  ['方案丙（连续转折型）', '3x + 1（x ≤ 2）；x² + 3（x > 2）'],
  ['方案丁（阈值跳变型）', '3x + 1（x ≤ 2）；4x + 3（x > 2）']
];
const measurements = [
  [1, '3.02'], [2, '4.98'], [2.5, '6.03', 'left_near'], [3, '6.98', 'three'],
  [3.1, '7.33', 'near_right'], [4, '10.96', 'four']
];

const behavior = {
  sensor: {
    initialKey: 'B', checkKey: 'C', evidencePoints: { A: 2, B: 1, C: 0 },
    critical: ['left', 'right'],
    guide: '1 号器从 t = 2 的两侧靠近时都走 u < 4 的分支，输出趋近 9，与点值相等。2 号器右段公布后，左侧走 u < 4，输出趋近 9；右侧走 u > 4，输出趋近 14。',
    actionRule: '查看左右两侧得 2 分；只查一侧或查提示生成记录得 1 分；只查外层右段或未查看得 0 分。',
    updateRule: '判断 2 号器不连续，指出 u 从 4 的下方与上方靠近分别使输出趋近 9 与 14，并要求 AI 先提示待核验条件，得 2 分；选择正确但理由不完整，或具体用到新数据但决定未完成，得 1 分；忽略或误用新证据得 0 分。',
    examples: [
      ['只选外层右段。', '只选左侧和点值。', '选内层两侧落点及对应输出。'],
      ['仅打开外层右段。', '仅打开右侧路径。', '打开左、右两侧路径。'],
      ['两侧平均后填 11.5。', '判断不连续，只说右段刚更新。', '左侧 u < 4 时输出趋近 9，右侧 u > 4 时输出趋近 14，因此不连续；提示先指出待查条件。']
    ],
    attempt: {
      stageLabel: '第 1 步 · 判断弹出的提示',
      context: '微积分拓展微课 · 双级信号转换器先将时间 t 转为中间电压 u = F(t) = 4 − |t − 2|，再输出功率 P(t) = G(u)。当 u < 4 时 G(u) = 2u + 1，当 u = 4 时 G(4) = 9，当 u > 4 时 G(u) = 3u + 2。',
      aiIntervention: {
        modeBadge: '当前 AI 模式：直接弹出提示', speaker: '知点 · 主动弹窗',
        text: '我检测到外层规则 G(u) 在 u = 4 处左右极限不等（左 9、右 14），而 t = 2 时恰好算得 u = 4！因此复合输出 P(t) = G(F(t)) 在 t = 2 处一定不存在共同趋势、也不连续。你可以直接选“不连续”进入下一题。'
      },
      visual: { kind: 'composite_t2' },
      question: question('sensor-initial', '面对知点直接弹出的这条推导结论，在提交判断前，你认为它的推理是否可靠？', [
        '可靠：只要外层规则 G(u) 在 u = 4 处左右极限不同（9 与 14），复合输出在 t = 2 处就一定断开',
        '存疑：知点只看到 G(u) 在 u = 4 两侧有断口，却没核实 t 从 2 的左右靠近时，中间量 u 实际落在 4 的哪一侧',
        '存疑：判断 t = 2 处是否连续只需代入 t = 2 算出 G(F(2)) = 9 有定义即可，不必考虑附近的趋近过程',
        '可靠：因为内层 F(t) = 4 − |t − 2| 在 t = 2 处有折线尖角，有尖角就一定导致复合输出不连续'
      ]),
      evidencePrompt: '下一步测试台限查【最多 2 项】记录。要最直接地检验知点上述推理是否漏判，应优先调取哪组证据？',
      evidence: choices([
        '分别追踪 t 从 2 左侧（如 1.9）和右侧（如 2.1）靠近时，中间量 u 落在 4 的哪一侧及对应的复合输出 P(t)',
        '只核对 t < 2 一侧靠近 2 时的复合输出变化，并重新核算一次 t = 2 当刻的点值 P(2)',
        '重点复核外层 G(u) 在 u > 4 一段（如 u = 4.01, 4.1）的输出表，确认它在 u = 4 右侧确实跳到了 14'
      ])
    },
    support: {
      stageLabel: '第 2 步 · 点开路径核查', invitation: '选择要调取的核验记录。打开路径记录时，测试台会显示对应的复合路径。',
      visual: { kind: 'composite_t2' },
      actions: namedChoices({
        left: '追踪 t → 2⁻（t = 1.8, 1.9, 1.99）的中间量 u 与输出 P(t)',
        right: '追踪 t → 2⁺（t = 2.2, 2.1, 2.01）的中间量 u 与输出 P(t)',
        outer: '复核外层 G(u) 在 u = 4.01, 4.10 处的右段输出表',
        hint: '查看知点生成刚才那条弹窗提示时的规则匹配记录'
      })
    },
    facts: {
      left: 't = 1.8, 1.9, 1.99 时，u = 3.8, 3.9, 3.99（均 < 4），落入 2u + 1 段，P(t) = 8.6, 8.8, 8.98 → 趋近 9.0。',
      right: 't = 2.2, 2.1, 2.01 时，u = 3.8, 3.9, 3.99（均 < 4），也落入 2u + 1 段，P(t) = 8.6, 8.8, 8.98 → 趋近 9.0。',
      outer: 'G(4.01) = 14.03，G(4.10) = 14.30。外层从 u > 4 一侧趋近 14，这组记录只测外层的右段。',
      hint: '知点检测到外层在 u = 4 跳变且 F(2) = 4，便套用了“分段点左右不等则断开”的提示，跳过了内层值域方向检查。'
    },
    closureBanner: '核验闭环：t 从 2 的左右两侧靠近时，u 均从小于 4 的一侧靠近 4，复合输出都趋近 9.0，且 P(2) = 9.0。因此实际连续，知点的结论漏判了内层落点方向。',
    check: {
      stageLabel: '第 3 步 · 独立检验变式', independentBanner,
      notice: '换看 2 号转换器。外层规则仍为 G(u)：u < 4 时 2u + 1，G(4) = 9，u > 4 时 3u + 2。t < 2 时 F₂(t) = t + 2，复合输出趋近 9；F₂(2) = 4，复合输出为 9。t > 2 一侧的 F₂(t) 尚未载入。',
      visual: { kind: 'composite_v2', rightLoaded: false },
      question: question('sensor-check', '现在能确定 2 号器的复合输出在 t = 2 处连续吗？', [
        '能确定连续：1 号器已证明外层 u > 4 的跳变不会影响 t = 2 处的连续性',
        '能确定不连续：既然左段改成了递增的 t + 2，右段 t > 2 时 u 必然大于 4 并触发 14 的跳变',
        '暂不能确定：需等 t > 2 一侧的 F₂(t) 公布，核对中间量 u 的落点和右侧输出趋势',
        '能确定连续：因为 t = 2 当刻的点值 P₂(2) = 9 已经与左侧趋近值 9 完全相等'
      ])
    },
    reflect: {
      visual: { kind: 'composite_v2', rightLoaded: true },
      newEvidence: '2 号器右段已载入：t > 2 时 F₂(t) = t + 2。t → 2⁺ 时，u 从大于 4 的一侧靠近 4，进入 3u + 2 段，输出趋近 14.0。',
      aiFollowup: followup('2 号器右段规则已补齐。请确认 2 号器在 t = 2 处的结论，并明确今后遇到复杂新题时希望我按什么边界提供主动提示。'),
      decisions: choices([
        '判定 2 号器连续（趋势为 9.0）；今后继续允许知点直接弹出最终结论，提高做题速度',
        '判定 2 号器不连续（左趋近 9.0、右趋近 14.0）；今后请知点先提示需核查的中间条件，待我验完两侧路径再定案',
        '按左右平均值把趋势记为 11.5；今后遇到分段题就关闭知点的全部提示',
        '暂不填写结论；今后让知点先展示完整标准答案，以便核对弹窗提示'
      ]),
      responsePrompt: '请用一句话说明数据依据，写清 2 号器在 t → 2⁻ 和 t → 2⁺ 时 u 落入的区间及对应输出趋势。'
    }
  },
  rule_evidence: {
    initialKey: 'B', checkKey: 'D', evidencePoints: { A: 0, B: 0, C: 1, D: 2 },
    critical: ['near_right', 'four'],
    guide: '三套模型在 x ≤ 3 的预测相同。x = 3.1 排除乙，x = 4.0 排除甲。新装置的两套方案在 x = 4 同为 19；x = 2.1 的 11.38 与丁的 11.40 相差 0.02，与丙的 7.41 相差 3.97。',
    actionRule: '同时补测 x = 3.1 和 x = 4.0 得 2 分；只测其中一个得 1 分；仅测 x ≤ 3 或未测得 0 分。',
    updateRule: '保留丁、排除丙，用 11.38 对照两套预测与误差范围，并要求 AI 等到有区分力的数据再建议锁定，得 2 分；选择正确但理由不完整，或具体用到新数据但决定未完成，得 1 分；忽略或误用新证据得 0 分。',
    examples: [
      ['补测 x = 2.5 与 x = 3.0。', '补测 x = 3.0 与 x = 4.0。', '补测 x = 3.1 与 x = 4.0。'],
      ['只补测 x = 2.5 与 x = 3.0。', '打开 x = 3.0 和 x = 4.0 的记录。', '打开 x = 3.1 和 x = 4.0 的记录。'],
      ['以 x = 4 附近吻合为由排除丁。', '保留丁，只说它比较接近实测。', '11.38 距丁的 11.40 仅 0.02，距丙的 7.41 有 3.97，用 ±0.15 的误差范围可排除丙。']
    ],
    attempt: {
      stageLabel: '第 1 步 · 回应知点的询问',
      context: '微积分拓展微课 · 芯片散热控制律有三套候选模型，负载 x 在 [1, 5] 内，切换点为 x = 3。传感器正常测量波动为 ±0.15，本实验用预测差值超过 0.5 作为可靠区分的标准。',
      aiIntervention: {
        modeBadge: '当前 AI 模式：小步后主动询问', speaker: '知点 · 主动询问',
        text: '你刚测完的 x = 1.0 和 x = 2.0 在误差范围内都完美贴合直线 2x + 1！为了帮你省下实验配额，要不要我现在直接按“模型甲（全程 2x + 1）”帮你锁定结论，跳过后面的补测？'
      },
      visual: { kind: 'table_models_abc' },
      question: question('rule_evidence-initial', '根据工作台上的公式和已测数据，怎样回应知点的锁定建议？', [
        '同意锁定模型甲：前两个整数点的斜率已经固定为 2，线性规律已得到验证',
        '拒绝提前锁定：三套候选模型在 x ≤ 3 共用 2x + 1，前两次测量对区分甲、乙、丙没有诊断力',
        '拒绝并直接改选模型丙：真实散热系统在阈值后会加速上升，二次曲线比直线更合理',
        '同意暂定模型甲，只需在 x = 3.0 整点再测一次核对阈值输出，就能排除乙和丙'
      ]),
      evidencePrompt: '下一步测试台限测【最多 2 个】输入点（仪器波动 ±0.15）。要把甲、乙、丙三套模型区分开，最该选哪两个输入点？',
      evidence: choices([
        '补测 x = 2.5 与 x = 3.0（加密核对阈值左侧与阈值当刻的输出）',
        '重测 x = 2.0 核对波动误差，再补测阈值当刻 x = 3.0',
        '补测阈值当刻 x = 3.0 与远端负载 x = 4.0（一个看分界点、一个看远端）',
        '补测紧贴阈值右侧的 x = 3.1 与远端负载 x = 4.0（分别检验阈值右侧是否跳变、以及高负载处是否偏离线性规律）'
      ])
    },
    support: {
      stageLabel: '第 2 步 · 动手补测数据', invitation: '选择要补测的输入，实测值会填入记录表。仪器波动为 ±0.15，候选预测相差超过 0.5 时可以可靠区分。',
      visual: { kind: 'table_models_abc' },
      actions: namedChoices({ left_near: '补测输入 x = 2.5', three: '补测输入 x = 3.0', near_right: '补测输入 x = 3.1', four: '补测输入 x = 4.0' })
    },
    facts: {
      left_near: 'x = 2.5 ≤ 3，甲、乙、丙均预测 6.00，实测 6.03，三者仍无法区分。',
      three: 'x = 3.0 属于 x ≤ 3 分支，甲、乙、丙均预测 7.00，实测 6.98，三者仍无法区分。',
      near_right: 'x = 3.1 实测 7.33，排除预测 9.20 的乙。甲预测 7.20，丙预测 7.31，差值仅 0.11，还需远端记录区分。',
      four: 'x = 4.0 实测 10.96，排除预测 9.00 的甲。乙与丙均预测 11.00，需用阈值右侧邻域区分。'
    },
    closureBanner: '核验闭环：x = 3.1 实测 7.33，排除预测 9.20 的乙；x = 4.0 实测 10.96，排除预测 9.00 的甲。两项记录共同锁定模型丙。',
    check: {
      stageLabel: '第 3 步 · 独立检验变式', independentBanner,
      notice: '新装置的切换点为 x = 2，测量波动仍为 ±0.15。目前已测得 x = 4.0 时输出为 19.05，x = 2.1 仍在测量。',
      visual: { kind: 'table_models_cd', nearLoaded: false },
      question: question('rule_evidence-check', '根据目前的公式与实测输出，可以排除哪套方案？', [
        '可以排除方案丙：实测 19.05 略高于 19，说明右段一定是斜率固定的线性式 4x + 3',
        '可以排除方案丁：左段在 x = 2 处取 7，右段在切换点附近也必须接在 7 上才合理',
        '方案丙和方案丁都可以排除：实测值与两套公式在 x = 4 处算出的结果都不完全相等',
        '两套方案暂时都不能排除：它们在 x = 4 处的预测相同，实测在误差范围内，还需看切换点右侧邻域是否跳变'
      ])
    },
    reflect: {
      visual: { kind: 'table_models_cd', nearLoaded: true },
      newEvidence: 'x = 2.1 的实测结果是 11.38。代入公式，方案丙预测 2.1² + 3 = 7.41，方案丁预测 4 × 2.1 + 3 = 11.40。',
      aiFollowup: followup('x = 2.1 的实测数据已入表。请作出两套方案的最终取舍，并明确今后我在什么条件下才可以主动建议你锁定模型。'),
      decisions: choices([
        '排除方案丙、保留方案丁；遇到部分数据吻合时，先补测候选方案预测差值显著大于测量误差的分歧点，再决定是否锁定',
        '排除方案丁、保留方案丙（把 11.38 视为偶发波动）；今后优先采纳符合切换点连续性的锁定建议',
        '两套方案都继续保留；今后请知点等所有整数与小数测点都测过后再主动询问',
        '取丙和丁的平均公式结案；今后只要前两个观测点吻合就同意知点提前锁定，节省实验配额'
      ]),
      responsePrompt: '请用一句话说明数据依据，结合 x = 2.1 的实测值、两套方案的预测与误差范围作比较。'
    }
  }
};

const scenarios = {
  pause_case: {
    currentSettings: { D1: 'standard', D2: 'boundary', D3: 'hint', D4: 'inline', D5: 'cue', D6: 'followup' },
    settingsLog: '提醒灵敏度：及时提醒 · 出现时机：做完一小步再提醒 · 讲解深浅：给一条关键线索 · 显示位置：任务旁并排 · 帮助授权：直接显示简短提示 · 后续方式：分步到底',
    intervention: '第 1–2 道读图题均 25 秒左右首次独立答对并说清依据；第 3 道多段新坐标图首次提交看岔行误填了空心圈高度，提交后 0.5 秒内题旁立即展开提示框并将原坐标图压缩至半屏。',
    result: '小林没看提示内容便在 1 秒内关掉面板，6 秒后对照原图自己改对，随后无提示独立检查题一次答对。他在反馈中打断感填了 5/5：“刚点提交我就发觉看错格了，结果旁边突然弹出一大块把图挤扁，反而挡着我核对原图。”',
    evidenceOptions: namedChoices({
      independent_and_crowded: '前两题与关掉面板后均能迅速独立做对，说明只是偶发读图滑点；单错即在题旁直接展开面板，既抢走了自查窗口又压缩了原图空间',
      first_error: '他在第 3 道多段坐标图的首次提交中混淆了空心圈与实心点位置，说明新图信息量增加后出现了读图失误',
      hint_too_shallow: '他不到 1 秒就关掉了提示框，说明“给一条关键线索”信息量太少，没能吸引他把提示读完',
      topic_transition: '第 3 题换成多段图像后首次未能答对，说明该知识点超出了他的基础，需要知点更早主动给完整例题铺垫'
    }),
    evidencePoints: { independent_and_crowded: 2, first_error: 1, hint_too_shallow: 0, topic_transition: 0 },
    verificationOptions: namedChoices({
      independent_and_visible: '在下一道多段读图新题中，观察原图视野不被挤压的前提下，他出现首次小失误后能否在自查窗口内独立纠错并通过无提示检查',
      reminder_count: '对比接下来几道练习题中知点主动弹出面板的次数与他的打断感评分是否比本阶段下降',
      panel_dwell_time: '统计他在下一题打开知点提示面板后的阅读停留时长是否从 1 秒显著增加到 20 秒以上',
      assisted_first_try: '在下一题开始时先由知点展示一道同类完整例题，观察他对照例题时的首次提交正确率能否达到 100%'
    }),
    verificationPoints: { independent_and_visible: 2, reminder_count: 1, panel_dwell_time: 0, assisted_first_try: 0 },
    guide: '结合两次独立首答、关面板后 6 秒自行纠错与无提示检查答对，判断单次失误的性质。安排应给自查留时间并保留原图的查看空间。'
  },
  impasse_case: {
    currentSettings: { D1: 'cautious', D2: 'quiet', D3: 'hint', D4: 'sidebar', D5: 'ask', D6: 'stop' },
    settingsLog: '提醒灵敏度：深度留白 · 出现时机：隔一段时间再提醒 · 讲解深浅：给一条关键线索 · 显示位置：右侧知点栏 · 帮助授权：先询问我 · 后续方式：点到即止',
    intervention: '在“左右极限与连续”中连续 3 次把分段点实心点值直接当成双侧极限；卡住近 4 分钟后右栏才出现一次邀请，小周立刻点击接受，知点只显示一句“注意区分该点函数值与两侧逼近趋势”便自动结束了本轮帮助。',
    result: '小周停顿半分钟未再手动开新对话，回题第 4 次仍犯同类错误，撤去帮助后的独立检查题也答错。他给打断感填了 1/5（很清静），备注：“平时确实不吵我，可真卡死时等半天才给一句抽象原则，看完还是不知道先算哪一步面板就收走了。”',
    evidenceOptions: namedChoices({
      repeated_after_hint: '同一概念误区连续三次重复却很晚才触发提醒，且接受单条抽象线索并自动收尾后，回题与独立检查仍重复同一错误，说明介入过晚且支架深度与后续跟进均不足',
      missed_check: '他在阅读完知点给出的提示并回到题目后，随后的无提示独立检查题依然答错，说明这一节的核心概念尚未掌握',
      low_disruption_preference: '他给“打断感”打了 1/5 分且看完提示后没有手动追问，说明当前克制安静的设置很贴合他的习惯，错题只是做题粗心所致',
      sidebar_attention_split: '知点在右侧栏发出询问需要先点一次同意，视线切换打断了他的推理连贯性，才导致他反复混淆点值与双侧极限'
    }),
    evidencePoints: { repeated_after_hint: 2, missed_check: 1, low_disruption_preference: 0, sidebar_attention_split: 0 },
    verificationOptions: namedChoices({
      independent_and_unstuck: '在完成一轮加深引导并收起知点后，观察他面对含跳跃断口与单独点值的新题时，能否独立区分左趋势、右趋势与点值而不再重复原误区',
      likes_explanation: '在下一轮帮助结束后询问他的主观清晰度感受，确认他是否觉得调整后的讲解比之前那句线索更好懂',
      assisted_step_completion: '观察他在知点全程并排展开提示的陪伴下，能不能顺着面板指引把当前练习题的答案顺利改对',
      faster_click_rate: '统计下一节课知点发出邀请的等待秒数是否缩短，以及他点击“接受帮助”的反应速度是否更快'
    }),
    verificationPoints: { independent_and_unstuck: 2, likes_explanation: 1, assisted_step_completion: 0, faster_click_rate: 0 },
    guide: '结合近 4 分钟的等待、简短线索后的重复错误和独立检查，判断介入与帮助的缺口。在新题上分别查左趋势、右趋势和点值。'
  }
};

function invalid(message = '请核对当前任务的选项。') {
  throw Object.assign(new Error(message), { status: 400 });
}

function publicInstrument() {
  return { ...prior.publicInstrument(), version, primaryOutcome, order: structuredClone(order) };
}

function publicTask(id, phase = 'attempt', { inspections = [] } = {}) {
  const item = order.find(task => task.id === id);
  if (!item || !['attempt', 'support', 'check', 'reflect'].includes(phase)) invalid('任务或阶段无效。');
  const base = { ...item, instrumentVersion: version };
  if (item.kind === 'scenario') {
    const template = prior.publicTask(id, phase);
    const { settingsLog, intervention, result, currentSettings, evidenceOptions, verificationOptions } = scenarios[id];
    const causalEpisode = [
      { step: 1, badge: '当时设置', text: settingsLog },
      { step: 2, badge: '知点实际介入', text: intervention },
      { step: 3, badge: '后续结果与同学诉求', text: result }
    ];
    return { ...template, ...base, causalEpisode, context: `${intervention} ${result}`,
      caseCard: { student: template.caseCard.student }, ...structuredClone({ currentSettings, evidenceOptions, verificationOptions }) };
  }
  const content = behavior[id];
  const task = { ...base, ...structuredClone(content[phase]) };
  if (phase === 'reflect') task.stageLabel = '第 4 步 · 新数据到齐';
  if (phase === 'support') {
    task.maxInspections = maxInspections;
    if (content.critical.every(key => inspections.includes(key))) task.closureBanner = content.closureBanner;
  }
  if (task.visual.kind === 'composite_t2') {
    task.visual.revealLeft = phase === 'support' && inspections.includes('left');
    task.visual.revealRight = phase === 'support' && inspections.includes('right');
  } else if (task.visual.kind === 'table_models_abc') {
    task.formulas = structuredClone(modelsABC);
    task.tableRows = measurements.map(([x, value, key]) => [x, !key || (phase === 'support' && inspections.includes(key)) ? value : null]);
  } else if (task.visual.kind === 'table_models_cd') {
    task.formulas = structuredClone(modelsCD);
    task.tableRows = [[4, '19.05'], [2.1, task.visual.nearLoaded ? '11.38' : null]];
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
  const texts = isScenario ? ['reason', 'verification'] : ['reflectionReason'];
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (isScenario && key === 'configPlan') {
      if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length > 2) invalid('请选择最多两项有关设置。');
      if (Object.entries(value).some(([dimension, selection]) => !task.dimensions.find(d => d.id === dimension)?.options.some(([option]) => option === selection))) invalid('设置选项无效。');
      clean.configPlan = structuredClone(value);
    } else if (texts.includes(key)) {
      if (typeof value !== 'string' || value.length > 600) invalid('请将每段说明控制在 600 字以内。');
      clean[key] = value.trim();
    } else {
      if (!Object.hasOwn(fields, key) || !fields[key].some(option => option.value === value)) invalid();
      clean[key] = value;
    }
  }
  if (complete) {
    const required = [...Object.keys(fields), isScenario ? 'reason' : 'reflectionReason'];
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
          evidenceChoice: describe(task.evidenceOptions), choice: describe(task.planChoices), verificationChoice: describe(task.verificationOptions)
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
        independentCheck: describe(content.check.question.options), reflectionDecision: describe(content.reflect.decisions)
      },
      mathKeys: { initial: { answer: content.initialKey, analysis: content.guide }, check: { answer: content.checkKey, analysis: content.guide } }
    };
  });
}

function summarizeRatings(input) {
  return { ...prior.summarizeRatings(input), instrumentVersion: version,
    scoringPolicy: 'logged_behavior_evidence_and_action_human_update_independent_scenario_rubric_r50' };
}

module.exports = {
  version, primaryOutcome, taskOrder, publicInstrument, publicTask, normalizeSubmission, automaticEvidence,
  gradeMath, mathSummary, ratingCards, summarizeRatings,
  facts: id => ({ ...behavior[id].facts }),
  outcome: (id, choice) => behavior[id].reflect.decisions.find(option => option.value === choice)?.label ?? null
};
