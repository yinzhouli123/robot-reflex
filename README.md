# Robot Reflex 反射弧

**机器人概念直觉训练**

把工程原理，练成条件反射。

[开始今日训练](https://yinzhouli123.github.io/robot-reflex/) · [探索](https://yinzhouli123.github.io/robot-reflex/#explore) · [学习记录](https://yinzhouli123.github.io/robot-reflex/#records)

夹爪换了，没人推也起拖。你先查负载估计、噪声，还是控制器？从[这个问题](https://yinzhouli123.github.io/robot-reflex/#domains/S03)开始，先做判断，再对照证据，沿着路径补齐需要的概念。

## 手机试用

1. 首次联网打开[试用页](https://yinzhouli123.github.io/robot-reflex/)，等题目和插图加载完。可在 [iPhone 的 Safari](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios) 或 [Android 的 Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=zh-Hans) 中添加到主屏幕。
2. 如果打算从主屏幕使用，请先从图标联网打开一次，等「探索」底部出现「已可离线使用」，再断网重开确认。内置题目、概念图解、知识清单和实验可离线使用。外部参考资料需要网络。
3. **进度只保存在正在使用的浏览器或主屏幕应用中**。建议固定一个入口，避免无痕模式。换浏览器、设备或网址不会自动带走记录。清除网站数据会删除进度和自行导入的条目。无需登录。

## 选一种练法

| 想做什么 | 从哪里开始 |
| --- | --- |
| 先弄懂一个概念 | 在[探索](https://yinzhouli123.github.io/robot-reflex/#explore)里搜索 263 篇机器人讲解和 104 篇 AI 辅助工程讲解。探索页会记住上次阅读的文章。搜索「图解」或打开任意一篇[图解](https://yinzhouli123.github.io/robot-reflex/#library/gmo)，可在文末切换全部 8 篇图解。旧手册链接仍然可用。 |
| 通勤练几题 | [今日](https://yinzhouli123.github.io/robot-reflex/#today)每天最多 10 题，目标约 3 分钟。选错可查看依据和下一步验证。 |
| 正在处理具体问题 | 「探索 → [全部场景](https://yinzhouli123.github.io/robot-reflex/#books)」列出 13 本场景词本，也可以按 9 个问题查找 45 篇讲解。现场题练判断，知识点做自测，综合题换条件验证理解。相同概念共用记录。 |
| 把知识点串成系统 | [机器人系统工程](https://yinzhouli123.github.io/robot-reflex/#domains)按本体与运动、感知与定位、规划与控制、操作与交互、具身智能、系统工程六个方向展开，保留 20 个模块、195 个知识点、[26 条学习路径](https://yinzhouli123.github.io/robot-reflex/#domains/routes)、[8 个综合任务](https://yinzhouli123.github.io/robot-reflex/#domains/tasks)和 42 道综合题。每个知识点都可先读讲解、展开算例，再按需自测。也可以下载[含完整讲解的机器人清单](Robotics-Systems-Engineering-Knowledge-Map.md)。 |
| 对照 AI 辅助开发流程 | [AI 辅助工程](https://yinzhouli123.github.io/robot-reflex/#ai)可按 10 个模块查阅 104 篇讲解。先看[大语言模型](https://yinzhouli123.github.io/robot-reflex/#ai/001)怎么帮你读驱动，再看[任务编排](https://yinzhouli123.github.io/robot-reflex/#ai/048)如何避免漏验。自测可选，阅读不改变成绩。[离线阅读版](AI-Assisted-Engineering-Knowledge-Map.md)。 |
| 复盘掌握情况 | [学习记录](https://yinzhouli123.github.io/robot-reflex/#records)内有[错题本](https://yinzhouli123.github.io/robot-reflex/#wrong)、[学习线](https://yinzhouli123.github.io/robot-reflex/#map)和已移出的概念。学习线按 21 个分支组织，现场判断和反向类比最近一次均答对即可点亮，到期后提示复习。 |
| 动手验证 | 试试[双连杆可达范围](https://yinzhouli123.github.io/robot-reflex/lab.html)或[沿同一路径安排快慢](https://yinzhouli123.github.io/robot-reflex/toppra.html)。后者用简化的一维速度和加速度约束说明时间分配。 |

## 术语与用法

68 张训练卡中，42 张保留双语术语，26 张按工程惯用写法练用途。例如 `state_interface` 练怎样判断反馈是否到位，迟滞练如何选一对能排除噪声又不漏掉轻推的阈值。直接搜索中文、英文、缩写或场景。每张卡包含生活类比、机器人场景、机制与边界。算例和阈值仅供学习。

## 日练与复习

首轮 10 题包含 4 道现场判断，另有场景迁移、反向类比、场景选词、判据选词、术语辨析、选词填空。后续轮换起点。用法卡遇到英文题位时改练现场判断，题型比例可随到期内容变化。桌面可用 A–D 或 1–4 选择，按 Enter 确认或继续。

- 先安排到期错题，再安排其他到期卡，剩余位置按知识线和分支交替加入新卡。答对的复习间隔依次为 1、3、7、14、30 天，答错次日复习，跨月、跨年按本地日历计算。
- 每日主局最多 10 题，完成后打卡。到期卡较多时，结果页可以继续复习。进入「本轮现场笔记」回顾验证建议，有英文交接描述时可批量复制。复制只写本机剪贴板，权限受限时选中文字供手动复制。
- 单题、分支和专项练习不占用日练题额。答错仍进入错题本。重刷相同题型答对可清除错题标记，保留次日复习安排。专项优先抽练习次数少的概念。
- 点「已会，不再抽题」可移出日练和混练。在「学习记录 → 已移出训练」中可随时恢复。进度、到期日期和错题记录不变，仍能主动点开词本和单题。

## 维护数据

- [words.json](words.json) 存训练卡，新增时使用稳定且唯一的 `id`。同一张卡可在多本[场景词本](books.json)中引用。
- [domains.json](domains.json) 存机器人自测条目。[robot-map.json](robot-map.json) 串联路径、整机任务与综合题。[ai-map.json](ai-map.json) 存 AI 目录和原始自测问题。[readings.mjs](readings.mjs) 按同一编号提供可独立阅读的正文。[ai-031.json](ai-031.json) 是共学示例。两份清单按领域和编号独立保存自评，自测与日练分开计分。
- 修改清单后运行 `node export-maps.mjs` 同步 Markdown。改动离线资源时，同步更新 `sw.js` 的资源表与缓存版本。

## 每周加卡

在「探索 → 训练卡 → 导入 JSON」选双语卡模板或用法卡模板。只粘贴公开或自构的例子，核对判据、来源、备选项和依据，预览后确认。可导入单个对象或数组。若要让卡片随项目版本分发，直接在 [words.json](words.json) 的数组里添加条目。无专属插图的条目自动采用通用插图。旧版九字段双语卡依然可用。

| 字段 | 填写方式 |
| --- | --- |
| id、line、branch | 稳定的英文编号、已有知识线和可选分支。同一条线内按分支自动分组。 |
| term_zh、term_en | 中文含义与专业英文名。用法卡可省略 term_en。 |
| usage | 可选。填写 label 与 purpose 后只练用法。label 写工具名、代码名或常用中文说法，purpose 写能做什么。 |
| training | 可选。填 decision，需有现场题。此卡跳过术语记忆和字面配对。field.pitfalls 可按选项顺序写出三个错因，正确项填空字符串。 |
| aliases | 可选的检索别名数组。优先匹配卡名和别名，识别大小写、空格、连字符和下划线。 |
| criterion、example、confusable | 写出「当…时，…避免…」的条件与后果、构造算例、易混判据。 |
| life_title、analogy、robot_title、cue | 生活场景标题、类比、机器人场景标题、供选项用的一句机器人行为。 |
| intuition、boundary | 两种场景共用的机制和类比失效的地方。 |
| field | 用法卡必填。question 和 given 写问题和条件。choices 放 4 个不同的短选项，answer 是从 0 开始的正确下标。why 解释判断依据，next 指向下一步验证，english 是可复制的工程描述，用法卡可省略英文。plot 可选，参考迟滞或抖动卡。 |
| reverse | 可选。给出新生活场景的 question 和可选的 given。choices 放 4 个带 text、why 的对象，answer 是从 0 开始的正确下标。 |
| source、added_at | 真实材料或「复述」，日期按 YYYY-MM-DD。 |

### 周报候选提示

从本期材料选最多 5 个反复出现、值得区分的概念，排除已有条目。优先写能通过读数、约束或实验验证的判断，标清来源。通用流程和代码标识用用法卡，默认不要求英文译名。用生活类比解释共同机制和边界。给一个可复现的机器人场景并写明下一步。换一个生活情境出反向题，四个选项各给依据。按 words.json 给候选数组，资料不够就跳过，等人工确认再导入。

## 本地启动与验证

无需构建。用静态服务器打开项目，直接双击 HTML 无法加载完整应用。

```sh
python3 -m http.server 8316 --bind 127.0.0.1
```

访问 [本地首页](http://127.0.0.1:8316/)。数据测试使用 Node.js 24。浏览器测试另外需要本机 Chrome 及 Playwright 的 WebKit。

```sh
node test.mjs
node export-maps.mjs --check
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install webkit
node test-mobile.cjs
node test-browser.cjs
node test-toppra.cjs
```

`test-mobile.cjs` 在临时端口模拟 Pages 子目录并关闭服务器验证离线重开。可用 `ROBOT_REFLEX_URL` 指定含末尾斜杠的已部署地址。所有测试使用隔离的浏览器存储。手机浏览器模拟无法替代真机安装和长时间使用验证。

[试用后再决定的事项](TODO.md)
