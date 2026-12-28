// The Atlas change log and the wording limits shared with the browser. No database needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addToLog, changeItems } from "../../tools/change-log.mjs";
import "../../web/prompts.js";

const row = (j, st, name, sum = "s") => [j, "dp", "law", st, "", name, sum, "", "", "ALL"];
const ST = { d: "Draft", f: "In force" };

test("a law renamed and brought into force is logged as both", () => {
  const items = changeItems([row("SA", "d", "Draft X")], [row("SA", "f", "X Law")], { "SA|Draft X": "SA|X Law" }, ST);
  assert.deepEqual(items.map((i) => [i.type, i.was]), [["renamed", "Draft X"], ["status", "Draft"]]);
});
test("a rename alone, a new summary, an addition and a removal are told apart", () => {
  const items = changeItems([row("SA", "f", "A"), row("SA", "f", "B"), row("SA", "f", "C")], [row("SA", "f", "A2"), row("SA", "f", "B", "new"), row("SA", "f", "D"), row("FR", "f", "New country")], { "SA|A": "SA|A2" }, ST);
  assert.deepEqual(items.map((i) => i.type + " " + i.name), ["renamed A2", "updated B", "added D", "removed C"]);
});
test("syncing the same date twice keeps the first entry's changes", () => {
  const a = { j: "SA", name: "A", type: "added" }, b = { j: "SA", name: "B", type: "added" };
  const log = addToLog(addToLog(addToLog([], "2026-11-28", "2026-12-05", [a]), "2026-12-05", "2026-12-05", []), "2026-12-05", "2026-12-05", [a, b]);
  assert.deepEqual(log, [{ from: "2026-11-28", to: "2026-12-05", items: [a, b] }]);
});
test("prompts never carry more of a document than the page says it reads", () => {
  const P = globalThis.DPW_PROMPTS;
  for (const [kind, max] of Object.entries(P.limits)) assert.ok(!P.doc({ name: "n", text: "a".repeat(max) + "ZZZ" }, max).includes("ZZZ"), kind);
});
test("every breach clock names the regulator first, since the form is addressed to it", () => {
  const { clocks } = JSON.parse(readFileSync(new URL("../../web/alignment.json", import.meta.url), "utf8"));
  for (const [j, rows] of Object.entries(clocks)) assert.ok(!/^(individuals|data subjects)/i.test(rows[0][0]), j + ": " + rows[0][0]);
});
