// Fails the build when translations or the module lists are inconsistent:
//  1. every namespace has en.json and sr.json with the same keys and no empty text;
//     the Serbian is Cyrillic (Latin only for the acronyms, units and medical terms in KEEP);
//  2. every literal t("key") in src/ exists in its namespace (Serbian);
//  3. every module in the registry is a React screen in src/screens/ and vice versa.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const errors = [];
const LANGS = ["en", "sr"]; // keep in sync with src/i18n/index.ts; Serbian is the reference
const PLURAL = /_(zero|one|two|few|many|other)$/;

const flatten = (v, prefix = "", out = {}) => {
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}.${k}` : k, out);
  else out[prefix] = v;
  return out;
};
const base = (k) => k.replace(PLURAL, "");

// 1. namespaces
const namespaces = {};
const screenNs = [];
const scan = (dir, nsOf) => {
  if (!fs.existsSync(dir)) return;
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) if (d.isDirectory()) nsOf(d.name, path.join(dir, d.name));
};
scan(path.join(src, "locales"), (ns, dir) => (namespaces[ns] = dir));
scan(path.join(src, "screens"), (ns, dir) => { if (fs.existsSync(path.join(dir, "i18n"))) { namespaces[ns] = path.join(dir, "i18n"); screenNs.push(ns); } });

const flat = {};
for (const [ns, dir] of Object.entries(namespaces)) {
  flat[ns] = {};
  for (const lang of LANGS) {
    const file = path.join(dir, `${lang}.json`);
    if (!fs.existsSync(file)) { errors.push(`${ns}: missing ${path.relative(root, file)}`); continue; }
    flat[ns][lang] = flatten(JSON.parse(fs.readFileSync(file, "utf8")));
    for (const [k, v] of Object.entries(flat[ns][lang])) if (typeof v !== "string" || v.trim() === "") errors.push(`${ns}/${lang}.json: empty or non-text value for "${k}"`);
  }
  const { sr } = flat[ns];
  if (!sr) continue;
  const a = new Set(Object.keys(sr).map(base));
  for (const lang of LANGS.filter((l) => l !== "sr")) {
    if (!flat[ns][lang]) continue;
    const b = new Set(Object.keys(flat[ns][lang]).map(base));
    for (const k of a) if (!b.has(k)) errors.push(`${ns}: "${k}" is in sr.json but missing in ${lang}.json`);
    for (const k of b) if (!a.has(k)) errors.push(`${ns}: "${k}" is in ${lang}.json but missing in sr.json`);
  }
}

// 1b. Serbian quality: Cyrillic text; Latin words only from KEEP (acronyms, units, medical terms), all-caps acronyms or single letters.
const KEEP = new Set(["API", "AI", "TSH", "TI", "RADS", "mIU", "pmol", "mm", "mg", "GitHub", "ID", "IDs"]);
const latin = (s) => s.replace(/{{[^}]*}}/g, "").match(/[A-Za-z]+/g) ?? [];
for (const [ns, { sr }] of Object.entries(flat)) {
  if (!sr) continue;
  for (const [k, v] of Object.entries(sr)) {
    if (typeof v !== "string") continue;
    for (const w of latin(v)) if (w.length > 1 && !KEEP.has(w) && !/^[A-Z]{2,}$/.test(w)) errors.push(`${ns}/sr.json: "${k}" contains the Latin word "${w}" (write Serbian in Cyrillic, or add the term to KEEP)`);
  }
}

const has = (ns, key) => {
  const set = flat[ns]?.sr ? Object.keys(flat[ns].sr) : null;
  if (!set) return false;
  for (const k of set) if (k === key || base(k) === key || k.startsWith(key + ".") || k.startsWith(key + "_")) return true;
  return false;
};

// 2. literal keys in the source
const files = [];
(function walk(dir) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p); else if (/\.(ts|tsx)$/.test(d.name)) files.push(p);
  }
})(src);
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const rel = path.relative(root, file).replaceAll("\\", "/");
  // Namespace of t(): the argument of the first useTranslation() call in the file. A literal names it, none means "common",
  // anything else (a variable) means "the screen's own namespace": the key must then exist in every screen namespace but home.
  const first = /useTranslation\(([^)]*)\)/.exec(text)?.[1].trim();
  const lit = first ? /^["']([\w-]+)["']$/.exec(first)?.[1] : undefined;
  const useNs = first === undefined || first === "" ? "common" : lit ?? "*screen";
  const call = /(?<![\w.])t\(\s*(["'])([^"'`$]+)\1\s*(?:,\s*(\{[^)]*\}))?\s*\)/g;
  let m;
  while ((m = call.exec(text))) {
    let key = m[2], ns = /ns:\s*["']([\w-]+)["']/.exec(m[3] ?? "")?.[1] ?? useNs;
    if (key.includes(":")) [ns, key] = key.split(":");
    if (!/^[\w.-]+$/.test(key)) continue; // not a key (a sentence passed to a function named t)
    const targets = ns === "*screen" ? screenNs.filter((s) => s !== "home") : [ns];
    for (const n of targets) if (!has(n, key)) errors.push(`${rel}: t("${key}") has no key in namespace "${n}" (sr.json)`);
  }
}

// 3. module lists
const read = (f) => fs.readFileSync(path.join(src, f), "utf8");
const modules = [...read("registry/modules.ts").matchAll(/slug: "([\w-]+)"/g)].map((m) => m[1]);
const screens = fs.readdirSync(path.join(src, "screens"), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(src, "screens", d.name, "index.tsx"))).map((d) => d.name);
for (const m of modules) if (!screens.includes(m)) errors.push(`module "${m}" is not in src/screens/`);
for (const s of screens.filter((x) => x !== "home")) if (!modules.includes(s)) errors.push(`"${s}" is not in src/registry/modules.ts`);
// Every module has its title in common.
for (const m of [...modules, "home"]) if (!has("common", `modules.${m}`)) errors.push(`common: missing "modules.${m}"`);

if (errors.length) {
  console.error(`i18n/module check failed (${errors.length}):\n- ` + errors.join("\n- "));
  process.exit(1);
}
console.log(`i18n/module check ok: ${Object.keys(namespaces).length} namespaces, ${modules.length} modules`);
