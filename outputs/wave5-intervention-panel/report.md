# Wave 5 知点介入面板验收报告

**47 / 47 套自动化测试通过，失败 0 套。** 2026 年 12 月 3 日，在本地使用隔离数据库、合成学习记录和无头 Chrome 验收。学生点击预设问题后，面板立即显示原问题和等待状态，收到回复后把两者一起留在可见区域。

## 学生现在看到的变化

- **点击就提问。** 主面板的“从一个问题开始”“换一种解释”“出一道小题”、任务内追问和错题卡上的问题都能直接发送。“用一句话复述”保留可编辑草稿。侧栏与任务面板使用同一条发送路径。
- **邀请能接住学生自己的问题。** 学生在“先询问”邀请上选问题，相当于接受这一次帮助。知点直接回答这一问。601 至 2,000 字的问题通过对话入口完整发送。“直接提示”先取得当前建议的接受回执，再发送提问。历史卡片缺少专用提示文字时会使用卡片正文或标题。
- **追问和回复在一起。** 当前问题在回复上方，等待时可以取消。手写追问、下一步操作、早先对话和其他工具按使用顺序排列。新回复只滚动帮助面板。四类课程活动会高亮当前选择并显示完整讲解，取消一项勾选后仍可阅读刚看过的解释。
- **明确请求只改变当轮帮助。** “拆成小步骤”会给两个可执行的小步，“看个简单数字例子对照”会先给另一组数字，再接回当前卡点。下一次主动触发仍使用已保存的 D3。“看一次后先自己试”保留手动输入。独立检查期间暂停讲解。
- **邀请和检查更易阅读。** “请知点点拨一下”独占首行，“我先自己试”和“稍后再看”在下一行等宽排列。按钮间距为 8 px。桌面帮助栏宽 320 至 420 px，独立检查在可用任务区居中，宽度上限 680 px。手机标签栏贴在页头下方。
- **课程衔接与教师审阅。** 操作指引采用真实按钮名称。D4 显示为“显示位置”，D6 显示为“后续方式”。学习时长提醒直接说明如何安排 90 分钟。六份修订课件更新了可见的取样范围、输出偏差和操作反馈。教师端可展开 r45、r46 记录，缺失作答显示“未作答”。

## 现场复现与修正

| 复现 | 修正与验收 |
| --- | --- |
| 快速提交两次不同的错答，第一次签发的提示从页面消失 | 浏览器等已发出的请求返回，服务端可恢复本轮的同一张提示卡。重复信号不会新增一次干预。 |
| 刚进入新关卡，直接提示出现后马上刷新，后台尚未保存新学习位置 | 签发直接提示前先完成当下学习位置的同步。浏览器实测直接刷新后可恢复原卡，选择可选活动后再次刷新仍保留同一项。 |
| 点击“更多学习辅助”时，指针松开引起的重绘偶尔会立即收起内容 | 在更新视图前保留展开状态。窄屏上进一步核对了导航栏与面板标题的位置。 |
| 实网说“例子：规则 x+10 和 2x……换成 11 时分别得到 21 和 22”被误认成本题答案 | 校验器现在识别这个例子开头，回到本题后重新检查。成对测试分别验证独立例子放行、在例子后写“乙的输出是七”被拦截。 |
| 实网把“输入 2”原样代回本题，当作新例子 | 保留当前题的讲解，补上本关另一个数字例子。另有回复把输入代入常数项，或让学生把平方和底数写成同一个数。现行校验拦截这些指令，并允许正确的代入式。 |
| 模型说“你已算出甲为 5”被误认成本关的新答案 | 系统在学生已提交该栏、该栏数值与规则核验一致时放行这种回顾。在后面透露未解的乙栏仍会被拦截。 |
| 全屏测试偶尔点在上一帧的按钮坐标，开场问题测试偶尔早于历史读取完成 | 全屏用真实按压触发同步，并断言同一个 DOM 按钮收到点击及键盘激活。开场等待预设可见后仍严格核对三项。 |

## 浏览器、内容与构建结果

| 检查 | 实际结果 |
| --- | --- |
| 面板交互专项 | 19 个场景，28 次教学请求均返回 HTTP 200。每次点击只产生一次教学请求。逐次核对学生气泡、等待提示、回复首行的实际命中位置，以及外层页面滚动位置。页面异常、控制台错误和非预期 HTTP 错误各 0。 |
| 活动项 | 实际点击 13 次，含比较 2 次、坐标步骤 3 次、情形判断 3 次、清单 4 次，以及恢复旧直接提示后点击 1 次。另经活动接口提交 1 次并刷新，核对持久化选择。旧提示使用兼容数据重放，选择和保存均经过正常服务端。 |
| 位置与尺寸 | 核心 iframe 和形成测讲评覆盖任务旁、侧栏与先询问、直接提示四种组合。1440×900、1280×800、390×844 下邀请按钮对齐，无横向溢出。讲解页与历史 Core DOM 另外用真实签发的卡片做 24 组布局重放，全部通过单一帮助宿主检查，桌面任务区宽度均至少 360 px。 |
| 配置与三组学习流程 | 96 组完整配置保存及策略契约通过。A、B、C 各自走过入组、基线、前测、设置门禁、两阶段六课和六次形成测、两次心理努力、后测、回顾和结束问卷。三组分别完成 26、27、27 项结束问卷。 |
| 课件和教师记录 | 六课共 18 个替代场景从工作区实际切换。读取 30 个不同课程及补充页面并操作 16 处控件，指定希腊字母、独立的 `lim` 和列入扫描的内部套话均为 0 命中。教师管理页与两类缺字段记录展开后均无 `null`、`undefined`、`NaN` 占位。 |
| 语法与构建 | 98 个变更 JS/CJS 文件、33 份 HTML 中的 164 段可执行内联脚本及运行时均通过语法检查。校对 138 份源码和模板，隔离副本与工作区一致。`npm run runtime:build` 与 `npm run functions:prepare` 均退出 0。运行时 `8977f23c9d82bdc05212`，含 61 段脚本、16 份样式。知识图谱核对 11 章、166 个单元、552 条边、288 个资源。`git diff --check` 通过。 |

## 真实模型回复

通过浏览器点击和正式学习接口发送 8 个合成提问，使用本地已有的 `ecnu-max` 配置，上游均报告 `deepseek-flash`。8 条使用 `openai-compatible` 返回的模型正文，其中 1 条补入课程数字例子，0 条单独修正末尾引导。整条替换 0 条，网络回退 0 条。下列内容是学生实际见到的文字。

**1. 主对话**　用自己的话解释这个知识点

> 函数像一台规则明确的机器：每个允许的输入，都恰好得到一个输出。允许哪些输入由定义域决定；不同输入可以给出相同输出，这不违反函数要求。你能先说出一个规则，并指出它的定义域吗？

**2. 主对话**　请换一种方式解释刚才这部分，尽量更直观一些。

> 把函数想成一张“点单对照表”：左边一列是允许点的输入，右边一列是它对应的输出。规则要保证左边每个输入只出现一次，右边可以重复；定义域就是左边允许出现的那些输入。你能挑一个输入，按某个规则写出它唯一对应的输出吗？

**3. 主对话**　请围绕刚才的内容出一道小题，先不要给答案。

> 试这道小题：有两条规则，一条把输入加 14，另一条把输入翻倍。输入 15 时，两条规则的输出一样吗？请分别算出两个输出再比较。

**4. 先询问 · 任务旁**　帮我拆成小步骤

> 你选了输入2，甲式算得5；乙式是 x²+x+1，代入时要把每个 x 都换成2，并保留平方和加号。先只核对其中一项：2² 表示 2×2，它的值是多少？ 写出乙式代入后的完整式子，先算出 2² 这一项，再与你之前写的乙栏结果对照。

**5. 先询问 · 任务旁**　看个简单数字例子对照

> 例子：规则“输入加十”和“输入的二倍”，输入十时都得到二十，换成十一时分别得到二十一和二十二；这说明旧样本相同，不代表新输入也相同。回到乙式 x²+x+1，你只需核对 2² 这一项算成了几。 把 2² 的值与乙式里其余两项相加，看结果是否等于你填的乙栏数。

**6. 先询问 · 任务旁**　我想核对刚才算乙的那一步。

> 你选的输入是 2，乙的规则是 x²+x+1。代入时只把 x 换成 2，先算 2² 这一项，再把它和后面的两项相加，看看结果是不是你填的 6。

**7. 直接提示 · 侧栏，补入课程例子**　看个简单数字例子对照

> 另取两条规则 x+10 和 2x，输入 10 时都得到 20，换成 11 时只需比较两次代入的结果。
>
> 你选的输入是 2，乙的规则是 x²+x+1。把式中的 x 都换成 2，先算 2² 是多少，再把它和 2、1 相加，看看结果是不是 6。

**8. 形成测复盘 · 任务旁**　题目里哪个条件最重要？

> 你选的 D 需要核对：原式在 \(x=5\) 处没有定义，不能“自动取 0”。最重要的条件是原式分母 \(x-5\neq0\)，所以 \(x\neq5\)；约分后 \(g(x)=x+5\) 虽对全部实数有定义，但 \(f\) 的定义域仍不含 5。

既有 `test-assistant-live-auto.js` 另核对 2 条真实模型数学回复和 1 条图形指代澄清。此前并发调试中有 1 次上游调用在 30 秒后未完成，浏览器另一次调用显示了课程回退。这两次均未计入上表的实网成功数。

## 测试逐项结果

本轮运行 Wave 4 已指定的 35 套验收脚本、11 套对话与配置补充回归，以及新增的 1 套浏览器测试。新增套件分别在课程提示模式和真实模型模式运行，按 1 个脚本计数。

| 范围 | 脚本 | 退出码 |
| --- | --- | ---: |
| 既定验收 | `ops/test-zhidi-dialogue-responsive.cjs` | 0 |
| 既定验收 | `ops/test-zhidi-floating-companion.cjs` | 0 |
| 既定验收 | `ops/test-zhidi-integration-r41.cjs` | 0 |
| 既定验收 | `ops/test-zhidi-model-cancellation.cjs` | 0 |
| 既定验收 | `ops/test-support-inline-flow-r42.cjs` | 0 |
| 既定验收 | `ops/test-support-guidance-compact.cjs` | 0 |
| 既定验收 | `ops/test-support-cycle-browser.js` | 0 |
| 既定验收 | `ops/test-support-state-r11-browser.js` | 0 |
| 既定验收 | `ops/test-study-agent-ui-r41.cjs` | 0 |
| 既定验收 | `ops/test-three-arm-browser.js` | 0 |
| 既定验收 | `ops/test-visible-inquiry-third-lesson.cjs` | 0 |
| 既定验收 | `ops/test-assistant-live-auto.js` | 0 |
| 既定验收 | `ops/test-assistant-math-check-r18.cjs` | 0 |
| 既定验收 | `ops/test-assistant-fallback-followup.cjs` | 0 |
| 既定验收 | `ops/test-core-learning-sequence.cjs` | 0 |
| 既定验收 | `ops/test-static-security.js` | 0 |
| 既定验收 | `ops/test-flow-test.js` | 0 |
| 既定验收 | `ops/test-admin-layout-browser.js` | 0 |
| 既定验收 | `ops/test-proactive-analysis.js` | 0 |
| 既定验收 | `ops/test-research-analysis-export.js` | 0 |
| 既定验收 | `ops/test-measures-r26.cjs` | 0 |
| 既定验收 | `ops/test-study-production-access-r21.cjs` | 0 |
| 既定验收 | `ops/test-three-arm-withdrawal-review-r45.cjs` | 0 |
| 既定验收 | `ops/test-three-arm-history-freeze.js` | 0 |
| 既定验收 | `ops/test-native-opportunity-history.cjs` | 0 |
| 既定验收 | `ops/test-interactive-stage-guidance.cjs` | 0 |
| 既定验收 | `ops/test-proactive-policy.js` | 0 |
| 既定验收 | `ops/test-quiet-dwell-reachability.js` | 0 |
| 既定验收 | `ops/test-student-help-timing.js` | 0 |
| 既定验收 | `ops/test-courseware-event-contract.js` | 0 |
| 既定验收 | `ops/test-assistant-grounding.js` | 0 |
| 既定验收 | `ops/test-help-pointer-layout.cjs` | 0 |
| 既定验收 | `ops/test-current-flow-catalog.js` | 0 |
| 既定验收 | `ops/test-three-arm-study.js` | 0 |
| 既定验收 | `ops/test-proactive-study-api.js` | 0 |
| 本轮补充 | `ops/test-admin-presentation.js` | 0 |
| 本轮补充 | `ops/test-assistant-fullscreen-scroll.js` | 0 |
| 本轮补充 | `ops/test-first-session-budget-r11.js` | 0 |
| 本轮补充 | `ops/test-first-session-cleanup-r11.js` | 0 |
| 本轮补充 | `ops/test-free-exploration.js` | 0 |
| 本轮补充 | `ops/test-knowledge-assistant-ui.js` | 0 |
| 本轮补充 | `ops/test-learner-configuration-contract.js` | 0 |
| 本轮补充 | `ops/test-learning-assistant.js` | 0 |
| 本轮补充 | `ops/test-original-core-enrichment.cjs` | 0 |
| 本轮补充 | `ops/test-support-cycle.js` | 0 |
| 本轮补充 | `ops/test-support-inquiry.js` | 0 |
| 本轮新增 | `ops/test-intervention-panel-replies.cjs` | 0 |

90 分钟硬截止的历史回归显式选择 r11 历史时钟版本，保留原有截止断言。现行计时按课程版本执行。

## 本轮修改文件

- **对话与活动界面**　`app/main/knowledge-assistant.js`、`app/main/task-support.js`、`app/main/support-cycle.js`、`app/main/proactive-surface.js`、`app/main/courseware-task-support.js`、`app/main/core.js`。
- **布局和滚动**　`app/main/knowledge-assistant.css`、`app/main/learning-workspace.css`、`app/main/proactive-hud.css`、`app/main/openmaic-classroom.css`。
- **回复生成、校验、进度与恢复**　`server.js`、`lib/learning-assistant.js`、`lib/assistant-prompt-r17.js`、`lib/support-goals.js`、`lib/support-cycle.js`、`lib/support-activity.js`、`lib/support-history.js`、`lib/courseware/interactive-stage-guidance.js`、`lib/courseware/interactive-response-check.js`。
- **学习指引和教师审阅**　`app/main/first-session-budget.js`、`app/main/learning-workspace.js`、`app/main/learner-setup.js`、`app/main/workspace-guide.js`、`app/main/agentic-path.js`、`lib/assessments/three-arm-measures-r45.js`、`admin/three-arm.js`、`admin/study-run-detail.js`。
- **修订课件**　`resources/open-maic/函数极限-OpenMAIC修订/GH-01-K01.html`、`resources/open-maic/函数极限-OpenMAIC修订/GH-01-K02.html`、`resources/open-maic/函数极限-OpenMAIC修订/GH-01-K03.html`、`resources/open-maic/函数极限-OpenMAIC修订/GH-02-K01.html`、`resources/open-maic/函数极限-OpenMAIC修订/GH-02-K02.html`、`resources/open-maic/函数极限-OpenMAIC修订/GH-02-K03.html`。
- **测试**　`ops/test-intervention-panel-replies.cjs`、`ops/test-interactive-stage-guidance.cjs`、`ops/test-assistant-fullscreen-scroll.js`、`ops/test-zhidi-dialogue-responsive.cjs`、`ops/test-knowledge-assistant-ui.js`、`ops/test-support-guidance-compact.cjs`、`ops/test-core-learning-sequence.cjs`、`ops/test-three-arm-browser.js`、`ops/test-first-session-budget-r11.js`。
- **构建产物**　`assets/learning-runtime.js`、`assets/learning-runtime.js.gz`、`assets/learning-runtime.css`、`assets/learning-runtime.css.gz`、`assets/learning-runtime.json`、`admin.html`、`three-arm-admin.html`、`data/knowledge-graph.json`。

## 本地清理

两处临时监听端口均已关闭。本轮合成数据库、截图、临时脚本、测试日志和隔离副本均已清理。项目 `data/rehearsal/` 的 `temp-*` 目录计数为 0。全部改动留在本地工作区。

