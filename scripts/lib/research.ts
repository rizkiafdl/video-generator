/**
 * projects/<slug>/research.md — written by the /research skill (SPEC §12).
 * Markdown for people, with a fixed shape so scripts can check it:
 *
 *   ## Facts
 *   | id | Fact | Sources | Status |
 *   | F1 | ...  | [Name](https://...); [Name](https://...) | confirmed |
 *
 *   ## Hook candidates
 *   1. "..." (F1)
 *
 * Status:
 *   confirmed     ≥ 2 sources on different sites.
 *   single-source 1 site only. The narration must hedge it ("about", "up to").
 *   derived       computed from other facts; Sources lists their ids (e.g. "F1").
 */
import fs from "node:fs";
import path from "node:path";
import { PROJECTS_DIR } from "./project";

export const FACT_STATUSES = ["confirmed", "single-source", "derived"] as const;
export type FactStatus = (typeof FACT_STATUSES)[number];

export type Fact = {
  id: string;
  text: string;
  urls: string[];
  /** Fact ids a `derived` fact is computed from. */
  from: string[];
  status: string;
};

export type Research = {
  facts: Fact[];
  hooks: string[];
};

export const MIN_FACTS = 5;

export const researchPath = (slug: string) =>
  path.join(PROJECTS_DIR, slug, "research.md");

/** Lines of the `## <title>` section (up to the next `## `). */
const section = (md: string, title: string): string[] => {
  const lines = md.split("\n");
  const start = lines.findIndex(
    (l) => l.trim().toLowerCase() === `## ${title.toLowerCase()}`,
  );
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end);
};

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

export const parseResearch = (md: string): Research => {
  const facts: Fact[] = [];
  for (const row of section(md, "Facts")) {
    if (!row.trim().startsWith("|")) continue;
    const [id, text = "", sources = "", status = ""] = cells(row);
    // Skip the header and the |---| separator.
    if (!/^F\d+$/i.test(id)) continue;
    facts.push({
      id: id.toUpperCase(),
      text,
      urls: [...sources.matchAll(/https?:\/\/[^\s)>\]]+/g)].map((m) => m[0]),
      from: [...sources.matchAll(/\bF\d+\b/g)].map((m) => m[0].toUpperCase()),
      status: status.toLowerCase().replace(/[*_`]/g, ""),
    });
  }
  const hooks = section(md, "Hook candidates")
    .map((l) => l.match(/^\s*(?:\d+\.|[-*])\s+(.+)/)?.[1]?.trim())
    .filter((h): h is string => !!h);
  return { facts, hooks };
};

/**
 * Paper repositories host many independent journals: there, each article is
 * its own source. Elsewhere, two pages on one site count as one source.
 */
const REPOSITORIES = new Set([
  "pmc.ncbi.nlm.nih.gov",
  "pubmed.ncbi.nlm.nih.gov",
  "ncbi.nlm.nih.gov",
  "europepmc.org",
  "doi.org",
]);

export const siteOf = (url: string) => {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    return REPOSITORIES.has(host)
      ? `${host}${u.pathname.replace(/\/+$/, "")}`
      : host;
  } catch {
    return url;
  }
};

const isWikipedia = (url: string) => /(^|\.)wikipedia\.org$/.test(siteOf(url));

export type ResearchIssues = { errors: string[]; warnings: string[] };

/** Checks the shape of research.md. `at` prefixes every message. */
export const checkResearch = (r: Research, at: string): ResearchIssues => {
  const out: ResearchIssues = { errors: [], warnings: [] };
  if (r.facts.length < MIN_FACTS)
    out.errors.push(
      `${at}: ${r.facts.length} fact(s) in "## Facts"; need ≥ ${MIN_FACTS}`,
    );
  const ids = new Set<string>();
  for (const f of r.facts) {
    const where = `${at} ${f.id}`;
    if (ids.has(f.id)) out.errors.push(`${where}: duplicate fact id`);
    ids.add(f.id);
    if (!f.text) out.errors.push(`${where}: empty fact`);
    if (!(FACT_STATUSES as readonly string[]).includes(f.status)) {
      out.errors.push(
        `${where}: status "${f.status}" must be one of ${FACT_STATUSES.join(", ")}`,
      );
      continue;
    }
    const sites = new Set(f.urls.map(siteOf));
    if (f.status === "derived") {
      if (f.from.length === 0)
        out.errors.push(
          `${where}: derived fact must list the fact ids it uses`,
        );
      continue;
    }
    if (f.urls.length === 0) {
      out.errors.push(`${where}: no source URL`);
      continue;
    }
    if (f.status === "confirmed" && sites.size < 2)
      out.errors.push(
        `${where}: "confirmed" needs sources on ≥ 2 different sites (has ${[...sites].join(", ")}); mark it single-source or add a source`,
      );
    if (f.urls.every(isWikipedia))
      out.warnings.push(
        `${where}: Wikipedia only; add the primary source it cites`,
      );
  }
  for (const f of r.facts)
    for (const ref of f.from)
      if (!ids.has(ref))
        out.errors.push(`${at} ${f.id}: derived from unknown fact ${ref}`);
  if (r.hooks.length === 0)
    out.warnings.push(`${at}: no "## Hook candidates" list`);
  return out;
};

/** research.md of a project, or null if it does not exist. */
export const loadResearch = (slug: string): Research | null => {
  const file = researchPath(slug);
  return fs.existsSync(file)
    ? parseResearch(fs.readFileSync(file, "utf8"))
    : null;
};
