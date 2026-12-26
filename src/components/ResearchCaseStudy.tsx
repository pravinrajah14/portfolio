import type { CaseStudy } from "@/lib/project-case-studies";

const sections = [
  ["starting-point", "Starting point"],
  ["existing-research-and-motivation", "Existing research"],
  ["ideas-and-technical-approach", "Technical approach"],
  ["experiments", "Experiments"],
  ["current-conclusions", "Conclusions"],
];

export default function ResearchCaseStudy({ study }: { study: CaseStudy }) {
  const dateText = new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  }).format(new Date(study.updatedAt));

  return (
    <article aria-label="Research case study" className="pb-12">
      <div className="mb-6">
        <p className="text-sm text-neutral-500">
          Research case study · Evidence through <time dateTime={study.updatedAt}>{dateText}</time>
          {" · "}<code>{study.commit.slice(0, 7)}</code>
        </p>
      </div>
      <nav aria-label="Case study sections" className="border-b border-black/10 pb-5 mb-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {sections.map(([id, label]) => (
          <a className="text-neutral-600 hover:text-black underline underline-offset-4 decoration-black/20" key={id} href={`#study-${id}`}>{label}</a>
        ))}
        <a className="text-neutral-600 hover:text-black underline underline-offset-4 decoration-black/20" href="#live-readme">Full README</a>
      </nav>
      <div className="prose prose-neutral max-w-none break-words prose-headings:font-display prose-headings:tracking-tight prose-h2:scroll-mt-24 prose-h2:border-b prose-h2:border-black/10 prose-h2:pb-3 prose-h3:scroll-mt-24 prose-a:underline-offset-4 prose-img:rounded-lg prose-pre:overflow-x-auto prose-table:text-sm overflow-x-auto"
        dangerouslySetInnerHTML={{ __html: study.html }} />
    </article>
  );
}
