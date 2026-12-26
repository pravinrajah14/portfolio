## Portfolio available at: [pravinrajah.netlify.app](https://pravinrajah.netlify.app/)

### Research case studies and README synchronization

Each featured research project has a page at `/projects/<project-key>/`.
Long-form research narratives live in `content/case-studies/`, with a starting
point, prior research, hypotheses, experiments and conclusions. Each narrative
is pinned to an independently declared evidence commit/date; a live README update
does not silently change the narrative's date or claims. When the versions differ,
the project page explicitly flags that the case study needs review.

The static export includes a verified README snapshot in `content/projects/`
with the commit SHA and commit date. Public projects check the GitHub API in
the browser on page load, every five minutes while visible, and when Refresh
is clicked. The latest commit affecting `README.md` determines the displayed
date; the content and relative asset URLs use that same immutable commit.
No GitHub token is needed or stored.

If GitHub is unavailable or rate-limited, the last available README remains
visible with a fallback status. Raw HTML is not rendered, and links with unsafe
protocols are stripped. GitHub-relative links and Markdown images are resolved
against the source commit.

The featured chess case study summarizes the coauthored December 12 CS 182
final manuscript. Its synchronized README comes from the public team
repository, not a private coursework repository.

Model compression is currently a local-only snapshot. Its packaged chart can
be displayed, but its relative documentation links are intentionally inert.
After the repository becomes public, update its snapshot's `repository`
to `owner/repo` and set the repo URL in `src/lib/blog.ts` and
`src/data/profile.ts`. Do not point the page at a private repository.
To refresh a local-only snapshot, copy the committed README, commit SHA and
commit date into its JSON file; never label uncommitted text as a commit.

Run the README regression tests using Node.js 22.18+ (or Node 24):

```sh
node --test tests/readme.test.mjs
```
