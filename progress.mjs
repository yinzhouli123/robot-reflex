// Report evidence, never infer proficiency from a page visit or self-exclusion.
export function evidence(w, state) {
  const id = w.id,
    applied = state.applied?.[id],
    transfer = state.transfers?.[id];
  const seen = !!(
    state.viewed?.[id] ||
    state.p?.[id] ||
    applied?.attempts ||
    transfer?.attempts
  );
  const used = !!applied?.ok;
  const both = used && !!transfer?.ok;
  const repeated = both && !!(applied.repeated || transfer.repeated);
  return { seen, used, both, repeated };
}
export function progressFor(words, state) {
  const groups = {
    seen: [],
    used: [],
    both: [],
    repeated: [],
    needScenario: [],
    needTransfer: [],
  };
  for (const w of words) {
    const item = evidence(w, state);
    for (const k of ["seen", "used", "both", "repeated"])
      if (item[k]) groups[k].push(w);
    if (item.seen && w.field && !item.used) groups.needScenario.push(w);
    if (item.used && w.reverse && !item.both) groups.needTransfer.push(w);
  }
  return groups;
}

export function lineStatus(w, state, today) {
  const { id } = w,
    reviewed = state.p?.[id];
  const { seen, used } = evidence(w, state);
  if (
    reviewed?.wrong ||
    reviewed?.due <= today ||
    state.applied?.[id]?.ok === false ||
    state.transfers?.[id]?.ok === false
  )
    return "due";
  if (!seen) return "new";
  const achieved =
    w.field || w.reverse
      ? (!w.field || used) && (!w.reverse || state.transfers?.[id]?.ok)
      : reviewed?.wrong === false;
  return achieved ? "mastered" : "seen";
}
// Match the same branch even when pausing or restoring a member changes its list.
// Keep answers already given; a changed order invalidates only the unasked prompt.
export function branchPlan(items, state, day) {
  const field = items
    .filter((w) => w.field && !state.paused?.[w.id])
    .map((w) => w.id);
  const prev = state.branch;
  const same =
    prev?.day === day &&
    prev.ids.length > 0 &&
    prev.ids.every((id) => items.some((w) => w.id === id));
  const answered = same
    ? prev.results.length + Number(prev.pending?.pick != null)
    : 0;
  const completed = same ? prev.ids.slice(0, answered) : [];
  const left = field.filter((id) => !completed.includes(id));
  if (
    !same ||
    prev.results.length === prev.ids.length ||
    (!left.length && prev.pending?.pick == null)
  )
    return { ids: field, remaining: field.length };
  const ids = completed.concat(left);
  const resume = { ...prev, ids };
  if (resume.pending?.id !== ids[prev.results.length]) delete resume.pending;
  return { ids, remaining: left.length, resume };
}
