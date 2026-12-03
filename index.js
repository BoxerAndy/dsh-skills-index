/**
 * Host half of dsh-skills-index.
 *
 * Lists skills from the DSH skill registry (`ctx.skills`), plus SKILL.md files
 * under optional extra directories (default: ~/.codex/skills). Read-only.
 * The browser half fetches /plugins/dsh-skills-index/skills and /skill.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";

export const name = "skills-index";

const ROUTE = "/plugins/dsh-skills-index";
const HOME = homedir();
const MAX_BODY = 262144;
const DEFAULT_EXTRA_ROOTS = [{ id: "codex", dir: "~/.codex/skills" }];
const SUMMARIES_FILE = join(dirname(fileURLToPath(import.meta.url)), "summaries.zh.json");

/** One-line Chinese summaries keyed by skill name; missing or broken file means none. */
let summaries = null;
async function loadSummaries() {
  if (summaries) return summaries;
  try {
    const parsed = JSON.parse(await readFile(SUMMARIES_FILE, "utf8"));
    summaries = parsed && typeof parsed === "object" ? parsed : {};
  } catch { summaries = {}; }
  return summaries;
}

function expandHome(path) {
  const text = String(path || "");
  return text === "~" || text.startsWith("~/") ? join(HOME, text.slice(1)) : text;
}

function tildify(path) {
  if (!path) return "";
  return path === HOME || path.startsWith(HOME + sep) ? "~" + path.slice(HOME.length) : path;
}

/**
 * Map a registry skill to one of the browser's source groups.
 * `bundled` only means "shipped inside some package", so DSH's own skills are
 * told apart from third-party plugin skills by location: official packages live
 * under `@deepseek-ai/`, and DSH's built-in runtime skills carry no file path.
 */
function sourceGroup(skill) {
  const source = skill.source;
  if (source === "user-agents" || source === "user-dsh") return "personal";
  if (source === "project-agents" || source === "project-dsh") return "project";
  const path = String(skill.path || (skill.resourceBase && skill.resourceBase.path) || "").replace(/\\/g, "/");
  if (!path || path.includes("/node_modules/@deepseek-ai/")) return "builtin";
  return "plugin";
}

/** Compile `{ group: ["name", "prefix-*"] }` into an ordered matcher list. */
function compileGroups(groups) {
  const rules = [];
  if (!groups || typeof groups !== "object") return rules;
  for (const [group, patterns] of Object.entries(groups)) {
    if (!Array.isArray(patterns)) continue;
    for (const pattern of patterns) {
      const text = String(pattern || "").trim();
      if (!text) continue;
      rules.push(text.endsWith("*")
        ? { group, test: (value) => value.startsWith(text.slice(0, -1)) }
        : { group, test: (value) => value === text });
    }
  }
  return rules;
}

function unquote(value) {
  const text = String(value == null ? "" : value).trim();
  if (text.length >= 2 && (text[0] === '"' || text[0] === "'") && text[text.length - 1] === text[0]) return text.slice(1, -1);
  return text;
}

/** Minimal frontmatter reader for name/description, used only for extra roots. */
function readFrontmatter(raw) {
  const text = String(raw || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const meta = {};
  if (!text.startsWith("---\n")) return meta;
  const close = text.indexOf("\n---", 3);
  if (close === -1) return meta;
  let block = null;
  const flush = () => {
    if (block) meta[block.key] = block.lines.join(block.mode === "|" ? "\n" : " ").trim();
    block = null;
  };
  for (const line of text.slice(4, close).split("\n")) {
    if (block && (/^\s+/.test(line) || line.trim() === "")) {
      block.lines.push(line.trim());
      continue;
    }
    flush();
    const match = /^([A-Za-z0-9_.-]+):\s*(.*)$/.exec(line);
    if (!match) continue;
    const value = unquote(match[2]);
    if (/^[>|]-?$/.test(value)) block = { key: match[1], mode: value[0], lines: [] };
    else meta[match[1]] = value;
  }
  flush();
  return meta;
}

async function isDirectory(path) {
  try { return (await stat(path)).isDirectory(); } catch { return false; }
}

async function scanExtraRoot(root) {
  const dir = resolve(expandHome(root.dir));
  const found = [];
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return found; }
  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const skillDir = join(dir, entry.name);
    if (!(await isDirectory(skillDir))) continue;
    const file = join(skillDir, "SKILL.md");
    let raw;
    try { raw = await readFile(file, "utf8"); } catch { continue; }
    const meta = readFrontmatter(raw);
    found.push({ name: meta.name || entry.name, description: meta.description || "", source: root.id, file });
  }
  return found;
}

export function apply(ctx, config = {}) {
  const rules = compileGroups(config.groups);
  const extraRoots = (Array.isArray(config.extraRoots) ? config.extraRoots : DEFAULT_EXTRA_ROOTS)
    .filter((root) => root && root.id && root.dir)
    .map((root) => ({ id: String(root.id), dir: String(root.dir) }));
  const groupOrder = Object.keys(config.groups && typeof config.groups === "object" ? config.groups : {});

  function groupOf(skillName) {
    const rule = rules.find((candidate) => candidate.test(skillName));
    return rule ? rule.group : null;
  }

  /**
   * Personal and project skills are mounted per agent preset, so read the
   * catalog the default preset sees; fall back to the global layer.
   */
  async function withView(host, read) {
    const presets = host.get("agentPresets");
    if (!presets || typeof presets.acquireScope !== "function") return read({});
    let lease;
    try { lease = await presets.acquireScope(); } catch { return read({}); }
    try { return await read({ scope: lease.key }); } finally { await lease[Symbol.asyncDispose](); }
  }

  async function catalog(skills, view) {
    const registered = await skills.list(view);
    const seen = new Set(registered.map((skill) => skill.name));
    const items = registered.map((skill) => ({
      name: skill.name,
      description: skill.description || "",
      source: sourceGroup(skill),
      group: groupOf(skill.name),
      // Only registry skills open with `/name` in the composer; user-only policy still allows it.
      invocable: !(skill.invocation && skill.invocation.userInvocable === false),
      path: tildify(skill.path || (skill.resourceBase && skill.resourceBase.kind === "directory" ? skill.resourceBase.path : ""))
    }));
    const extras = [];
    for (const root of extraRoots) {
      for (const skill of await scanExtraRoot(root)) {
        if (seen.has(skill.name)) continue;
        seen.add(skill.name);
        extras.push({ ...skill, group: groupOf(skill.name), invocable: false, path: tildify(skill.file) });
      }
    }
    return { items: items.concat(extras.map(({ file, ...rest }) => rest)), extras };
  }

  async function handleList(host, res) {
    const { items } = await withView(host, (view) => catalog(host.skills, view));
    const zh = await loadSummaries();
    for (const item of items) if (typeof zh[item.name] === "string") item.summaryZh = zh[item.name];
    items.sort((a, b) => a.name.localeCompare(b.name));
    writeJson(res, 200, { ok: true, groups: groupOrder, skills: items });
  }

  async function handleSkill(host, res, url) {
    const skillName = url.searchParams.get("name");
    const source = url.searchParams.get("source");
    if (!skillName) return writeJson(res, 400, { ok: false, error: "name is required" });
    if (source && extraRoots.some((root) => root.id === source)) {
      const { extras } = await withView(host, (view) => catalog(host.skills, view));
      const extra = extras.find((skill) => skill.source === source && skill.name === skillName);
      if (!extra) return writeJson(res, 404, { ok: false, error: "skill not found" });
      const raw = await readFile(extra.file, "utf8");
      return writeJson(res, 200, { ok: true, name: skillName, path: tildify(extra.file), content: raw.slice(0, MAX_BODY) });
    }
    const skill = await withView(host, (view) => host.skills.get(skillName, view));
    if (!skill) return writeJson(res, 404, { ok: false, error: "skill not found" });
    writeJson(res, 200, { ok: true, name: skillName, path: tildify(skill.path || ""), content: String(skill.content || "").slice(0, MAX_BODY) });
  }

  ctx.inject(["webServer", "skills"], (scope) => {
    const dispose = scope.webServer.register({
      kind: "prefix",
      path: ROUTE,
      handler: (req, res) => {
        (async () => {
          if (req.method !== "GET") return writeJson(res, 405, { ok: false, error: "method not allowed" });
          const url = new URL(req.url || "/", "http://skills-index.internal");
          if (url.pathname === ROUTE + "/skills") return handleList(scope, res);
          if (url.pathname === ROUTE + "/skill") return handleSkill(scope, res, url);
          writeJson(res, 404, { ok: false, error: "not found" });
        })().catch((error) => {
          if (!res.headersSent) writeJson(res, 500, { ok: false, error: error && error.message ? error.message : String(error) });
        });
      }
    });
    scope.effect(() => () => dispose(), "skills-index: routes");
  });
}

function writeJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
