export function drillId(item) {
  return "robot:" + item.id;
}
export function questionsOf(item) {
  return item.checks || [item.check];
}
export function answersOf(item, record) {
  const history = record.checks?.[drillId(item)] || [];
  return questionsOf(item).map((q, i) =>
    history[i]?.question === q.question
      ? q.options.findIndex((c) => c.label === history[i]?.choice)
      : -1,
  );
}
export function scoreOf(item, record) {
  const answers = answersOf(item, record),
    bank = questionsOf(item);
  const count = answers.filter((n) => n >= 0).length;
  const correct = answers.filter((n, i) => n === bank[i].answer).length;
  return {
    count,
    correct,
    total: bank.length,
    complete: count === bank.length,
  };
}
export function newAnswers(item, picks) {
  return questionsOf(item).map((q, i) =>
    q.options[picks[i]]
      ? { question: q.question, choice: q.options[picks[i]].label }
      : null,
  );
}
export function buildNetwork(plan) {
  const byTopic = new Map(),
    byPath = new Map();
  const paths = new Map(),
    projects = new Map();
  for (const path of plan?.paths || []) {
    if (!path.id || !path.links) continue;
    paths.set(path.id, path);
    for (const [index, id] of path.ids.entries()) {
      if (!byTopic.has(id)) byTopic.set(id, []);
      byTopic.get(id).push({ path, index });
    }
  }
  for (const project of plan?.projects || []) {
    projects.set(project.id, project);
    for (const stage of project.stages) {
      if (!byPath.has(stage.path)) byPath.set(stage.path, []);
      byPath.get(stage.path).push(project);
    }
  }
  return { byTopic, byPath, projects, paths };
}
export function findRoutes(plan, term) {
  const norm = (x) =>
    String(x || "")
      .toLowerCase()
      .replace(/[\s/-]+/g, "");
  const t = norm(term);
  return !t
    ? []
    : [...(plan?.projects || []), ...(plan?.paths || [])].filter(
        (e) =>
          e.id &&
          [e.id, e.title, e.group, e.scene, e.output, e.artifact].some((v) =>
            norm(v).includes(t),
          ),
      );
}
