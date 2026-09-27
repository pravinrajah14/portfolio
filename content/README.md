# Research log

Posts live in `content/blog/<slug>.md` and publish to `/blog/<slug>/`.
Templates in `content/templates/` are never published.

## Writing a post

```bash
npm run new-post -- <stage> <project> <slug> "Title"
npm run dev        # drafts are visible at http://localhost:3000/blog/
```

When it's done, set `draft: false`. The production build (`npm run build`,
which is what Netlify runs) refuses to publish a post that still has any
template prompt (`PROMPT:`) in it, and refuses a `prediction` post that has
no `commit:`.

Images go in `public/blog/<slug>/` and are embedded as
`![caption](/blog/<slug>/figure.png)`. Math works inline (`$...$`) and as
display blocks (`$$...$$`).

## Stages

| stage | when to write it | publish |
|---|---|---|
| `question` | start of a project or phase | any time |
| `prediction` | right before running an experiment | **before** measuring; don't edit numbers after |
| `checkpoint` | a milestone is done, pass or fail | after |
| `dead-end` | something looked right and wasn't | after |
| `retrospective` | end of a project or big phase | after |

## Projects

Projects are listed in `PROJECTS` in `src/lib/blog.ts`. Add one there before
writing about a new project.

- `active: true` gives the project a page at `/projects/<key>/` (description,
  current status, and its posts in order) and moves its card from "Projects"
  into the homepage's "Active projects" section. The project also needs an
  entry in `profile.projects` (`src/data/profile.ts`) with the same repo link.
- `status` is the one-line "Now:" shown on the card and the page. Update it
  when you pass a checkpoint.
- When a project wraps up, set `active: false`. Its page goes away, its card
  goes back to "Projects", and its posts stay on `/blog/`.

## sim_exploration roadmap → posts

Matches `docs/ROADMAP.md` in the sim_exploration repo.

| roadmap | post |
|---|---|
| start | `question`: why a GPU-native model, and what the fitted constants were hiding |
| Checkpoint 1 | `checkpoint` (or `dead-end`): the DRAM penalty term vs. Timeloop |
| Checkpoint 2 | `checkpoint`: which gaps closed with zero fitted constants, plus the ablation |
| before Phase 3 runs | `prediction`: L4 / A100 predictions |
| Checkpoint 3 | `checkpoint`: predictions vs. measured |
| before Phase 4d runs | `prediction`: FA2 → FA3 speedup on H100 |
| Checkpoint 4 | `checkpoint`: the FlashAttention tile model |
| Checkpoint 5 | `retrospective` |

Material you already have: the five-round chained-backward investigation in
sim_exploration's `docs/silicon_anchor.md` (`dead-end`), jev-gate's hard-routing
null result (`dead-end`), and roadside-headway's auto-labeling bias (`dead-end`).
