import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import type { Root, Element, RootContent } from "hast";

export type ReadmeSnapshot = {
  repository: string | null;
  commit: string;
  updatedAt: string;
  markdown: string;
};

export type RenderedReadme = ReadmeSnapshot & { html: string };

const SHA = /^[a-f0-9]{40}$/i;
const REPOSITORY = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const MAX_README_BYTES = 500_000;

export function resolveReadmeUrl(
  value: string,
  image: boolean,
  source: Pick<ReadmeSnapshot, "repository" | "commit">,
): string | undefined {
  const url = value.trim();
  if (!url || /[\u0000-\u001f\u007f]/.test(url)) return undefined;
  if (url.startsWith("#")) return image ? undefined : url;
  // Only HTTP(S) links and mailto (links, never images) are allowed.
  if (/^[a-z][a-z\d+.-]*:/i.test(url) || url.startsWith("//")) {
    try {
      const parsed = new URL(url, "https://github.com/");
      if (parsed.protocol === "https:" || (!image && ["http:", "mailto:"].includes(parsed.protocol))) {
        return parsed.href;
      }
    } catch { /* invalid URL */ }
    return undefined;
  }
  // Packaged figure from the final chess manuscript, not the older README.
  if (image && source.repository === "anushar27/cs182-chess" &&
      url === "/projects/chess-context-gain.png") return url;
  if (!source.repository) {
    // Local compression snapshot: its plot is the only packaged relative asset.
    // Do not invent links to documentation in an unavailable repository.
    return image && url.replace(/^\.\//, "") === "assets/clipping_study.png"
      ? "/projects/clipping-study.png"
      : undefined;
  }
  if (!REPOSITORY.test(source.repository) || !SHA.test(source.commit)) return undefined;
  const path = new URL(url.replace(/^\/+/, ""), "https://relative.invalid/README.md");
  if (path.origin !== "https://relative.invalid") return undefined;
  const base = image
    ? `https://raw.githubusercontent.com/${source.repository}/${source.commit}`
    : `https://github.com/${source.repository}/${path.pathname.endsWith("/") ? "tree" : "blob"}/${source.commit}`;
  return base + path.pathname + path.search + path.hash;
}

function readmeLinks(source: ReadmeSnapshot) {
  return (tree: Root) => {
    function walk(node: Root | RootContent) {
      if (node.type === "element") {
        const el = node as Element;
        if (el.tagName === "a" || el.tagName === "img") {
          const image = el.tagName === "img";
          const attr = image ? "src" : "href";
          const original = el.properties[attr];
          const resolved = typeof original === "string" ? resolveReadmeUrl(original, image, source) : undefined;
          if (resolved) el.properties[attr] = resolved;
          else {
            delete el.properties[attr];
            if (image) {
              el.tagName = "span";
              el.children = [{ type: "text", value: String(el.properties.alt || "") }];
              delete el.properties.alt;
            } else {
              el.tagName = "span";
            }
          }
          if (el.tagName === "img") el.properties.loading = "lazy";
        }
      }
      if ("children" in node) node.children.forEach(walk);
    }
    walk(tree);
  };
}

export async function renderReadme(source: ReadmeSnapshot, headingPrefix = ""): Promise<string> {
  // Raw HTML is intentionally disabled. Only parsed Markdown elements are
  // emitted; the URL pass strips unsafe protocols before serialization.
  return String(await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype)
    .use(rehypeKatex, { trust: false })
    .use(rehypeSlug, { prefix: headingPrefix })
    .use(readmeLinks, source)
    .use(rehypeStringify)
    .process(source.markdown));
}

type GitHubCommit = { sha?: string; commit?: { committer?: { date?: string } } };

export async function refreshReadme(
  snapshot: ReadmeSnapshot,
  signal?: AbortSignal,
  fetcher: typeof fetch = fetch,
): Promise<ReadmeSnapshot> {
  if (!snapshot.repository || !REPOSITORY.test(snapshot.repository)) return snapshot;
  const api = `https://api.github.com/repos/${snapshot.repository}`;
  const opts: RequestInit = { cache: "no-store", signal };
  // No branch is hardcoded: GitHub lists commits from the default branch.
  const history = await fetcher(`${api}/commits?path=README.md&per_page=1`, opts);
  if (!history.ok) throw new Error(`README history unavailable (${history.status})`);
  const commits: GitHubCommit[] = await history.json();
  const latest = commits[0];
  const sha = latest?.sha;
  const updatedAt = latest?.commit?.committer?.date;
  if (!sha || !SHA.test(sha) || !updatedAt || !Number.isFinite(Date.parse(updatedAt))) {
    throw new Error("Invalid README commit metadata");
  }
  if (sha === snapshot.commit) return { ...snapshot, updatedAt };
  // Fetch content by immutable commit, not by a moving branch. A push between
  // these requests cannot make the shown content and date disagree.
  const file = await fetcher(`${api}/contents/README.md?ref=${sha}`, opts);
  if (!file.ok) throw new Error(`README unavailable (${file.status})`);
  const body = await file.json();
  if (body.encoding !== "base64" || typeof body.content !== "string" ||
      body.content.length > MAX_README_BYTES * 2) throw new Error("Unsupported README content");
  const bytes = Uint8Array.from(atob(body.content.replace(/\s/g, "")), (c) => c.charCodeAt(0));
  if (bytes.length > MAX_README_BYTES) throw new Error("README too large");
  const markdown = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  return { repository: snapshot.repository, commit: sha, updatedAt, markdown };
}
