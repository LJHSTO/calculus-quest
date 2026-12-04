# Wave 6 配置拓展、主动策略与全链路同步验收报告

**构建版本**：`assets/learning-runtime.json` -> `bcf1eef4afc9b700107d`（`62` 段脚本、`16` 份样式，`npm run functions:prepare` 核对 `11` 章 / `166` 单元 / `552` 条边 / `288` 个资源，`git diff --check` 退出码 `0`）。

## 一、本轮核心优化

1. **六维配置扩充为 `216` 种正交组合（`D1` + `D6` 各扩至 3 项，保留 A 组默认配置兼容）**
   - `D1 提醒灵敏度` 新增 `selective`（**小失误快提醒，概念题多留白**）：代入计算或读图细节失误时即时温和点拨；概念推理判断首次出错先留空间（`selective_concept_space_reserved`），连续二次受阻再介入；`cautious` 统一严格要求多次受阻或核实缺口再介入。
   - `D6 后续方式` 新增 `adaptive`（**小失误点到即止，难点再拆一步**）：对 `slip` 细节失误提示一次后收住自动追问按钮、方便学生直接回课件核对（保留手动提问入口）；对 `concept` 难点或 `dwell` 停留帮助保留可继续拆细或看例子的跟进按钮。
2. **顺读讲义 `slide` 停留介入与“犹豫不决/反复滚动”盲区修复**
   - 顺读 `slide` 讲义单页停留达 **75 秒**（`D1=standard`/`selective`）或 **120 秒**（`D1=cautious`），或在做题受挫后回看讲义 / 前后反复翻页后停留达 **45 秒** / **75 秒**（且近期无滚动/翻页操作），即视为 `slide_dwell_reading_pause` / `verified_slide_dwell` 温和切入，不再要求必须先前做错测验题。
   - 互动练习中即使一直在滚动或涂改未提交，只要在当前小关停留无进展达 **90 秒** / **150 秒** 且停手满 8 秒，也会触发 `unproductive_stage_dwell` 协助。
3. **动态节律冷却与正向拓展机会**
   - 移除前端硬编码的 `10 分钟` 冷却锁死，切换为与 `D2` 对齐的短冷却，并在推进到新子关卡（`stageId`）或切换学习场景时自动解冻上一关冷却。
   - 服务端按回应类型区分冷却时长：接受/完成后同关短缓冲（`30s`/`120s`）；拒绝“我先自己试”（`90s`/`180s`，连续拒绝指数退避至 `180s`/`300s`，且同关纯时间停顿须等新尝试出现再考虑）；“稍后再看”局部静默 `300s`、切换场景后可恢复。
   - 正向探索反思邀请（`exploration_reflection`）边界窗口放宽至 60 秒，让顺畅过关的同学也能稳定遇到高质量反思/拓展机会。
4. **四锚点配置演进轨迹、B 组因果回顾与全端联动**
   - 在“开局设置”和“第 3 课中段回顾”之外，新增第 1 课测完后的**非阻断首课体感微调卡**（`first_lesson_calibration`）与第 6 课测完终局回顾中的**下一章理想配置选择**（`final_review_configuration`），且兼容全部原有三臂接口与门禁流程。
   - B 组因果回顾升级支持 `D1=selective`、`D6=adaptive`、`errorFocus`（计算/概念/停留）与多波次设置记录展示，且保持仅呈现元认知与设置因果，不剧透数学答案；C/A 组维持干净平铺统计；`/flow-test`、教师详情页 `StudyRunDetail` 与分析导出同步支持新字段与文案。

## 二、最终构建后独立复核通过列表（全部退出码 `0`）

| 类别 | 校验脚本 | 退出码 | 说明 |
| --- | --- | ---: | --- |
| Wave 6 专项综合 | `ops/test-wave6-proactive-config-and-slide.cjs` | 0 | 216 策略矩阵、客户端计时、动态冷却、两阶段回顾与导出、真实 HTTP 及 Chrome 75s `slide` 停留触发、介入面板与管理详情无 `null` |
| 配置与策略内核 | `ops/test-learner-configuration-contract.js` | 0 | 216 种配置组合保存、理由绑定、兼容与策略分流 |
| 配置与策略内核 | `ops/test-classroom-opportunities.js` | 0 | 6 课真实任务、误差分流、反复抑制与授权撤销 |
| 配置与策略内核 | `ops/test-intervention-resolution.cjs` | 0 | 拒绝/直cue关闭/导航/稍后动态冷却与回执 |
| 配置与策略内核 | `ops/test-proactive-learning.js` | 0 | 前端主动学习状态机规则 |
| 配置与策略内核 | `ops/test-quiet-dwell-reachability.js` | 0 | `quiet_dwell` 需求证据与自然边界可达性 |
| 配置与策略内核 | `ops/test-proactive-policy.js` | 0 | 策略门控、保护期静默与降频 |
| 助教对话与引导 | `ops/test-interactive-stage-guidance.cjs` | 0 | 84 种阶段/深浅组合、16 必做原生阶段 + 核心比较/核验 |
| 助教对话与引导 | `ops/test-knowledge-assistant-ui.js` | 0 | 助教界面状态与交互逻辑 |
| 助教对话与引导 | `ops/test-assistant-fallback-followup.cjs` | 0 | 课程回退跟进与独立检查分离 |
| 助教对话与引导 | `ops/test-assistant-grounding.js` | 0 | 图形澄清与证据边界护栏 |
| 实验测量与导出 | `ops/test-measures-r26.cjs` | 0 | 量表契约与历史协议版本隔离 |
| 实验测量与导出 | `ops/test-three-arm-withdrawal-review-r45.cjs` | 0 | 退出审计与历史回顾计时冻结 |
| 实验测量与导出 | `ops/test-three-arm-history-freeze.js` | 0 | 逐轮曝光、独立成绩关联与版本冻结 |
| 实验测量与导出 | `ops/test-proactive-analysis.js` | 0 | 实验统计回归分析与防误算守卫 |
| 实验测量与导出 | `ops/test-research-analysis-export.js` | 0 | 研究导出CSV/分项与隐私脱敏 |
| 浏览器 UI 专项 | `ops/test-support-guidance-compact.cjs` | 0 | 帮助去重、D3/D4/D5/D6 与 390px 窄屏 |
| 浏览器 UI 专项 | `ops/test-study-agent-ui-r41.cjs` | 0 | 按轮授权、拒绝对话、并排/侧栏与检查保护 |
| 浏览器 UI 专项 | `ops/test-support-inline-flow-r42.cjs` | 0 | 任务旁锚点、幂等重试与独立检查聚焦 |
| 浏览器 UI 专项 | `ops/test-support-state-r11-browser.js` | 0 | 真 SQL 状态持久恢复与切题/切号隔离 |
| 浏览器端到端 | `ops/test-assistant-fullscreen-scroll.js` | 0 | 示例问题、巩固操作、全屏激活与滚动稳定 |
| 浏览器端到端 | `ops/test-zhidi-dialogue-responsive.cjs` | 0 | 1440/1200/390/320 多视口排版与发送可达性 |
| 浏览器端到端 | `ops/test-intervention-panel-replies.cjs` | 0 | 19 场景预设点击即时发问、等待与回复可见（mock 模式） |
| 浏览器端到端 | `ops/test-three-arm-browser.js` | 0 | A/B/C 三组入组、前测、门禁、6 课原版互动、两次回顾、后测与结束问卷全通关 |
| 接口/安全/审阅 | `ops/test-static-security.js` | 0 | 静态资源、路径隔离与匿名限制 |
| 接口/安全/审阅 | `ops/test-proactive-study-api.js` | 0 | 完整三组实验流程 API、配对回顾与导出 |
| 接口/安全/审阅 | `ops/test-three-arm-study.js` | 0 | 三组生命周期、72h 延迟与评分接口 |
| 接口/安全/审阅 | `ops/test-admin-layout-browser.js` | 0 | 管理后台大数据量桌面与移动端排版 |
| 接口/安全/审阅 | `ops/test-flow-test.js` | 0 | 11 章 288 资源与 `/flow-test` 浏览器核对 |

> 注：以上 29 项脚本均在最终构建 `bcf1eef4afc9b700107d` 后独立重跑并实测退出码 `0`（其中涉及本地浏览器的端点校验使用本地可控 `mock` 模型确保零波动）；实网模型抽检另已在构建同源版本中通过既定实时回归。所有临时工作目录（`.wave6-work`、`data/rehearsal/temp-*`）与临时端口已全部清理，`research/`、`迁移数据/` 与既有 `.db` 数据零修改。
