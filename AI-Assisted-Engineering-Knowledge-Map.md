# AI-Assisted Engineering Knowledge Map

AI 辅助工程 · v1.0 · 10 个模块 · 104 个选题

本清单按原共学目录整理。001–074 沿用原编号，075–104 为新增。每行保留原编号、英文名、中文名和正面问题，答案在共学后补充。调整模块时保留编号，合并或停用时记录旧号、去向和原因。

## 怎么用

可先学当前项目用得到的模块，其余按需查阅。勾选一项表示做过自测。编号用于跨版本对照。

| 模块 | 主题 | 数量 | 初始优先级 |
| --- | --- | ---: | --- |
| 01 | 理解 AI | 9 | 按需查 |
| 02 | 工具与能力扩展 | 11 | 按需查 |
| 03 | 需求与上下文管理 | 9 | 按需查 |
| 04 | 任务委派与范围控制 | 13 | 优先学 |
| 05 | AI 辅助开发工作流 | 15 | 优先学 |
| 06 | 审阅、验证与质量控制 | 12 | 优先学 |
| 07 | 个人工程能力沉淀 | 10 | 按需查 |
| 08 | CI/CD 与 DevOps | 11 | 优先学 |
| 09 | 容器与可复现性 | 7 | 优先学 |
| 10 | 机器人系统测试 | 7 | 优先学 |

## 从实际问题选卡

- **给 AI 一项模糊的本地保存需求**　031 持续目标 → 033 需求规格 → 036 非目标 → 035 范围控制 → 034 验收标准 → 041 停止条件
- **审查机器人取消运动的补丁**　057 不变量 → 059 边界测试 → 056 独立验证 → 058 回归测试 → 083 合入门槛
- **把回放测试放进 CI**　102 录包回放 → 099 集成测试 → 100 启动测试 → 092 镜像构建文件 → 084 GitHub 工作流 或 085 GitLab 流水线 → 089 构建产物管理
- **给另一个窗口交接**　025 上下文交接 → 079 需求遗漏 → 034 验收标准

## Roadmap 对照

图中 01 为 AI 辅助开发，03 为 CI/CD 与容器。图中编号和共学模块编号彼此独立，工具名只作为练习标签。

- **01 规格驱动、测试驱动、遗留代码重构**　042、043、098、076
- **01 Codex、Claude Code、VS Code**　用 010、013、015、018、020、030 对比相同任务的入口、权限和结果。工具名作为练习标签
- **03 自动化测试与合入门槛**　051、058、080、083、098–100
- **03 GitHub 与 GitHub Actions**　用 053、054、084 对照 PR 差异、检查报告和合入条件
- **03 Docker 与 Docker Compose**　091–093
- **03 可复现部署**　089、090、095–097、064

## 01 理解 AI

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 001 | LLM | 大语言模型 | AI 对陌生驱动的解释中，哪句需要查源码？ |
| 002 | Token | 词元 | 给定预算，保留哪些日志片段？ |
| 003 | Context Window | 上下文窗口 | 新增一份长日志后，哪些约束还在当前上下文里？ |
| 004 | Context Compaction | 上下文压缩 | 压缩后如何检查非目标是否遗失？ |
| 005 | Hallucination | 幻觉 | 如何核实 AI 推荐的 ROS 参数确实存在？ |
| 006 | Reasoning Effort | 推理强度 | 缺少现场数据时，加大推理投入能解决什么？ |
| 007 | Model Selection | 模型选择 | 用哪组真实任务比较不同模型？ |
| 008 | AI Agent | 智能体 | 一个调试 Agent 可以自主做哪些动作？ |
| 009 | Agent Loop | 智能体循环 | 一次测试失败后，下一步动作由什么决定？ |

## 02 工具与能力扩展

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 010 | CLI | 命令行 | 怎样用一条可复现命令读取 bag 摘要？ |
| 011 | Tool Calling | 工具调用 | 调用前如何核对参数和目标设备？ |
| 012 | MCP | 模型上下文协议 | 已有 CLI 时，引入 MCP 有什么实际收益？ |
| 013 | Skills | 技能 | 什么样的重复工作值得封装？ |
| 014 | Plugins | 插件 | 给 FAE 分发一套诊断能力需要打包什么？ |
| 015 | AGENTS.md | 项目指令 | 浏览器超时经验该放在哪一层？ |
| 016 | Hooks | 事件钩子 | 哪些检查应该由程序自动触发？ |
| 017 | Computer Use | 界面操作 | 浏览器提交中断后如何确认是否成功？ |
| 018 | Sandbox | 沙箱 | 运行测试时哪些目录允许写入？ |
| 019 | Approval Policy | 审批策略 | 哪些动作要等开发者批准？ |
| 020 | Execution Environment | 执行环境 | 云端和 Mac 搜到的技能为什么可能不同？ |

## 03 需求与上下文管理

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 021 | Prompt Engineering | 提示设计 | 如何描述一个可复现的故障？ |
| 022 | Context Engineering | 上下文工程 | 排查 QoS 时最少需要哪些材料？ |
| 023 | Context Pollution | 上下文污染 | 历史假设如何干扰新故障排查？ |
| 024 | Session Management | 会话管理 | 何时用侧聊，何时回到主窗口？ |
| 025 | Handoff | 上下文交接 | 怎样让下一窗口保留原有 74 项？ |
| 026 | Memory | 记忆 | 哪些长期偏好值得保留，哪些会过期？ |
| 027 | Progressive Disclosure | 渐进披露 | 先给目录还是直接加载整份手册？ |
| 028 | RAG | 检索增强生成 | 检索结果如何对应到当前软件版本？ |
| 029 | Codebase Exploration | 代码库探索 | 怎样从入口追到数据实际写入的位置？ |

## 04 任务委派与范围控制

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 030 | Plan Mode | 计划模式 | 动手前哪些决策必须先对齐？ |
| 031 | Goal | 持续目标 | AI 满足什么条件才算完成，遇到什么应暂停？ |
| 032 | Task Decomposition | 任务拆解 | 本地保存如何拆成独立可验收的小步？ |
| 033 | Specification | 需求规格 | “保存在本端”还缺哪些行为约定？ |
| 034 | Acceptance Criteria | 验收标准 | 断网后用什么证据证明保存成功？ |
| 035 | Scope Control | 范围控制 | 第四个仓库出现时谁决定是否扩展？ |
| 036 | Non-goals | 非目标 | 此次明确不做哪些功能？ |
| 037 | YAGNI | 避免过早开发 | 远程分析有当前需求支撑吗？ |
| 038 | Minimal Diff | 最小改动 | 哪些修改可以移出本次 MR？ |
| 039 | Decision Boundary | 决策边界 | AI 可以自行决定存储格式吗？ |
| 040 | Human-in-the-loop | 人工介入 | 哪个节点需要人确认才能继续？ |
| 041 | Stop Conditions | 停止条件 | 连续修复没有产生新证据时怎么办？ |
| 079 | Requirement Loss | 需求遗漏 | 如何发现新版方案悄悄丢掉旧需求？ |

## 05 AI 辅助开发工作流

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 042 | Spec-Driven Development | 规格驱动开发 | 如何将一条规格追踪到测试和实现？ |
| 043 | TDD | 测试驱动开发 | 先写哪个会失败的最小测试？ |
| 044 | Vertical Slice | 纵向切片 | 最小可运行的数据保存路径是什么？ |
| 045 | Git Worktree | 并行工作树 | 如何隔离两个修复分支的文件？ |
| 046 | Subagent | 子智能体 | 独立审查者需要哪些上下文？ |
| 047 | Multi-Agent | 多智能体 | 增加一个 Agent 如何带来独立证据？ |
| 048 | Orchestration | 任务编排 | Orca 审阅退回后由谁重新验收？ |
| 049 | Parallel Execution | 并行执行 | 两个任务是否会写入相同文件或设备？ |
| 050 | Iterative Repair Loop | 迭代修复 | 如何判断每轮修复是否接近目标？ |
| 051 | CI/CD Integration | 流水线集成 | AI 生成的补丁应通过哪些现有检查？ |
| 052 | Automation | 自动化 | 哪些重复检查值得定时或按事件触发？ |
| 075 | Behavior-Driven Development | 行为驱动开发 | 如何用给定、当、那么描述掉线行为？ |
| 076 | Legacy Code Refactoring | 遗留代码重构 | 改结构前如何记录并保护现有行为？ |
| 077 | AI-Assisted Debugging | AI 辅助调试 | 如何让 AI 先提出能被实验推翻的假设？ |
| 078 | Multi-repo Development | 多仓库协同 | 跨仓库修改的依赖顺序和兼容窗口是什么？ |

## 06 审阅、验证与质量控制

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 053 | Code Review | 代码审阅 | 不了解该模块时如何找到高风险假设？ |
| 054 | Diff Review | 差异审阅 | 哪一行改变了原有对外行为？ |
| 055 | Evidence-Based Verification | 基于证据的验证 | bag 有数据，能证明目标回调收到了吗？ |
| 056 | Independent Verification | 独立验证 | 如何避免测试和实现共享同一个错误假设？ |
| 057 | Invariants | 不变量 | 取消运动时哪些量必须保持在允许范围内？ |
| 058 | Regression Testing | 回归测试 | 历史故障能否在旧版本稳定复现？ |
| 059 | Boundary Testing | 边界测试 | 容量上限前后各一条日志会怎样？ |
| 060 | Fault Injection | 故障注入 | 如何在隔离环境模拟磁盘写满？ |
| 061 | Observability | 可观测性 | 如何定位消息在哪一跳消失？ |
| 062 | Root Cause Analysis | 根因分析 | 哪项实验可以区分两个竞争假设？ |
| 063 | Evals | 智能体评测 | 如何比较两版 Skill 的漏检率？ |
| 064 | Rollback | 回滚 | 撤回补丁后如何确认系统恢复？ |

## 07 个人工程能力沉淀

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 065 | Skill Design | 技能设计 | 诊断技能的输入、输出和退出条件是什么？ |
| 066 | Skill Triggering | 技能触发 | 两个技能会在哪些任务上同时匹配？ |
| 067 | Skill Evaluation | 技能验证 | 怎样用反例检测技能误触发？ |
| 068 | Instruction Hygiene | 指令维护 | 删掉旧超时规则前怎样复测？ |
| 069 | Guardrails | 强制约束 | 如何让越界写入被程序拦截？ |
| 070 | Prompt Injection | 提示注入 | 日志内的恶意指令该如何处理？ |
| 071 | Least Privilege | 最小权限 | FAE 只读诊断需要哪些实际权限？ |
| 072 | Postmortem | 事后复盘 | 为什么一个需求最后改了五个仓库？ |
| 073 | Knowledge Distillation | 经验提炼 | 怎样从一次复盘提取可跨项目使用的规则？ |
| 074 | Workflow Optimization | 工作流优化 | 节约的开发时间是否被审阅成本抵消？ |

## 08 CI/CD 与 DevOps

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 080 | Continuous Integration | 持续集成 | 每次提交要自动构建和检查什么？ |
| 081 | Continuous Delivery | 持续交付 | 怎样证明当前版本随时可以发布？ |
| 082 | Continuous Deployment | 持续部署 | 哪些环境允许通过检查后自动部署？ |
| 083 | Merge Gates | 合入门槛 | 哪些失败必须阻止合入？ |
| 084 | GitHub Actions | GitHub 工作流 | 如何在 PR 上运行测试并保存报告？ |
| 085 | GitLab CI | GitLab 流水线 | 如何把同一检查接入 MR？ |
| 086 | Static Analysis | 静态分析 | 哪些 C++ 问题适合交给 clang-tidy？ |
| 087 | Sanitizers | 运行时错误检测 | 怀疑越界和数据竞争时分别用什么工具？ |
| 088 | Code Coverage | 代码覆盖率 | 执行了取消分支，测试就能发现跳变吗？ |
| 089 | Artifact Management | 构建产物管理 | 如何从测试报告定位二进制与提交？ |
| 090 | Deployment | 部署验证 | 上线后如何确认实际运行的是目标版本？ |

## 09 容器与可复现性

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 091 | Docker | 容器与镜像 | 在哪些条件下容器能复用开发环境？ |
| 092 | Dockerfile | 镜像构建文件 | 构建依赖和运行依赖如何分离？ |
| 093 | Docker Compose | 多容器编排 | 如何让模拟节点和记录服务协同启动？ |
| 094 | Dev Containers | 开发容器 | 团队成员需要共享哪些编译与调试设置？ |
| 095 | Dependency Management | 依赖管理 | 如何用 rosdep 和 vcs 记录依赖来源与版本？ |
| 096 | Reproducible Builds | 可复现构建 | 同一源码重复构建，如何比较产物？ |
| 097 | Reproducible Deployments | 可复现部署 | 除镜像外，还要固定哪些配置和启动参数？ |

## 10 机器人系统测试

| ID | Concept | 中文 | 卡片正面 · 自测 |
| --- | --- | --- | --- |
| 098 | Unit Testing | 单元测试 | 如何用 GoogleTest 或 pytest 单独验证转换逻辑？ |
| 099 | Integration Testing | 集成测试 | 如何验证两个节点之间真的传递了预期消息？ |
| 100 | Launch Testing | 启动测试 | 如何用 launch_testing 检查启动和退出？ |
| 101 | Mock / Stub / Fake | 测试替身 | 隔离硬件时，需要返回数据、模拟状态还是核对调用？ |
| 102 | Bag Replay | 录包回放 | 如何控制回放时间并验证下游结果？ |
| 103 | SIL | 软件在环 | 仿真闭环能验证哪些控制行为？ |
| 104 | HIL | 硬件在环 | 哪些时序问题需要真实控制硬件参与？ |

## 样卡 031 · Goal · 持续目标

你让 AI 给一款调试工具增加断网本地保存。计划只涉及三个仓库。AI 发现第四个仓库的公共接口能让设计更统一，但现有方案已通过本地保存测试。你会在 Goal 里写下怎样的一句话，让 AI 到这里知道该继续还是暂停？

关联 034、035、041。先写自己的判断，再与共学伙伴讨论依据、反例和可验证的证据。背面待补充。模板见 [ai-031.json](ai-031.json)。

## 自评与记录

未评估和 L0 分开记录。L0 未接触，L1 能解释，L2 能使用，L3 能判断，L4 能设计，L5 能沉淀为可复用实践。个人回答和等级只保存在当前浏览器，这份清单不包含学习记录。

## 资料入口

- 041、050　[OpenAI · 迭代修复循环](https://developers.openai.com/cookbook/examples/codex/build_iterative_repair_loops_with_codex)
- 053、054　[OpenAI · 自定义审查规则](https://developers.openai.com/blog/custom-code-review-rules-for-codex)
- 053、054　[Orca · 逐行审阅](https://orca.dev/docs/recipes/review-ai-diff)
- 012、048　[Orca · MCP](https://orca.dev/docs/agents/mcp-servers)
- 012、048　[Orca · 编排](https://orca.dev/docs/cli/orchestration)
- 055、057、058　[ros2_controllers PR 2587](https://github.com/ros-controls/ros2_controllers/pull/2587)
- 055、057、058　[ros2-detective 演示](https://github.com/Prer1n1/ros2-detective)
