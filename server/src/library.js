// The obligations library as the server sees it: read from the same files the browser uses, so approvals
// are tied to the exact wording shown to the reviewer.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sha256 } from "./security.js";
import "../../web/libitems.js";
import "../../web/prompts.js";

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "web");
const read = (f) => JSON.parse(fs.readFileSync(path.join(WEB, f), "utf8"));
export const methodology = read("methodology.json");
export const atlas = read("regs.json");
export const changes = read("changes.json");
export const alignment = read("alignment.json");
const items = globalThis.DPW_LIB.items(methodology, read("obligations.json"), alignment);
export const wording = (ref, text) => sha256(ref + "\n" + text);
export const entries = new Map(items.map((i) => [i.key, wording(i.ref, i.text)]));
export const lawChangesFor = (state) => globalThis.DPW_LIB.changes(state, atlas, changes, alignment);
export const prompts = globalThis.DPW_PROMPTS;
