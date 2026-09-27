import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import Nav from "@/components/sections/Nav";
import StageBadge from "@/components/StageBadge";
import { activeProjectKeys, formatDate } from "@/lib/blog";
import { getActiveProject } from "@/lib/projects";

// Only active projects get a page (PROJECTS[key].active in src/lib/blog.ts).
export const dynamicParams = false;

export function generateStaticParams() {
  return activeProjectKeys().map((project) => ({ project }));
}

type Props = { params: Promise<{ project: string }> };

export async function generateMetadata({ params }: Props) {
  const p = getActiveProject((await params).project);
  if (!p) return {};
  return { title: `${p.card.name} · Pravin Rajah`, description: p.status };
}

export default async function ProjectPage({ params }: Props) {
  const p = getActiveProject((await params).project);
  if (!p) notFound();

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-6">
        <section className="pt-16 pb-12">
          <Link href="/#active" className="text-sm text-neutral-400 hover:text-black transition-colors">
            &larr; Active projects
          </Link>

          <div className="mt-8 mb-3 text-xs font-mono uppercase tracking-[0.2em] text-neutral-400">
            {p.name}
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-black tracking-tight leading-[1.1] mb-6">
            {p.card.name}
          </h1>

          {p.status && (
            <p className="text-lg text-black leading-relaxed mb-6">
              <span className="text-neutral-500">Now: </span>
              {p.status}
            </p>
          )}

          <ul className="space-y-2 mb-6">
            {p.card.bullets.map((b, i) => (
              <li key={i} className="flex gap-3 text-neutral-500 leading-relaxed">
                <span className="text-neutral-400 shrink-0">▸</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <a
            href={p.repo}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm text-black border-b border-black/40 hover:border-black transition-colors pb-0.5"
          >
            Code and full README on GitHub <ArrowUpRight size={14} />
          </a>
        </section>

        <section className="pb-20">
          <div className="flex items-center gap-4 mb-8">
            <span className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500 shrink-0">
              Research log
            </span>
            <div className="flex-1 h-px bg-black/10" />
          </div>

          {p.posts.length === 0 ? (
            <p className="text-neutral-400">No posts yet.</p>
          ) : (
            <ol className="flex flex-col gap-7">
              {p.posts.map((post) => (
                <li key={post.slug}>
                  <Link href={`/blog/${post.slug}/`} className="group block">
                    <div className="flex flex-wrap items-center gap-3 mb-1.5">
                      <span className="text-sm text-neutral-500 font-mono">{formatDate(post.date)}</span>
                      <StageBadge stage={post.stage} draft={post.draft} />
                    </div>
                    <div className="font-display font-semibold text-lg text-black group-hover:underline underline-offset-4">
                      {post.title}
                    </div>
                    <p className="text-neutral-500 text-sm mt-1 leading-relaxed">{post.summary}</p>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>
    </>
  );
}
