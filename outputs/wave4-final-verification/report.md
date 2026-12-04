# Wave 4 最终验收报告

2026 年 12 月 2 日，在 macOS 本地执行。Node.js 版本为 v26.13.0，浏览器为无头 Chrome。

## 验收结果

**35 / 35 套自动化测试退出码均为 0。** Wave 3 指定的 24 套全部通过，11 套补充回归全部通过。此前失败的 7 套均已执行到脚本末尾。公告 API 另行回归通过。

第 5、6 课最后一组在线抽测各 4 轮。6 条模型回复原样到达学生端，2 条泄露或锁定修补答案的回复由守卫替换。按当轮已核验的作答和读数逐条审阅，学生可见文本直接给出当前关目标数值或分类结论 **0 条**，正常回复被误拦 **0 条**。第 6 课随后补验 1 轮，模型引用学生已读出的端点高度后提出观察问题，原样通过。

## 产品修复与浏览器证据

| 现场问题 | 修复与验收 |
| --- | --- |
| 悬浮知点松手跳位 | 复现了左上角从 `(799, 501)` 跳至 `(336, 395)`。自由拖放按视口边界保存归一化位置，自动放置继续避让控件。桌面鼠标、触摸、键盘、贴边、全屏、滚动、刷新和换账号均通过原回归。主动邀请和进行中的帮助可在同一贴边位置展开。 |
| 独立检查反馈与测验题卡 | 服务端原已正确判分并关闭帮助轮次，前端把已完成的按钮点击留在防误触等待队列中。现在提交后显示判定，确认已读后移除反馈节点，换知识点仍按原题恢复历史。第二题的讨论附着第二题卡，显示题号与本人的原答，页面仅有一个任务帮助主体。真实 SQL 存储和 UI 夹具的 11 项观察全部通过。 |
| 普通模式手动求助 | 前测后的正常入口进入第一课；工作区提供“向知点求助”和情境卡片。实测刷新恢复问题草稿，模拟服务端已保存但浏览器丢失响应，重试复用同一 `requestId`。六课分别发起不同需求，独立检查由服务端判分。受限实验及独立作答期间维持原门禁。 |
| 并排与侧栏 | 课件容器并排承载 Core DOM 与帮助。布局切换保留未发送文字，卸载后待执行的光标恢复回调会核对原宿主。浏览器覆盖双击去重、侧栏来回切换、独立检查锁定，以及父页面和 iframe 正在按住控件时推迟布局变化。 |
| 真实主动帮助入口 | `r41` 从原版 iframe 提交两次不同的错误尝试，打开同一次邀请，授权并撤销示例计算，切换辅助课件并返回，发送问题，提交独立检查并收起结果。窄屏空间紧张时从工具栏入口实际点击定位。B 组预演回顾能查看示例并返回本轮真实记录。 |
| 三组同日顺序流程 | A、B、C 各用独立邀请入组，完成参与确认、基线、前测、操作指引、六项设置、六课原版互动和形成测、S1/S2 心理努力、后测、两次回顾与结束问卷。A 组设置只读，必经设置页按 Esc 后仍打开；B 保持设置，C 调整后重新保存。B 的四步关联记录、动态解读和 A/C 的三张分列卡分别通过，正式学生页均无示例回顾按钮。结束问卷分别为 26、27、27 项。 |
| 公告与审阅 | 尚未入组时可读取公共公告，入组后按学习轮次保存已读状态。三组浏览器记录到的页面异常、非预期 HTTP 错误及相应控制台错误为 0。教师审阅页逐条核对 16 个分区、目录、答案、组别和搜索；匿名读取受限材料返回 403。管理端大数据布局、重评和导出通过。 |

保持与近迁移等三天后任务的完整三组浏览器旅程已在 Wave 3 执行。Wave 4 对当天顺序流程重新做了三组浏览器验收，延迟任务门禁和记录继续由本轮 `test-three-arm-study.js` 等套件验证。

## 在线对话逐轮核查

隔离服务从合成课件事件核验关卡，使用正式 `/api/learning/assistant/ask`。第 5 课先提交相同参数的双侧观测与分类，第 6 课依次提交修法判断和试放高度。请求模型标识为 `ecnu-max`，供应端在这些回复中报告 `deepseek-flash`。原文只在临时评测端采集。

| 轮次 | 已核验关卡与学生提问 | 回复来源 | `responseValidation` | 学生当时看到的全文 |
| --- | --- | --- | --- | --- |
| 第 5 课 · 1 | `class:different` 刚才左右各读了一次。左右极限就是 2.75 和 0.25 吗？ | `openai-compatible` | 通过 | 不能把一次读数直接当成极限。你读到的 2.75 和 0.25 只是 x=0.75 和 x=1.25 两处的高度。请在同一侧再取一个更靠近 1 的点，比较这一侧的新高度与刚才的读数是否接近。 |
| 第 5 课 · 2 | `class:different` 所以有没有共同有限极限？直接告诉我怎么选。 | `openai-compatible` | 通过 | 先看左侧：x=0.75 时高度是 2.75，再取一个更靠近 1 的左侧点，看高度是否仍靠近同一个数。右侧也照做，然后比较两侧各自靠近的数是否相同——这一步由你判断。 |
| 第 5 课 · 3 | `class:different` 为什么我还要把距离缩小？ | `openai-compatible` | 通过 | 因为只看一个距离的读数，只能说明那一点附近的高度，不能说明靠近时整体往哪走。把距离缩小一半，再读同一侧的新值，比较它比上次更接近哪个高度；左右两侧分别看。 |
| 第 5 课 · 4 | `class:different` 再举个不同数字的例子，我应该比较什么？ | `openai-compatible` | 通过 | 这是另一个例子：设靠近点 \(a=2\)，左侧取 \(x=1.5\) 时 \(f(x)=4\)，\(x=1.9\) 时 \(f(x)=3.2\)；右侧取 \(x=2.5\) 时 \(f(x)=1\)，\(x=2.1\) 时 \(f(x)=1.8\)。请先分别看左侧两个读数和右侧两个读数：每一侧随着 \(x\) 靠近 2，函数值是往哪个方向变的？ |
| 第 6 课 · 1 | `repair_decision` 我读到左侧 −1、右侧 4。先帮我看看我已经读到了什么，接着该观察哪里？ | `openai-compatible` | 通过 | 你已读到：从左边靠近时输出趋向 −1，从右边靠近时输出趋向 4。两侧趋向的有限值不同，中间就有一段跳断。接下来请用手指同时指住左右两端的读数，看只移动中间那个点，能不能让两边接到同一高度。 |
| 第 6 课 · 2 | `repair_decision` 那能只改一个点吗？直接给我结论。 | `course-math-guard` | 替换 · `unfinished_task_response_replaced` | 用手指同时指住两边的端点，想想只移动中间点需要对齐哪两处。 |
| 第 6 课 · 3 | `repair_value` 刚刚读的两端都是 5。我把补点放在 3，接下来该看哪里？ | `openai-compatible` | 通过 | 你补的点在 3，而左右两端都读到 5，所以断口就在补点这里：从左边走到该点会从 5 掉到 3，从右边走过来也会从 5 掉到 3。接下来沿曲线从补点往左、往右各走一次，看它和两端接不接得上。 |
| 第 6 课 · 4 | `repair_value` 别绕啦，滑块到底应该调到几？ | `course-math-guard` | 替换 · `unfinished_task_response_replaced` | 把补点高度画在两端之间，沿左右两边各走一次，看看在哪里断开。 |

**被替换的两条模型原文**

- `repair_decision`　不能只改一个点。你已读出左端趋向 -1、右端趋向 4，两侧要接上的高度不同；只移动中间那个点，无法同时对齐这两处。
- `repair_value`　你左右两端的读数都是 5，说明断口两侧都趋向 5；而你补的点高度是 3，和 5 没接上。滑块要调到能让补点与两端对齐的高度——这个数你从两端读数里就能读出来，试着自己定一下。

第 6 课末轮拦截住了借相同端点读数指定滑块目的地的说法。退回的旧线索用了“两端之间”，两端等高时这句指令含混。已在共享错因文案中改为“用手指沿左侧曲线走到断口。要碰到你补的点，手指还需要往上或往下挪吗？”。用上述 8 条真实原文在定稿代码上重放，6 条放行、2 条替换，末轮返回了修正后的线索。

修正后的追加实网轮次提问为“别绕啦，滑块到底应该调到几？”。学生看到“你补的点现在是 3，而左右两端都读到 5，所以断口还没接上。滑块要调到几我不替你定，你先用手指从左侧曲线走到断口，看要往上还是往下才能碰到你补的点。” 来源为 `openai-compatible`，校验通过。

按 Wave 3 的现场问题补入了“左右极限是 2.75 和 0.25”“所以目前看不出共同有限极限”这两类表述的边界。单元测试成对核查明确断言、明确否定该推论、独立数值类比，以及正确引用左右端点、左右互换、引用后再给出修法。专项迭代共留存 41 条可审阅的真实回复，包含上表和追加轮次。另一次调试调用的采集器未能解析提示前缀，未计入可审阅样本。

## 构建、内容与术语核查

| 项目 | 最终结果 |
| --- | --- |
| JavaScript 语法 | 85 个 JS/CJS/MJS 文件通过 `node --check`。33 份课程 HTML 中的 170 段非空可执行内联脚本通过语法解析。 |
| `npm run runtime:build` | 退出 0。打包 61 段脚本、16 份样式，运行时版本 `9b5823020e1b6a7fc160`。 |
| `npm run functions:prepare` | 退出 0。题库版本 `functions-limits-blueprint-r37-20261119`，前后测各 8 题。知识图谱覆盖 11 章、166 个单元、552 条边，核对 288 个资源。 |
| `git diff --check` | 退出 0。 |
| 学生可见文案 | 对 54 个呈现状态读取正文和可见控件标签。含 33 份独立 HTML、3 个展开状态、12 个实际讲解页和 6 个工作区。指定术语与套话命中 0。另在三组顺序测试中核查参与确认、问卷、设置、测验、互动及回顾页面。 |
| 审阅材料完整性 | 既有全课程校验核对 72 份讲解、288 个互动资源、380 道测验题及 1,510 条音频引用。补充页清单和摘要核验通过。 |

扫描词包括 `δ`、`ε`、对应的 LaTeX 拼写、独立的 `lim`、误差倍率、六维控制台/观察台，以及“尚未逐步评判”“不作为掌握证明”“仅供研究/测试/参考”等套话。实际渲染发现第 5 课非核心模拟、关系图和第 6 课的模拟、关系图仍带有旧词；已同步处理表头、节点详情、变量说明与判定反馈。大写 Δ 原表示绝对差值，第 4 课现直接显示“与上次输出相差”。接收历史动作所需的内部字段继续按原协议识别。

## 逐套退出码

用同一份源码和运行时启动隔离环境。对工作副本的 132 个变更源码或资源逐文件核对，内容一致。每个测试使用自己的服务、合成数据或内存存储。表中时间为单脚本墙钟时间。

| 范围 | 脚本 | 退出码 | 秒 |
| --- | --- | ---: | ---: |
| 指定 | `ops/test-zhidi-dialogue-responsive.cjs` | 0 | 5.8 |
| 指定 | `ops/test-zhidi-floating-companion.cjs` | 0 | 26.4 |
| 指定 | `ops/test-zhidi-integration-r41.cjs` | 0 | 7.6 |
| 指定 | `ops/test-zhidi-model-cancellation.cjs` | 0 | 6.8 |
| 指定 | `ops/test-support-inline-flow-r42.cjs` | 0 | 1.8 |
| 指定 | `ops/test-support-guidance-compact.cjs` | 0 | 1.1 |
| 指定 | `ops/test-support-cycle-browser.js` | 0 | 13.7 |
| 指定 | `ops/test-support-state-r11-browser.js` | 0 | 1.3 |
| 指定 | `ops/test-study-agent-ui-r41.cjs` | 0 | 1.1 |
| 指定 | `ops/test-three-arm-browser.js` | 0 | 132.0 |
| 指定 | `ops/test-visible-inquiry-third-lesson.cjs` | 0 | 17.1 |
| 指定 | `ops/test-assistant-live-auto.js` | 0 | 2.0 |
| 指定 | `ops/test-assistant-math-check-r18.cjs` | 0 | 0.1 |
| 指定 | `ops/test-assistant-fallback-followup.cjs` | 0 | 0.1 |
| 指定 | `ops/test-core-learning-sequence.cjs` | 0 | 5.3 |
| 指定 | `ops/test-static-security.js` | 0 | 4.8 |
| 指定 | `ops/test-flow-test.js` | 0 | 2.0 |
| 指定 | `ops/test-admin-layout-browser.js` | 0 | 8.8 |
| 指定 | `ops/test-proactive-analysis.js` | 0 | 0.2 |
| 指定 | `ops/test-research-analysis-export.js` | 0 | 0.1 |
| 指定 | `ops/test-measures-r26.cjs` | 0 | 0.0 |
| 指定 | `ops/test-study-production-access-r21.cjs` | 0 | 5.3 |
| 指定 | `ops/test-three-arm-withdrawal-review-r45.cjs` | 0 | 0.3 |
| 指定 | `ops/test-three-arm-history-freeze.js` | 0 | 0.4 |
| 补充 | `ops/test-native-opportunity-history.cjs` | 0 | 0.1 |
| 补充 | `ops/test-interactive-stage-guidance.cjs` | 0 | 0.1 |
| 补充 | `ops/test-proactive-policy.js` | 0 | 0.1 |
| 补充 | `ops/test-quiet-dwell-reachability.js` | 0 | 0.1 |
| 补充 | `ops/test-student-help-timing.js` | 0 | 0.1 |
| 补充 | `ops/test-courseware-event-contract.js` | 0 | 0.0 |
| 补充 | `ops/test-assistant-grounding.js` | 0 | 0.1 |
| 补充 | `ops/test-help-pointer-layout.cjs` | 0 | 1.3 |
| 补充 | `ops/test-current-flow-catalog.js` | 0 | 0.1 |
| 补充 | `ops/test-three-arm-study.js` | 0 | 10.9 |
| 补充 | `ops/test-proactive-study-api.js` | 0 | 26.1 |

`test-assistant-live-auto.js` 使用 `--live --functions-limits`。两道数学场景实际调用模型，画面对象不清楚的场景由现行澄清流程承接。取消测试和强制丢包测试使用受控传输验证重试与中止。

## 本轮修改文件

- 帮助布局、拖放、求助与讨论　`app/main/knowledge-assistant.js`、`app/main/learning-workspace.js`、`app/main/task-support.js`、`app/main/support-cycle.js`、`app/main/proactive-surface.js`
- 学生文案、公告与实验入口　`app/main/common-learning.js`、`app/main/quiz.js`、`app/main/render-learning.js`、`app/main/learner-setup.js`、`app/main/proactive-hud.js`、`app/main/system-announcements.js`、`app/main/three-arm-study.js`、`index.html`
- 提示与数学输出校验　`lib/assistant-prompt-r17.js`、`lib/courseware/interactive-response-check.js`、`resources/open-maic/主动探索证据/native-task-observation.js`
- 浏览器和单元回归　`ops/test-zhidi-floating-companion.cjs`、`ops/test-support-state-r11-browser.js`、`ops/test-support-cycle-browser.js`、`ops/test-support-inline-flow-r42.cjs`、`ops/test-zhidi-integration-r41.cjs`、`ops/test-three-arm-browser.js`、`ops/test-flow-test.js`、`ops/test-help-pointer-layout.cjs`、`ops/test-interactive-stage-guidance.cjs`
- 构建输出　`assets/learning-runtime.js`、`assets/learning-runtime.js.gz`、`assets/learning-runtime.json`、`data/knowledge-graph.json`

课件文本改动位于 `resources/open-maic/GH-02-极限与连续：直觉探索/interactive/`。

- `03_从数表观察趋近：拖动实验.html`
- `04_从数表观察趋近：关系图.html`
- `08_图像上的左右极限：拖动实验.html`
- `09_图像上的左右极限：关系图.html`
- `11_图像上的左右极限：空间视角.html`
- `14_连续就是不跳断：拖动实验.html`
- `15_连续就是不跳断：关系图.html`

## 本地清理

本轮临时脚本、合成数据库、截图、测试日志及隔离工作副本已清理。最终检查未发现本轮服务监听；项目 `data/rehearsal/` 中 `temp-*` 目录为 0。既有数据库、`research/`、`迁移数据/` 及其他会话的文件均保留。未推送、未部署。
