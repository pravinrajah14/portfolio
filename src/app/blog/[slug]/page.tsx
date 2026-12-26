import "katex/dist/katex.min.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/sections/Nav";
import StageBadge from "@/components/StageBadge";
import { getAllPosts, getPost, formatDate, projectHref, PROJECTS } from "@/lib/blog";

export const dynamicParams = false;

export function generateStaticParams() {
  const slugs = getAllPosts().map((p) => ({ slug: p.slug }));
  // `output: "export"` refuses an empty list, which is the case until the
  // first post is published. The placeholder renders as a 404.
  return slugs.length > 0 ? slugs : [{ slug: "_none" }];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) return {};
  return { title: `${post.title} · Pravin Rajah`, description: post.summary };
}

export default async function PostPage({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const project = PROJECTS[post.project];

  // Other posts in the same project, oldest first, so a reader can follow the arc.
  const series = getAllPosts()
    .filter((p) => p.project === post.project)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-6">
        <article className="pt-16 pb-12">
          <Link href="/blog/" className="text-sm text-neutral-400 hover:text-black transition-colors">
            &larr; Research log
          </Link>

          <header className="mt-8 mb-10">
            <div className="flex flex-wrap items-center gap-3 mb-4 text-sm text-neutral-500">
              <span className="font-mono">{formatDate(post.date)}</span>
              <a
                href={project.repo || (project.active ? projectHref(post.project) : "/blog/")}
                target="_blank"
                rel="noreferrer"
                className="font-mono hover:text-black transition-colors"
              >
                {project.name}
                {post.commit && ` @ ${post.commit.slice(0, 7)}`}
              </a>
              <StageBadge stage={post.stage} draft={post.draft} />
            </div>
            <h1 className="font-display text-4xl md:text-5xl font-bold text-black tracking-tight leading-[1.1]">
              {post.title}
            </h1>
          </header>

          <div
            className="prose prose-neutral max-w-none prose-headings:font-display prose-headings:tracking-tight prose-a:underline-offset-4 prose-pre:bg-neutral-900 prose-img:rounded-lg"
            dangerouslySetInnerHTML={{ __html: post.html }}
          />
        </article>

        {series.length > 1 && (
          <aside className="pb-20 border-t border-black/10 pt-8">
            <div className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500 mb-4">
              More on{" "}
              {project.active ? (
                <Link href={projectHref(post.project)} className="hover:text-black">
                  {project.name}
                </Link>
              ) : (
                project.name
              )}
            </div>
            <ol className="flex flex-col gap-2 text-sm">
              {series.map((p) => (
                <li key={p.slug} className="flex gap-3">
                  <span className="font-mono text-neutral-400 shrink-0">{formatDate(p.date)}</span>
                  {p.slug === post.slug ? (
                    <span className="text-black">{p.title}</span>
                  ) : (
                    <Link href={`/blog/${p.slug}/`} className="text-neutral-500 hover:text-black">
                      {p.title}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </aside>
        )}
      </main>
    </>
  );
}
