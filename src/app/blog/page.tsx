import Link from "next/link";
import Nav from "@/components/sections/Nav";
import StageBadge from "@/components/StageBadge";
import { getAllPosts, formatDate, projectHref, PROJECTS } from "@/lib/blog";

export const metadata = {
  title: "Research log · Pravin Rajah",
  description: "Notes on my research projects, written at each stage: questions, predictions, results, and dead ends.",
};

export default function BlogIndex() {
  const posts = getAllPosts();
  const byProject = Object.keys(PROJECTS)
    .map((key) => ({ key, ...PROJECTS[key], posts: posts.filter((p) => p.project === key) }))
    .filter((g) => g.posts.length > 0);

  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-6">
        <section className="pt-20 pb-12">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-black tracking-tight mb-4">
            Research log
          </h1>
          <p className="text-neutral-500 text-lg leading-relaxed max-w-xl">
            Notes on each project as it goes: the question, what I predicted before measuring, what
            actually happened, and what didn&apos;t work.
          </p>
        </section>

        {byProject.length === 0 && (
          <p className="text-neutral-400 pb-20">Nothing published yet.</p>
        )}

        {byProject.map((group) => (
          <section key={group.key} className="pb-14">
            <div className="flex items-center gap-4 mb-6">
              {/* Active projects link to their page; inactive ones to the repo. */}
              <a
                href={group.active ? projectHref(group.key) : group.repo || "/blog/"}
                {...(group.active ? {} : { target: "_blank", rel: "noreferrer" })}
                className="font-display text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500 hover:text-black shrink-0"
              >
                {group.name}
              </a>
              <div className="flex-1 h-px bg-black/10" />
            </div>
            <ul className="flex flex-col gap-7">
              {group.posts.map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}/`} className="group block">
                    <div className="flex flex-wrap items-center gap-3 mb-1.5">
                      <span className="text-sm text-neutral-500 font-mono">{formatDate(p.date)}</span>
                      <StageBadge stage={p.stage} draft={p.draft} />
                    </div>
                    <div className="font-display font-semibold text-lg text-black group-hover:underline underline-offset-4">
                      {p.title}
                    </div>
                    <p className="text-neutral-500 text-sm mt-1 leading-relaxed">{p.summary}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
