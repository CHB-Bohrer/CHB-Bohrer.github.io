// Export every narrated sentence of an interactive tour (engine.js + scenes*.js) without a browser.
//   node export_beats.mjs <tour folder> <out.json>
// Writes [{key: "<scene id>:<n>", text, h}] where h is engine.js hashText(text): the player uses a
// recorded clip only while this hash matches the sentence on the page.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const [dir, out] = process.argv.slice(2);
if (!dir || !out) { console.error("usage: node export_beats.mjs <tour folder> <out.json>"); process.exit(2); }
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]).filter((s) => /scenes[^/]*\.js$/.test(s));
if (!scripts.length) { console.error("no scenes*.js referenced by index.html"); process.exit(1); }

const hashText = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0; return x.toString(16); };
const T = { scenes: [], chapters: [], chapter(t) { this.chapters.push(t); }, add(s) { this.scenes.push(s); return s; } };
// Anything else the scene files mention (animations, figures, shots) is a harmless stand-in: only the text matters here.
const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => "" : stub()), apply: () => stub(), construct: () => stub() });
const scope = new Proxy({ T }, { has: (t, k) => typeof k === "string" && !(k in globalThis), get: (t, k) => (typeof k === "symbol" ? undefined : k in t ? t[k] : stub()) });
const ctx = vm.createContext({ scope });
// One shared scope for all scene files, as in the page (scenes_b.js uses helpers declared in scenes_a.js).
const src = scripts.map((s) => fs.readFileSync(path.join(dir, s), "utf8").replace(/^\s*["']use strict["'];?/m, "")).join("\n;\n");
vm.runInContext("with (scope) {\n" + src + "\n}", ctx, { filename: scripts.join("+") });

const beats = T.scenes.flatMap((s) => s.beats.map((b, i) => ({ key: s.id + ":" + i, text: b.s, h: hashText(b.s) })));
const bad = beats.filter((b) => typeof b.text !== "string" || !b.text.trim());
if (bad.length) { console.error("sentences without text:", bad.map((b) => b.key).join(", ")); process.exit(1); }
fs.writeFileSync(out, JSON.stringify(beats, null, 0));
const words = beats.reduce((n, b) => n + b.text.split(/\s+/).length, 0);
console.log(`${beats.length} sentences in ${T.scenes.length} scenes, ${words} words (about ${Math.round(words / 155)} min at 155 words/min); longest ${Math.max(...beats.map((b) => b.text.length))} characters`);
