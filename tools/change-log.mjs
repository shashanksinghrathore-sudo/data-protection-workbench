// What changed between two Atlas syncs. Rows are the arrays in web/regs.json:
// [country, pillar, , status, , name, summary, , , sector].
export const key = (r) => r[0] + "|" + r[5];
export const iso = (t) => new Date(t + " UTC").toISOString().slice(0, 10);

export function changeItems(before, now, renames, STATUS) {
  const items = [], old = new Map(before.map((r) => [key(r), r])), have = new Set(now.map(key));
  const countries = new Set(before.map((r) => r[0]));
  const was = Object.fromEntries(before.filter((o) => !have.has(key(o)) && renames[key(o)]).map((o) => [renames[key(o)], o]));
  now.forEach((r) => {
    const item = { j: r[0], p: r[1], name: r[5] }, renamed = was[key(r)], o = old.get(key(r)) || renamed;
    if (renamed) items.push({ ...item, type: "renamed", was: renamed[5] });
    // A renamed law can change in substance too, so its status and summary are compared as well.
    if (!o) { if (countries.has(r[0])) items.push({ ...item, type: "added" }); }
    else if (o[3] !== r[3]) items.push({ ...item, type: "status", was: STATUS[o[3]] });
    else if (o[6] !== r[6]) items.push({ ...item, type: "updated" });
  });
  before.filter((o) => !have.has(key(o)) && !renames[key(o)]).forEach((o) => items.push({ j: o[0], p: o[1], name: o[5], type: "removed", sector: o[9] }));
  return items;
}

// Adds one sync to the log. Syncing the same Atlas date again adds to that entry and never replaces it.
export function addToLog(log, from, to, items) {
  const same = log.find((v) => v.to === to);
  if (!same) return [...log, { from, to, items }];
  const seen = new Set(same.items.map((i) => JSON.stringify(i)));
  return log.map((v) => (v === same ? { ...v, items: [...v.items, ...items.filter((i) => !seen.has(JSON.stringify(i)))] } : v));
}
