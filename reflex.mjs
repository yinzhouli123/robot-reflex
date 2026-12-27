import { esc, measure } from "./lesson-ui.mjs";
import { figure } from "./figures.mjs";
import { readings } from "./readings.mjs";

const concepts = new Map(readings.map((x) => [x.id, x]));
const labels = new Map([
  ["gmo", "GMO"],
  ["toppra", "TOPPRA"],
  ["continuous-collision", "CCD"],
  ["R001", "DOF"],
  ["031", "Goal"],
  ["043", "TDD"],
]);
const aliases = new Map([
  [
    "gmo",
    [
      "动量观测器",
      "外力矩估计",
      "怎么估计外力矩",
      "没有力传感器怎么知道有人推",
    ],
  ],
  [
    "toppra",
    ["路径时间参数化", "转弯超速", "转弯时超速", "时间最优路径参数化"],
  ],
  ["continuous-collision", ["端点没撞", "两端没撞", "中间碰撞", "漏检薄挡板"]],
  ["hysteresis", ["滞回", "起拖线", "回锁线", "来回切换"]],
  ["003", ["上下文", "上下文长度", "长日志", "AI忘了约定"]],
  ["031", ["持续任务", "什么时候停", "AI一直改代码"]],
  ["043", ["测试先行", "test driven development"]],
  ["R001", ["自由度", "杯子端不平"]],
]);
const norm = (text) => text.toLowerCase().replace(/[\s\p{P}]+/gu, "");
const index = new Map();
for (const c of readings)
  for (const term of [
    c.term_zh,
    c.term_en,
    c.short,
    c.name,
    c.priorQuestion,
    c.question,
    labels.get(c.id),
    ...(aliases.get(c.id) || []),
  ])
    if (term && !index.has(norm(term))) index.set(norm(term), c.id);

const caseTitle = "换了夹爪，没人推也起拖？";
const related = new Set(
  [
    caseTitle,
    "换夹爪后手臂自己动",
    "换了夹爪手臂自己动",
    "换夹爪后没人推也起拖",
    "换了夹爪后没人推也起拖",
    "换了夹爪后机械臂自己动了",
    "没人推也会动",
    "没人推也起拖",
    "没人推手臂自己动了",
    "手臂自己动",
    "换夹爪后误触发",
    "换了夹爪后手臂自己动",
    "换了夹爪后没人推也动",
    "手臂为什么自己动了",
  ].map(norm),
);

export function matchReading(query) {
  const key = norm(query);
  if (related.has(key)) return "S03";
  return index.get(key);
}
export function readingRoute(c) {
  if (c.domain === "AI 辅助工程") return "ai/" + c.id;
  return (/^R\d{3}$/.test(c.id) ? "domains/" : "library/") + c.id;
}
export function readingLink(id) {
  if (id === "S03")
    return `<button class="read-jump" data-nav="domains/S03">
    <small>相关案例 · 零力拖动</small><b>${caseTitle}</b>
    <span>先看触发的是速度还是力矩残差，再判断该查哪条记录。</span></button>`;
  const c = concepts.get(id);
  if (!c) return "";
  const route = readingRoute(c);
  return `<button class="read-jump${route.startsWith("library/") ? "" : " map-topic"}" data-nav="${route}">
    <small>${esc(c.module)} · 概念讲解</small><b>${esc(c.question)}</b><span>${esc(title(c))}</span></button>`;
}
function title(c) {
  const badge = labels.get(c.id);
  return (badge ? badge + "　" : "") + c.term_zh;
}
export function collisionEntry() {
  return `<button class="read-start" data-nav="library/continuous-collision">
    <span><small>碰撞检测</small><b>两个端点都没撞，中间呢？</b></span>
    <span>看例子 <span aria-hidden="true">↗</span></span>
  </button>`;
}
const marks = {
  idea: '<path d="M9 18h6m-5 3h4M8.8 15.5C8.8 13 5.5 12 5.5 8.3a6.5 6.5 0 0 1 13 0c0 3.7-3.3 4.7-3.3 7.2Z"/><path d="m10 9 2 2 2-2m-2 2v4"/>',
  caution:
    '<path d="M10.6 4a1.6 1.6 0 0 1 2.8 0l8 14.2a1.6 1.6 0 0 1-1.4 2.4H4a1.6 1.6 0 0 1-1.4-2.4Z"/><path d="M12 9v4.4m0 3v.1"/>',
};
const mark = (kind) =>
  `<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${marks[kind]}</svg>`;
const sourceLinks = {
  R184: [["SciPy · 姿态插值", "https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.transform.Slerp.html"]],
  R085: [["SciPy · 欧拉角与万向锁", "https://docs.scipy.org/doc/scipy/reference/generated/scipy.spatial.transform.Rotation.as_euler.html"]],
  R046: [["关节力矩与末端力 · Modern Robotics", "https://modernrobotics.northwestern.edu/nu-gm-book-resource/5-2-statics-of-open-chains/"]],
  R043: [["减速器和折算惯量 · Modern Robotics", "https://modernrobotics.northwestern.edu/nu-gm-book-resource/8-9-actuation-gearing-and-friction/"]],
  "interface-claim": [["ros2_control · 接口占用", "https://control.ros.org/rolling/doc/api/classhardware__interface_1_1ResourceManager.html"]],
  "bind-mount": [["Docker · 绑定挂载", "https://docs.docker.com/engine/storage/bind-mounts/"]],
  "build-context": [["Docker · 构建上下文", "https://docs.docker.com/build/concepts/context/"]],
  "012": [["MCP · 工具发现与调用", "https://modelcontextprotocol.io/specification/2025-06-18/server/tools"]],
  "045": [["Git · 工作树共享哪些内容", "https://git-scm.com/docs/git-worktree"]],
  "070": [["OWASP · 提示注入与防护", "https://genai.owasp.org/llmrisk/llm01-prompt-injection/"]],
  "081": [["持续交付与持续部署 · Martin Fowler", "https://martinfowler.com/bliki/ContinuousDelivery.html"]],
  "082": [["持续交付与持续部署 · Martin Fowler", "https://martinfowler.com/bliki/ContinuousDelivery.html"]],
  "084": [["GitHub Actions · 失败时执行的条件", "https://docs.github.com/en/actions/reference/workflows-and-actions/expressions#failure"]],
  "085": [["GitLab · 避免重复触发流水线", "https://docs.gitlab.com/ci/jobs/job_rules/#avoid-duplicate-pipelines"]],
  "087": [
    ["Clang · AddressSanitizer", "https://clang.llvm.org/docs/AddressSanitizer.html"],
    ["Clang · ThreadSanitizer", "https://clang.llvm.org/docs/ThreadSanitizer.html"],
  ],
  "092": [["Docker · 多阶段构建", "https://docs.docker.com/build/building/multi-stage/"]],
  "093": [["Docker Compose · 启动顺序与健康检查", "https://docs.docker.com/compose/how-tos/startup-order/"]],
  "095": [["vcstool · 记录具体提交", "https://github.com/dirk-thomas/vcstool"]],
  "096": [["Reproducible Builds · 可复现构建的条件", "https://reproducible-builds.org/docs/definition/"]],
  "100": [["ROS 2 · 运行时与退出后测试", "https://github.com/ros2/launch/blob/rolling/launch_testing/README.md"]],
  leso: [
    [
      "二阶系统的扰动估计 · MathWorks",
      "https://www.mathworks.com/help/slcontrol/ug/active-disturbance-rejection-control.html",
    ],
  ],
  fcl: [
    [
      "距离、相交与连续查询 · FCL",
      "https://github.com/flexible-collision-library/fcl",
    ],
  ],
  "action-chunking": [["ACT · 原论文", "https://arxiv.org/abs/2304.13705"]],
  singularity: [
    [
      "机械臂奇异位形 · Modern Robotics",
      "https://modernrobotics.northwestern.edu/nu-gm-book-resource/5-3-singularities/",
    ],
  ],
  "028": [["检索增强生成 · 原论文", "https://arxiv.org/abs/2005.11401"]],
  "continuous-collision": [
    [
      "连续检测与距离查询 · FCL",
      "https://github.com/flexible-collision-library/fcl",
    ],
  ],
  R001: [
    [
      "平面两杆的逆运动学 · Modern Robotics",
      "https://modernrobotics.northwestern.edu/nu-gm-book-resource/inverse-kinematics-of-open-chains/",
    ],
  ],
  "003": [
    ["长上下文里的信息位置 · 研究论文", "https://arxiv.org/abs/2307.03172"],
  ],
  "043": [
    [
      "测试驱动开发 · Martin Fowler",
      "https://martinfowler.com/bliki/TestDrivenDevelopment.html",
    ],
  ],
  gmo: [
    [
      "动量观测器的构造 · 论文第 3 节",
      "https://diag.uniroma1.it/~labrob/pub/papers/ICRA03_FDI.pdf",
    ],
    [
      "摩擦和扰动的影响 · 研究论文",
      "https://www.mdpi.com/1424-8220/20/15/4187",
    ],
  ],
  toppra: [
    ["可达性分析 · 原论文", "https://arxiv.org/abs/1707.07239"],
    ["输入与约束 · TOPPRA 代码", "https://github.com/hungpham2511/toppra"],
  ],
};
const supplemental = {
  gmo: ["换了夹爪，没人推也起拖？", "domains/S03"],
  toppra: ["试一试，滑台走 60 cm 最快几秒？", "toppra.html"],
};
function relatedReading(id, mode) {
  const rel = supplemental[id];
  if (!rel) return "";
  const [label, to] = rel;
  const local = mode === "book";
  const link = to.endsWith(".html");
  if (link && local) return "";
  const body = esc(label) + '<span aria-hidden="true">→</span>';
  return link || local
    ? `<a class="read-case" href="${local ? "#S03" : to}">${body}</a>`
    : `<button class="read-case" data-nav="${to}">${body}</button>`;
}
export function explain(id, mode = "app") {
  const c = concepts.get(id);
  if (!c) return "";
  const sources = sourceLinks[id] || [];
  return `<section class="reading" data-reading="${esc(id)}">
    <div class="read-name"><b>${esc(c.short)}</b><span>${esc(c.name)}</span></div>
    <h1>${esc(c.question)}</h1>
    <p class="read-lead">${measure(c.lead)}</p>
    ${figure(c)}
    <div class="insight-box">
      ${mark("idea")}<div><h2>${esc(c.point)}</h2><p>${measure(c.explanation)}</p></div>
    </div>
    <div class="limit-line">${mark("caution")}<div><h2>${esc(c.caution)}</h2><p>${measure(c.limit)}</p></div></div>
    <div class="read-folds">
      <details class="read-more"><summary><span>${measure(c.more)}</span></summary>
        ${c.detail ? `<p>${measure(c.detail)}</p>` : ""}<p>${measure(c.how)}</p>
      </details>
      ${relatedReading(id, mode)}
      ${
        sources.length
          ? `<details class="read-more read-source"><summary>${id === "toppra" ? "算法论文与代码" : id === "gmo" ? "原理与参考论文" : "延伸阅读"}</summary>
         <p>${esc(c.term_zh)} · <span lang="en">${esc(c.term_en)}</span></p>
         ${sources.map(([title, url]) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`).join("")}</details>`
          : ""
      }
    </div>
  </section>`;
}

export const bandsClue = `<p>图里量的是关节速率。超过<b>起拖线</b>，手臂开始跟手。低于<b>回锁线</b>，手臂重新锁住。</p>`;

export const caseEvidence = `<details class="read-evidence">
  <summary>直接看排查依据</summary>
  <div class="case-text">
    <h2>哪条信号触发了拖动？</h2>
    <p>先查触发瞬间的日志。若开关看的是关节速率，先对齐编码器计数和采样时间，查速度尖峰。下面的例子用的是力矩残差。</p>
    <h2>换了同样重的夹爪，哪里变了？</h2>
    <p>质心离手腕更远，同样的重量也可能产生更大的力矩。拿同一批无人接触、静止在不同姿态的记录，只改模型里的质心位置，离线重算。</p>
    <p class="pivot">若随水平力臂变化的那部分残差明显减小，说明负载参数能解释一部分偏差。若变化很小，就要继续查摩擦或力矩测量偏差。</p>
    <h2>把门槛抬高就够了吗？</h2>
    <p>把同一关节的残差绝对值除以同一个参考力矩，得到无量纲的比较值。无人接触时能到 0.07，轻推时却可能只有 0.05。</p>
    <p>假设超过门槛才触发。要拒绝 0.07，门槛就得至少是 0.07，要检出 0.05 又得低于 0.05。下一步比较信号持续时间，或找独立的接触证据。</p>
    <button class="read-case" data-nav="library/gmo"><small>看原理</small>GMO 怎么估计额外力矩？<span aria-hidden="true">→</span></button>
  </div>
</details>`;
