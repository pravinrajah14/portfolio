import Link from "next/link";
import { ArrowDownToLine, ArrowUpRight } from "lucide-react";
import Nav from "@/components/sections/Nav";
import { profile, type Exp, type Proj } from "@/data/profile";
import { projectHref } from "@/lib/blog";

export const metadata = {
  title: "Resume | Pravin Rajah",
  description: "Education, professional experience, research projects, leadership and technical skills.",
};

const featured = ["chess-variants", "circuit-evaluation", "pintos"];
const projectLabels: Record<string, string> = {
  "chess-variants": "CS 182 Research Paper",
  "circuit-evaluation": "Python",
  pintos: "C, x86",
};

const metric = /(under 1 second|24-hour data-staleness SLA|8 weeks versus a 12-week estimate|4 consultants|10-week technical roadmap|3,300\+ trails|100\+ articles and papers|sub-second query responses|13 variants|494M-parameter|32 independent simulated game outcomes|over 8x more|87%|20 test circuits|30-second|1% normalized RMS error|0\.16%|all 20 circuits|0\.189%|6\.19 seconds|60\+ prospective members|30\+ events|10\+ new event formats|50\+ officers|9 committees)/g;

function BulletList({ bullets }: { bullets: string[] }) {
  return (
    <ul className="resume-bullets">
      {bullets.map((bullet) => (
        <li key={bullet}>
          {bullet.split(metric).map((part, i) => i % 2 === 1 ? <strong key={i}>{part}</strong> : part)}
        </li>
      ))}
    </ul>
  );
}

function Experience({ entry }: { entry: Exp }) {
  return (
    <article className="resume-entry">
      <div className="resume-entry-top">
        <div>
          <h3>{entry.title}</h3>
          <p className="resume-organization">{entry.org} <span>· {entry.location}</span></p>
        </div>
        <span className="resume-date">{entry.start} - {entry.end}</span>
      </div>
      <BulletList bullets={entry.bullets} />
    </article>
  );
}

function ResearchProject({ project }: { project: Proj }) {
  return (
    <article className="resume-entry">
      <div className="resume-entry-top">
        <div>
          <h3>{project.name}</h3>
          <p className="resume-organization">{project.key === "chess-variants" ? <a href="/projects/chess-variants-paper.pdf" target="_blank" rel="noreferrer" className="underline underline-offset-2">{projectLabels[project.key]} (PDF)</a> : projectLabels[project.key]}</p>
        </div>
        {project.key !== "pintos" && (
          <Link className="resume-project-link" href={projectHref(project.key)}>
            Case study <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        )}
      </div>
      <BulletList bullets={project.bullets} />
    </article>
  );
}

export default function ResumePage() {
  const projects = featured.map((id) => profile.projects.find((p) => p.key === id)!);
  return (
    <>
      <Nav />
      <main className="resume-web">
        <header className="resume-web-header">
          <div>
            <Link className="resume-back" href="/">← Personal portfolio</Link>
            <h1>{profile.name}</h1>
            <p>{profile.location} · UC Berkeley EECS · May 2028</p>
            <div className="resume-contact">
              <a href={`mailto:${profile.email}`}>Email</a>
              <a href={profile.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
              <a href={profile.links.github} target="_blank" rel="noreferrer">GitHub</a>
            </div>
          </div>
          <a className="resume-download" href="/Resume.pdf" download="Pravin_Rajah_Resume.pdf">
            <ArrowDownToLine size={17} aria-hidden="true" /> Download PDF
          </a>
        </header>
        <div className="resume-columns">
          <div className="resume-main-column">
            <section aria-labelledby="resume-experience">
              <h2 id="resume-experience">Professional experience</h2>
              {profile.experience.map((entry) => <Experience key={entry.org + entry.title} entry={entry} />)}
            </section>
            <section aria-labelledby="resume-projects">
              <h2 id="resume-projects">Research and projects</h2>
              {projects.map((project) => <ResearchProject key={project.key} project={project} />)}
            </section>
          </div>
          <aside className="resume-sidebar">
            <section aria-labelledby="resume-education">
              <h2 id="resume-education">Education</h2>
              <h3>{profile.education.school}</h3>
              <p>{profile.education.degree}</p>
              <p className="resume-date">Expected {profile.education.gradDate}</p>
              <p className="resume-sidebar-label">Honors & memberships</p>
              <p>{profile.education.awards.join(" · ")}</p>
              <p className="resume-sidebar-label">Relevant coursework</p>
              <p>{profile.skills.courses.join(", ")}</p>
            </section>
            <section aria-labelledby="resume-skills">
              <h2 id="resume-skills">Technical skills</h2>
              {([
                ["Languages", profile.skills.languages],
                ["ML / AI", profile.skills.ml],
                ["Systems & tools", profile.skills.systems],
              ] as const).map(([label, items]) => (
                <div className="resume-skill-group" key={label}>
                  <h3>{label}</h3>
                  <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
                </div>
              ))}
            </section>
            <section aria-labelledby="resume-leadership">
              <h2 id="resume-leadership">Leadership</h2>
              {profile.leadership.map((entry) => <Experience key={entry.org} entry={entry} />)}
            </section>
          </aside>
        </div>
        <footer className="resume-web-footer">
          <Link href="/">Back to the personal portfolio</Link>
          <a href="/Resume.pdf" target="_blank" rel="noreferrer">View original one-page PDF <ArrowUpRight size={13} aria-hidden="true" /></a>
        </footer>
      </main>
    </>
  );
}
