# Portfolio

Source for my personal site: **[pravinrajah.netlify.app](https://pravinrajah.netlify.app/)**

It covers my experience and projects, and includes a research log written in Markdown.

## Tech stack

Next.js (static export), React, TypeScript, and Tailwind CSS. Posts support GitHub-flavored Markdown and KaTeX math.

## Development

Requires Node.js 20 or later.

```bash
npm install
npm run dev      # http://localhost:3000, drafts included
npm run lint
npm run build    # static site in out/, drafts excluded
```

## Project structure

| Path | Contents |
|---|---|
| `src/data/profile.ts` | Experience, projects, and skills shown on the home page |
| `src/app/`, `src/components/` | Pages and UI components |
| `content/blog/` | Research log posts |
| `content/templates/` | Templates for new posts |
| `public/` | Résumé and images |

To write a post, see the [research log guide](content/README.md).
