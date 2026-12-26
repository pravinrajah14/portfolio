import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { renderReadme, type ReadmeSnapshot } from "./readme";

export type CaseStudy = {
  commit: string;
  updatedAt: string;
  html: string;
};

const CASE_STUDIES = new Set(["chess-variants", "model-compression", "jev-gate", "sim_exploration"]);

export async function getProjectCaseStudy(key: string): Promise<CaseStudy> {
  if (!CASE_STUDIES.has(key)) throw new Error(`No research case study for ${key}`);
  const file = path.join(process.cwd(), "content", "case-studies", `${key}.md`);
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  const { repository, commit, updatedAt } = data;
  if (!/^[a-f0-9]{40}$/.test(commit) || typeof updatedAt !== "string" ||
      !Number.isFinite(Date.parse(updatedAt)) ||
      !(repository === null || (typeof repository === "string" && /^[\w.-]+\/[\w.-]+$/.test(repository)))) {
    throw new Error(`Invalid case-study source revision: ${key}`);
  }
  const source: ReadmeSnapshot = { repository, commit, updatedAt, markdown: content };
  return { commit, updatedAt, html: await renderReadme(source, "study-") };
}
