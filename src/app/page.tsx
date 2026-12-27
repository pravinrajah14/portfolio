import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import Nav from "@/components/sections/Nav";
import { profile } from "@/data/profile";
import { getActiveProjects } from "@/lib/projects";
import { projectHref } from "@/lib/blog";

const otherStudies: Record<string, string> = {
  "model-compression": "I wanted to see whether carefully choosing which layers receive more bits could recover accuracy without increasing precision everywhere. Selectively upgrading 0.396% of ResNet-18 weights took simulated quantized accuracy from 36.87% to 54.59%.",
  "jev-gate": "I wanted to see when a small model should defer to another model, and whether confidence is actually a helpful signal. This experiment looks at routing and calibration in a controlled synthetic setting.",
  sim_exploration: "I got curious about whether I could estimate the cost of a training step without running it. I built an analytical model and checked it against accelerator mappings and NVIDIA T4 timings.",
};

function ProjectLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link className="personal-link" href={href}>{children} <ArrowUpRight size={14} aria-hidden="true" /></Link>;
}

export default function Page() {
  const active = getActiveProjects();
  const chess = active.find((p) => p.key === "chess-variants")!;
  const other = active.filter((p) => p.key in otherStudies);

  return (
    <>
      <Nav />
      <main className="personal-home">
        <section id="about" className="personal-intro">
          <h1>Hi, I’m Pravin.</h1>
          <p className="personal-lead">
            I’m studying Electrical Engineering and Computer Science at UC Berkeley, and I’m interested
            in how machine learning models actually work.
          </p>
          <p>
            I like learning the theory behind models, then coming up with small experiments to see how
            those ideas hold up in practice. Lately I’ve been interested in in-context learning, model
            compression, efficient inference and agents. Most of the research here is just work I do
            on my own time because I find it interesting.
          </p>
          <p>
            Right now I’m working with AWS AgentCore through UpSync Consulting on policy authoring and
            agent evaluation. I was previously a software engineering intern at AWS.
          </p>
          <div className="personal-socials" aria-label="Find me online">
            <a href={`mailto:${profile.email}`}>Email</a>
            <a href={profile.links.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={profile.links.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
            <Link href="/resume/">Resume</Link>
          </div>
        </section>

        <section id="active" className="personal-section">
          <h2>Projects and research</h2>
          <article className="personal-feature">
            <div className="personal-project-heading">
              <h3><Link href={projectHref(chess.key)}>Do Example Games Teach New Rules?</Link></h3>
              <p>CS 182 research paper · December 2026 · Coauthored</p>
            </div>
            <p>
              This is probably the most interesting project I’ve worked on so far. Our question was whether
              language models actually learn a new set of rules from examples, or whether the examples just
              help them recognize something they already know. We evaluated models on unfamiliar chess variants
              to try to tease those explanations apart.
            </p>
            <figure className="personal-figure chess-figure">
              <Image src="/projects/chess-lineup.webp" alt="Standard chess, diagonal rook, short knight and antichess boards used in the benchmark" width={1376} height={404} sizes="(min-width: 860px) 760px, 94vw" priority />
              <figcaption>A few of the chess variants we used to change the rules without changing the basic game format.</figcaption>
            </figure>
            <p>
              In a matched-budget, single-seed experiment, Qwen benefited over eight times as much from
              examples after it had seen the rules during training. We also found that confidence calibration
              removed 87% of the scratch model’s apparent improvement. The paper goes into what these results
              do and don’t tell us.
            </p>
            <div className="personal-project-links">
              <ProjectLink href={projectHref(chess.key)}>Read about the paper</ProjectLink>
              <a className="personal-link" href="/projects/chess-variants-paper.pdf" target="_blank" rel="noreferrer">Full paper (PDF) <ArrowUpRight size={14} aria-hidden="true" /></a>
              <a className="personal-link" href={chess.repo} target="_blank" rel="noreferrer">Team repository <ArrowUpRight size={14} aria-hidden="true" /></a>
            </div>
          </article>

          <article className="personal-feature personal-text-project">
            <div className="personal-project-heading">
              <h3><Link href="/projects/circuit-evaluation/">Can an AI agent build a fast circuit simulator?</Link></h3>
              <p>Agent evaluation · Numerical methods · December 2026</p>
            </div>
            <p>
              I wanted to design a coding task where correctness alone was not enough. The agent had
              to build a transient circuit simulator using only standard-library Python and meet
              both numerical accuracy and runtime constraints across 20 test circuits. I worked on
              the task, grader and numerical validation of the reference. Independent checks
              agreed within 0.16%, and a later local reference recheck passed all 20 circuits.
            </p>
            <ProjectLink href="/projects/circuit-evaluation/">How I designed and validated the benchmark</ProjectLink>
          </article>

          <article id="projects" className="personal-feature personal-text-project">
            <div className="personal-project-heading">
              <h3>PintOS</h3>
              <p>Operating systems coursework · C and x86</p>
            </div>
            <p>
              I spent time implementing the parts of an operating system that we usually take for granted:
              thread scheduling and priority donation, user processes, demand paging and dynamic stack growth.
              I also worked on the file system, including extensible inodes, directories and block caching.
            </p>
          </article>
        </section>

        <section id="additional-research" className="personal-section">
          <h2>A few other things I’ve explored</h2>
          <div className="personal-notes">
            {other.map((p) => (
              <article key={p.key} className="personal-note">
                <h3><Link href={projectHref(p.key)}>{p.card.name}</Link></h3>
                <p>{otherStudies[p.key]}</p>
                <ProjectLink href={projectHref(p.key)}>Research notes</ProjectLink>
              </article>
            ))}
          </div>
        </section>

        <section id="experience" className="personal-section personal-experience">
          <h2>Where I’ve worked</h2>
          <p>
            At AWS, I spent my internship working on an internal analytics dashboard for Resilience Hub,
            mostly on the data and infrastructure side. I redesigned a legacy query pipeline so it could
            retrieve product-history metrics in under a second. I’m now back working with AWS through UpSync,
            leading a small team on agent policies, automated reasoning and evaluation.
          </p>
          <p>
            I’ve also consulted with Oracle, where I built a LangGraph agent for outdoor itineraries across
            3,300+ trails, and SAP, where I developed a retrieval-augmented research assistant. At Berkeleytime,
            I worked on course notification infrastructure.
          </p>
          <p>
            Outside engineering, I was External Vice President of Berkeley’s EECS Honor Society (HKN) and
            served on the board of Sierra Service Project.
          </p>
          <Link className="personal-link" href="/resume/">
            More details in my resume <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        </section>

        <section className="personal-section personal-background">
          <h2>A bit of background</h2>
          <p>
            I’m a Berkeley EECS student graduating in May 2028. My coursework includes machine learning,
            deep learning, computer vision, operating systems, computer architecture, probability and algorithms.
          </p>
          <details>
            <summary>Languages and tools I’ve worked with</summary>
            <dl className="personal-skills">
              {([
                ["Languages", profile.skills.languages],
                ["ML / AI", profile.skills.ml],
                ["Systems & tools", profile.skills.systems],
              ] as const).map(([label, items]) => (
                <div key={label}><dt>{label}</dt><dd>{items.join(", ")}</dd></div>
              ))}
            </dl>
          </details>
        </section>

        <footer id="contact" className="personal-footer">
          <p>If any of this sounds interesting, I’d love to hear from you.</p>
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          <span>{profile.name} · {new Date().getFullYear()}</span>
        </footer>
      </main>
    </>
  );
}
