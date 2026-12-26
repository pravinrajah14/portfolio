import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";

// Posts live in content/blog/<slug>.md. Templates live in content/templates/
// and are never published.
const BLOG_DIR = path.join(process.cwd(), "content", "blog");

// Drafts render under `npm run dev` so you can preview them, and are left out
// of `npm run build` (what Netlify deploys).
const SHOW_DRAFTS = process.env.NODE_ENV !== "production";

// Template prompts start with this marker. A post still containing it can't
// be published -- the build fails instead of shipping half-written text.
const PROMPT_MARKER = "PROMPT:";

export const STAGES = {
  question: { label: "The question", order: 1 },
  prediction: { label: "Predictions", order: 2 },
  checkpoint: { label: "Checkpoint", order: 3 },
  "dead-end": { label: "Dead end", order: 4 },
  retrospective: { label: "Retrospective", order: 5 },
} as const;
export type Stage = keyof typeof STAGES;

// Projects you can write about. `active: true` projects get their own page at
// /projects/<key>/ and a card in the homepage's "Active projects" section.
// `status` is the one-line "where it stands right now" shown on both; keep it
// current when you pass a checkpoint.
export type ResearchProject = {
  name: string;
  repo: string;
  active: boolean;
  status?: string;
};

export const PROJECTS: Record<string, ResearchProject> = {
  "agent-early-stopping": {
    name: "Agent early stopping (draft)",
    repo: "",
    active: false,
  },
  "chess-variants": {
    name: "In-context learning · CS 182 research paper",
    repo: "https://github.com/anushar27/cs182-chess",
    active: true,
    status: "Coauthored research on whether example games teach unfamiliar rules or help recognize familiar ones.",
  },
  "model-compression": {
    name: "Mixed-Precision Model Compression",
    repo: "",
    active: true,
    status: "Independent experiments on improving accuracy at nearly 4-bit weight precision without retraining.",
  },
  "jev-gate": {
    name: "Selective routing",
    repo: "https://github.com/pravinrajah14/jev-exploration",
    active: true,
    status: "Five-seed synthetic routing and independent fallback experiments; not a production MoE benchmark.",
  },
  "sim_exploration": {
    name: "Accelerator modeling",
    repo: "https://github.com/pravinrajah14/sim-exploration",
    active: true,
    status: "Analytical training-step model calibrated against T4 measurements; per-phase errors expose remaining limitations.",
  },
};

export function activeProjectKeys(): string[] {
  return Object.keys(PROJECTS).filter((k) => PROJECTS[k].active);
}

export function projectHref(key: string): string {
  return `/projects/${key}/`;
}

export type PostMeta = {
  slug: string;
  title: string;
  date: string; // YYYY-MM-DD
  project: string;
  stage: Stage;
  summary: string;
  draft: boolean;
  commit?: string; // repo commit the post describes (required for predictions)
};

export type Post = PostMeta & { html: string };

function normalizeDate(value: unknown, slug: string): string {
  const d = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new Error(`blog/${slug}: bad date ${String(value)}`);
  return d.toISOString().slice(0, 10);
}

function readPost(file: string): { meta: PostMeta; body: string } {
  const slug = file.replace(/\.md$/, "");
  const { data, content } = matter(fs.readFileSync(path.join(BLOG_DIR, file), "utf8"));

  for (const key of ["title", "date", "project", "stage", "summary"]) {
    if (!data[key]) throw new Error(`blog/${slug}: missing frontmatter field "${key}"`);
  }
  if (!(data.stage in STAGES)) {
    throw new Error(
      `blog/${slug}: stage "${data.stage}" must be one of ${Object.keys(STAGES).join(", ")}`,
    );
  }
  if (!(data.project in PROJECTS)) {
    throw new Error(
      `blog/${slug}: project "${data.project}" is not in PROJECTS (src/lib/blog.ts)`,
    );
  }

  const meta: PostMeta = {
    slug,
    title: String(data.title),
    date: normalizeDate(data.date, slug),
    project: String(data.project),
    stage: data.stage as Stage,
    summary: String(data.summary),
    draft: data.draft !== false,
    commit: data.commit ? String(data.commit) : undefined,
  };

  if (!meta.draft) {
    if (content.includes(PROMPT_MARKER) || meta.summary.includes(PROMPT_MARKER)) {
      throw new Error(
        `blog/${slug}: set draft: false but template prompts ("${PROMPT_MARKER}") are still in it`,
      );
    }
    if (meta.stage === "prediction" && !meta.commit) {
      throw new Error(
        `blog/${slug}: a prediction post needs "commit:" -- the commit that holds the predictions`,
      );
    }
  }
  return { meta, body: content };
}

function postFiles(): string[] {
  if (!fs.existsSync(BLOG_DIR)) return [];
  return fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith(".md") && !f.startsWith("_"));
}

export function getAllPosts(): PostMeta[] {
  return postFiles()
    .map((f) => readPost(f).meta)
    .filter((p) => SHOW_DRAFTS || !p.draft)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export async function getPost(slug: string): Promise<Post | null> {
  const file = `${slug}.md`;
  if (!postFiles().includes(file)) return null;
  const { meta, body } = readPost(file);
  if (meta.draft && !SHOW_DRAFTS) return null;

  const html = String(
    await unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMath)
      .use(remarkRehype)
      .use(rehypeSlug)
      .use(rehypeKatex)
      .use(rehypeStringify)
      .process(body),
  );
  return { ...meta, html };
}

export function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
