// Checks the plugin files. No network, no secrets. Run: node scripts/check.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const PLUGIN = "plugins/bright-data";
// The tools the hosted server offers, and the input names the skill may mention.
const TOOLS = ["search_engine", "search_engine_batch", "web_fetch", "scrape_batch"];
const INPUT_NAMES = ["snapshot_id", "time_range", "ld_json"];

const errors = [];
const fail = (m) => errors.push(m);
const readJson = (f) => {
  try { return JSON.parse(fs.readFileSync(f, "utf8")); }
  catch (e) { fail(`${f}: not valid JSON (${e.message})`); return null; }
};

// 1. Manifests parse and agree.
const manifest = readJson(`${PLUGIN}/.cursor-plugin/plugin.json`);
const market = readJson(".cursor-plugin/marketplace.json");
const mcp = readJson(`${PLUGIN}/mcp.json`);
if (manifest && market) {
  const entry = (market.plugins || []).find((p) => p.name === manifest.name);
  if (!entry) fail(`marketplace.json has no plugin named "${manifest.name}"`);
  else if (entry.description !== manifest.description) fail("description differs between plugin.json and marketplace.json");
  if (market.metadata?.version !== manifest.version) fail(`version differs: plugin.json ${manifest.version}, marketplace.json ${market.metadata?.version}`);
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(manifest.name)) fail(`name "${manifest.name}" is not lowercase kebab-case`);
  if (!/^\d+\.\d+\.\d+$/.test(manifest.version || "")) fail(`version "${manifest.version}" is not MAJOR.MINOR.PATCH`);
}

// 2. Every path the manifest names exists and stays inside the plugin.
if (manifest) {
  for (const key of ["logo", "skills", "rules", "mcpServers", "agents", "commands", "hooks"]) {
    for (const p of [].concat(manifest[key] ?? []).filter((v) => typeof v === "string" && !/^https?:/.test(v))) {
      if (path.isAbsolute(p) || p.split(/[\\/]/).includes("..")) fail(`${key}: "${p}" must be a relative path inside the plugin`);
      else if (!fs.existsSync(path.join(PLUGIN, p))) fail(`${key}: "${p}" does not exist`);
    }
  }
}

// 3. Logo is a square PNG of at least 512 px.
if (manifest?.logo && fs.existsSync(path.join(PLUGIN, manifest.logo)) && manifest.logo.endsWith(".png")) {
  const b = fs.readFileSync(path.join(PLUGIN, manifest.logo));
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
  if (w !== h || w < 512) fail(`logo is ${w} x ${h}; it must be square and at least 512 px`);
}

// 4. The server is a hosted HTTPS URL, with no secrets in the file.
if (mcp) {
  const servers = Object.entries(mcp.mcpServers || {});
  if (!servers.length) fail("mcp.json has no server");
  for (const [name, s] of servers) {
    if (!/^https:\/\/mcp\.brightdata\.com\//.test(s.url || "")) fail(`mcp.json server "${name}" must use an https://mcp.brightdata.com/ URL`);
    if (s.command || s.env || s.headers || /token=/i.test(s.url || "")) fail(`mcp.json server "${name}" must not carry a command, env, headers or a token`);
  }
}

// 5. Skills and rules have frontmatter and only name tools the server has.
const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const docs = [...walk(`${PLUGIN}/skills`).filter((f) => f.endsWith("SKILL.md")), ...walk(`${PLUGIN}/rules`).filter((f) => /\.(md|mdc|markdown)$/.test(f))];
if (!docs.some((f) => f.endsWith("SKILL.md"))) fail("no SKILL.md found under skills/");
const known = new Set([...TOOLS, ...INPUT_NAMES]);
for (const f of docs) {
  const text = fs.readFileSync(f, "utf8");
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm || !/^description:\s*\S/m.test(fm[1])) fail(`${f}: missing frontmatter with a description`);
  if (f.endsWith("SKILL.md") && fm && !/^name:\s*[a-z0-9-]+\s*$/m.test(fm[1])) fail(`${f}: frontmatter needs a lowercase kebab-case name`);
  for (const m of text.matchAll(/`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)`/g)) {
    if (!known.has(m[1])) fail(`${f}: names \`${m[1]}\`, which is not a tool of the server. If the server has a new tool, add it to TOOLS or INPUT_NAMES in scripts/check.mjs in its own pull request first.`);
  }
}

// 6. In a pull request, a change to the plugin needs a higher version.
const base = process.env.BASE_REF;
if (base && manifest) {
  const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
  try {
    const changed = git("diff", "--name-only", `${base}...HEAD`, "--", PLUGIN);
    const old = JSON.parse(git("show", `${base}:${PLUGIN}/.cursor-plugin/plugin.json`)).version;
    const num = (v) => v.split(".").map(Number);
    const [a, b] = [num(manifest.version), num(old)];
    const higher = a[0] !== b[0] ? a[0] > b[0] : a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2];
    if (changed && !higher) fail(`plugin files changed but the version is still ${old}; raise it in plugin.json and marketplace.json`);
  } catch (e) {
    fail(`could not compare with ${base}: ${String(e.message).split("\n")[0]}`);
  }
}

if (errors.length) {
  console.error(`FAILED, ${errors.length} problem(s):`);
  for (const e of errors) console.error(" - " + e);
  process.exit(1);
}
console.log(`OK: ${manifest.name} ${manifest.version}, ${docs.length} skill and rule files, ${Object.keys(mcp.mcpServers).length} server`);
