import { readFileSync, writeFileSync } from "node:fs";
import { makeMap } from "./knowledge.mjs";
import { readingSources } from "./reflex.mjs";

const read = (file) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const ai = makeMap(read("ai-map.json")),
  robot = makeMap(read("robot-map.json"), read("domains.json"));
const labels = new Map(
  read("words.json").map((w) => [w.id, w.usage?.label || w.term_zh]),
);
function exportMap(plan) {
  const isAI = plan === ai;
  const out = [
    `# ${plan.original}`,
    "",
    `${plan.title} · ${plan.edition} · ${plan.modules.length} 个模块 · ${plan.parts.size} 个${isAI ? "概念" : "知识点"}`,
    "",
    isAI
      ? "每一篇都从一个工程问题开始。可以先看简短讲解，再用例子验证。编号沿用原清单，查阅不需要先作答。"
      : "每个知识点都从一个工程问题出发，说明原理、适用边界和验证方法。可以先读讲解，再用原题自测。R 编号固定，不随分组或优先级变化。",
    "",
    "## 怎么用",
    "",
    "可先学当前项目用得到的模块，其余按需查阅。勾选一项表示做过自测。编号用于跨版本对照。",
    "",
    ...(!isAI
      ? [
          "### 按方向查找",
          "",
          ...[...new Set(plan.modules.map((m) => m.area))].map((area) =>
            `- **${area}**　${plan.modules.filter((m) => m.area === area).map((m) => m.title).join("、")}`,
          ),
          "",
        ]
      : []),
    "| 模块 | 主题 | 数量 | 初始优先级 |",
    "| --- | --- | ---: | --- |",
    ...plan.modules.map(
      (m) =>
        `| ${m.number || m.id} | ${m.title} | ${m.items.length} | ${m.priority === "P0" ? "优先学" : "按需查"} |`,
    ),
    "",
    isAI ? "## 从实际问题开始" : "## 从实际问题开始",
    "",
  ];

  if (!isAI) {
    for (const project of plan.projects) {
      out.push(`### ${project.title}`, "", project.scene, "");
      for (const [i, stage] of project.stages.entries()) {
        const path = plan.paths.find((p) => p.id === stage.path);
        out.push(`${i + 1}. **${path.label}**　${path.title} ${stage.why}`);
      }
      out.push("", `**交付练习**　${project.artifact}`, "", project.verify, "");
    }
    out.push("## 学习路径", "");
  }
  for (const path of plan.paths) {
    if (!isAI) {
      out.push(`### ${path.title}`, "", path.output, "");
      path.ids.forEach((id, i) =>
        out.push(
          `${i + 1}. ${id} **${plan.parts.get(id).item.term_zh}**　${path.links[i]}`,
        ),
      );
      out.push("", `**自测**　${path.check.question}`, "");
      continue;
    }
    const steps = path.ids
      .map(
        (id, i) =>
          `${i ? (path.either?.[1] === id ? " 或 " : " → ") : ""}${id} ${plan.parts.get(id).item.term_zh}`,
      )
      .join("");
    out.push(`- **${path.title}**　${steps}`);
  }
  if (plan.crosswalk)
    out.push(
      "",
      "## Roadmap 对照",
      "",
      "图中 01 为 AI 辅助开发，03 为 CI/CD 与容器。图中编号和共学模块编号彼此独立，工具名只作为练习标签。",
      "",
      ...plan.crosswalk.map(([title, text]) => `- **${title}**　${text}`),
    );
  for (const mod of plan.modules) {
    out.push(
      "",
      `## ${mod.number || mod.id} ${mod.title}`,
      "",
      ...(mod.question ? [mod.question, ""] : []),
    );
    if (isAI) {
      for (const item of mod.items) {
        const r = item.reading;
        if (!r) throw Error("缺少 AI 讲解 " + item.id);
        out.push(
          `### ${item.id} ${item.term_zh} · ${item.display_en || item.term_en}`,
          "",
          `**${r.question}**`,
          "",
          r.lead,
          "",
          `**${r.point}**　${r.explanation}`,
          "",
          `**${r.caution}**　${r.limit}`,
          "",
          `**${r.more}**　${[r.detail, r.how].filter(Boolean).join("")}`,
          "",
          `自测　${item.practice || item.front}`,
          "",
        );
      }
      out.pop();
    } else {
      out.push(
        "| ID | Concept | 中文 | 卡片正面 · 自测 |",
        "| --- | --- | --- | --- |",
        ...mod.items.map(
          (item) =>
            `| ${item.id} | ${item.term_en} | ${item.term_zh} | ${item.front} |`,
        ),
      );
    }
  }
  if (isAI) {
    const pilot = plan.parts.get("031").item;
    out.push(
      "",
      "## 延伸练习 · 持续目标",
      "",
      pilot.scenario,
      "",
      `关联 ${pilot.related.join("、")}。可以用自己的话写下完成条件和暂停条件。个人补充模板见 [ai-031.json](ai-031.json)。`,
    );
  } else {
    out.push(
      "",
      "## 概念讲解与自测",
      "",
      "下列场景为学习用构造算例，适合纸面推演或仿真。",
    );
    for (const { item } of plan.parts.values()) {
      const r = item.reading;
      if (!r) throw Error("缺少机器人讲解 " + item.id);
      out.push(
        "",
        `### ${item.id} ${item.term_zh} · ${item.term_en}`,
        "",
        `**${r.question}**`,
        "",
        r.lead,
        "",
        `**${r.point}**　${r.explanation}`,
        "",
        `**${r.caution}**　${r.limit}`,
        "",
        `**${r.more}**　${[r.detail, r.how].filter(Boolean).join("")}`,
        "",
        `**自测**　${item.front}`,
        "",
        `**参考判断**　${item.back.judgment}`,
        "",
        item.back.why,
        "",
        `- 试一试　${item.back.how}`,
        `- 自测标准　${item.back.criterion}`,
        `- 容易忽略　${item.back.pitfall}`,
        `- 深入方向　${item.back.deeper}`,
        `- 关联问题　${item.related.map((id) => id + " " + plan.parts.get(id).item.term_zh).join("、")}`,
        ...readingSources(item.id).map(([label, url]) => `- 延伸阅读　[${label}](${url})`),
        ...plan.resources
          .filter((r) => r.ids?.includes(item.id))
          .map((r) => `- 参考　[${r.title}](${r.url})`),
      );
      const linked = item.words.map((w) => labels.get(w)).filter(Boolean);
      if (linked.length) out.push(`- 可练习　${linked.join("、")}`);
    }
  }
  out.push(
    "",
    "## 自评与记录",
    "",
    "未评估和 L0 分开记录。L0 未接触，L1 能解释，L2 能使用，L3 能判断，L4 能设计，L5 能沉淀为可复用实践。个人回答和等级只保存在当前浏览器，这份清单不包含学习记录。",
    "",
    "## 资料入口",
    "",
    ...plan.resources.map(
      (r) => `- ${r.ids ? r.ids.join("、") + "　" : ""}[${r.title}](${r.url})`,
    ),
    "",
  );
  const file = plan.original.replaceAll(" ", "-") + ".md";
  const rendered = out.join("\n");
  if (process.argv.includes("--check")) {
    if (readFileSync(new URL(file, import.meta.url), "utf8") !== rendered)
      throw Error(file + " 需要重新生成");
  } else writeFileSync(new URL(file, import.meta.url), rendered);
  console.log(file, plan.modules.length, "个模块", plan.parts.size, "项");
}
exportMap(robot);
exportMap(ai);
