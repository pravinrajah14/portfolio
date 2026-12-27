import test from "node:test";
import assert from "node:assert/strict";
import { resolveReadmeUrl, renderReadme, refreshReadme } from "../src/lib/readme.ts";

const sha = "a".repeat(40), newer = "b".repeat(40);
const snapshot = { repository: "pravinrajah14/jev-exploration", commit: sha,
  updatedAt: "2026-12-23T07:28:11Z", markdown: "# Old" };
const response = (body, status = 200) => new Response(JSON.stringify(body), { status });
const commit = (sha) => [{ sha, commit: { committer: { date: "2026-12-25T17:00:00Z" } } }];

test("relative README links and images are pinned to its commit", () => {
  assert.equal(resolveReadmeUrl("docs/results.md", false, snapshot),
    `https://github.com/pravinrajah14/jev-exploration/blob/${sha}/docs/results.md`);
  assert.equal(resolveReadmeUrl("assets/plot.png", true, snapshot),
    `https://raw.githubusercontent.com/pravinrajah14/jev-exploration/${sha}/assets/plot.png`);
  assert.equal(resolveReadmeUrl("#results", false, snapshot), "#results");
});

test("local snapshots only link packaged images and safe external URLs", () => {
  const local = { ...snapshot, repository: null };
  assert.equal(resolveReadmeUrl("assets/clipping_study.png", true, local), "/projects/clipping-study.png");
  assert.equal(resolveReadmeUrl("docs/private.md", false, local), undefined);
  assert.equal(resolveReadmeUrl("javascript:alert(1)", false, snapshot), undefined);
  assert.equal(resolveReadmeUrl("data:text/html,hi", true, snapshot), undefined);
});

test("markdown renders tables, images, headings without executable HTML", async () => {
  const html = await renderReadme({ ...snapshot, markdown:
    "# Results\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n![Plot](assets/plot.png)\n\n[bad](javascript:alert%281%29)\n\n<script>alert(1)</script>" });
  assert.match(html, /<table>/);
  assert.match(html, /id="results"/);
  assert.match(html, new RegExp(`raw.githubusercontent.com/pravinrajah14/jev-exploration/${sha}/assets/plot.png`));
  assert.doesNotMatch(html, /<script|href="javascript:/i);
});

test("unchanged README only requests commit history", async () => {
  let calls = 0;
  const result = await refreshReadme(snapshot, undefined, async (url) => {
    assert.match(url, /commits\?path=README.md/); calls++; return response(commit(sha));
  });
  assert.equal(calls, 1); assert.equal(result.markdown, snapshot.markdown);
});

test("new README content and timestamp are fetched from one immutable commit", async () => {
  const markdown = "# Updated: résumé";
  const calls = [];
  const result = await refreshReadme(snapshot, undefined, async (url) => {
    calls.push(url);
    return calls.length === 1 ? response(commit(newer)) :
      response({ encoding: "base64", content: Buffer.from(markdown).toString("base64") });
  });
  assert.equal(calls.length, 2);
  assert.match(calls[1], new RegExp(`ref=${newer}$`));
  assert.equal(result.commit, newer);
  assert.equal(result.updatedAt, "2026-12-25T17:00:00Z");
  assert.equal(result.markdown, markdown);
});

test("rate limits preserve snapshot; local projects never make network requests", async () => {
  await assert.rejects(refreshReadme(snapshot, undefined, async () => response({}, 403)), /403/);
  await assert.rejects(refreshReadme(snapshot, undefined, async () => response([{}])), /Invalid/);
  const local = { ...snapshot, repository: null };
  assert.equal(await refreshReadme(local, undefined, async () => { throw Error("unexpected fetch"); }), local);
});

test("case study headings have independent navigation anchors", async () => {
  const html = await renderReadme({ ...snapshot, markdown: "## Starting point\n\n## Experiments" }, "study-");
  assert.match(html, /id="study-starting-point"/);
  assert.match(html, /id="study-experiments"/);
});

test("the final chess paper figure resolves locally without changing other repository links", async () => {
  const chess = { ...snapshot, repository: "anushar27/cs182-chess" };
  const path = "/projects/chess-context-gain.png";
  assert.equal(resolveReadmeUrl(path, true, chess), path);
  assert.equal(resolveReadmeUrl(path, true, snapshot),
    `https://raw.githubusercontent.com/pravinrajah14/jev-exploration/${sha}${path}`);
  const html = await renderReadme({ ...chess, markdown: `![Context gains](${path})` });
  assert.match(html, /src="\/projects\/chess-context-gain\.png"/);
});

test("an unpublished README draft refreshes to the first public commit", async () => {
  const draft = { ...snapshot, commit: "", markdown: "# Draft" };
  const result = await refreshReadme(draft, undefined, async (url) =>
    url.includes("/commits?") ? response(commit(newer)) :
      response({ encoding: "base64", content: btoa("# Published") }));
  assert.equal(result.commit, newer);
  assert.equal(result.markdown, "# Published");
});
