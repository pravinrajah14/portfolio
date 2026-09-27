#!/usr/bin/env node
// Start a new research-log post from a stage template.
//
//   npm run new-post -- <stage> <project> <slug> ["Title"]
//   npm run new-post -- checkpoint sim_exploration penalty-term-vs-timeloop "Validating the DRAM penalty term"
//
// Creates content/blog/<slug>.md as a draft. Drafts show up under `npm run dev`
// and are left out of the production build until you set `draft: false`.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const templates = path.join(root, "content", "templates");
const stages = fs.readdirSync(templates).map((f) => f.replace(/\.md$/, ""));

const [stage, project, slug, title] = process.argv.slice(2);
if (!stage || !project || !slug || !stages.includes(stage)) {
  console.error(`usage: npm run new-post -- <stage> <project> <slug> ["Title"]`);
  console.error(`stages: ${stages.join(", ")}`);
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(slug)) {
  console.error(`slug must be lowercase letters, digits and dashes: ${slug}`);
  process.exit(1);
}

const out = path.join(root, "content", "blog", `${slug}.md`);
if (fs.existsSync(out)) {
  console.error(`already exists: ${path.relative(root, out)}`);
  process.exit(1);
}

const today = new Date();
const date = [
  today.getFullYear(),
  String(today.getMonth() + 1).padStart(2, "0"),
  String(today.getDate()).padStart(2, "0"),
].join("-");

const body = fs
  .readFileSync(path.join(templates, `${stage}.md`), "utf8")
  .replaceAll("{{title}}", (title ?? "PROMPT: title").replaceAll('"', '\\"'))
  .replaceAll("{{date}}", date)
  .replaceAll("{{project}}", project);

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, body);
console.log(`created ${path.relative(root, out)} (draft) -- preview at http://localhost:3000/blog/${slug}/`);
