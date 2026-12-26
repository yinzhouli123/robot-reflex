// Shared IDs point to field questions, guided paths and cases in their own catalogs.
export function prepareBooks(raw, words) {
  if (!Array.isArray(raw)) return [];
  const usable = new Set(words.filter((w) => w.field).map((w) => w.id));
  const seen = new Set();
  const books = [];
  for (const b of raw) {
    if (
      !b ||
      ![b.id, b.title, b.question, b.goal].every(
        (v) => typeof v === "string" && v.trim(),
      ) ||
      !/^[a-z0-9_-]+$/.test(b.id) ||
      b.id in Object.prototype ||
      seen.has(b.id) ||
      !Array.isArray(b.ids)
    )
      continue;
    const ids = [...new Set(b.ids.filter((id) => usable.has(id)))];
    if (!ids.length) continue;
    seen.add(b.id);
    books.push({ ...b, ids });
  }
  return books;
}

export function bookProgress(book, applied = {}) {
  const todo = book.ids.filter((id) => !applied[id]?.ok);
  return {
    todo,
    passed: book.ids.length - todo.length,
    total: book.ids.length,
  };
}

// Shared field results drive the next session. Keep an answered question in
// place so a refresh never discards its explanation or scores it twice.
export function bookPlan(book, state, showResults = false) {
  let prior = state.bookRounds?.[book.id];
  const { todo } = bookProgress(book, state.applied);
  const contents = book.ids.join(",");
  // Appending to a book should not evict an in-progress five-card edition.
  if (
    prior?.mode === "book" &&
    prior.contents &&
    contents.startsWith(prior.contents + ",") &&
    prior.results.length < prior.ids.length
  ) {
    const added = book.ids
      .slice(prior.contents.split(",").length)
      .filter((id) => prior.replay || todo.includes(id));
    prior = { ...prior, contents, ids: [...prior.ids, ...added] };
  }
  if (prior?.contents === contents && prior.mode === "book") {
    const done = prior.results.length;
    if (showResults && done === prior.ids.length) return { resume: prior };
    const ids = prior.ids.filter(
      (id, i) =>
        i < done ||
        prior.replay ||
        (i === done && prior.pending?.pick != null) ||
        todo.includes(id),
    );
    if (done < ids.length) {
      const resume = { ...prior, ids };
      if (resume.pending?.id !== ids[done]) delete resume.pending;
      return { resume };
    }
  }
  const replay = !todo.length;
  return { contents, replay, ids: replay ? [...book.ids] : todo };
}

export function bookSections(book, network, plan) {
  const paths = [...new Set(book.paths || [])]
    .map((id) => network.paths.get(id))
    .filter(Boolean);
  const tasks = [...new Set(book.tasks || [])]
    .map((id) => network.projects.get(id))
    .filter(Boolean);
  const used = new Set();
  const groups = paths.map((path) => {
    const items = path.ids.filter((id) => !used.has(id) && plan.parts.has(id));
    for (const id of items) used.add(id);
    return { path, items: items.map((id) => plan.parts.get(id).item) };
  });
  const size = tasks.reduce(
    (total, task) => total + task.checks.length,
    paths.length,
  );
  return { groups, paths, tasks, topics: used.size, questions: size };
}
