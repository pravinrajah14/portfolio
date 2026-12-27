import Link from "next/link";
import Nav from "@/components/sections/Nav";
import LiveReadme from "@/components/LiveReadme";
import { renderReadme, type ReadmeSnapshot } from "@/lib/readme";

export const metadata = {
  title: "AI Agent Evaluation: Circuit Simulation | Pravin Rajah",
  description: "A constrained numerical computing benchmark for evaluating coding agents.",
};

const draft: ReadmeSnapshot = {
  repository: "pravinrajah14/circuit-agent-evals",
  commit: "",
  updatedAt: "2026-12-26T00:00:00Z",
  markdown: "# Circuit Agent Evaluation\n\nAn AI coding benchmark I designed around a numerical computing problem: building an accurate and efficient transient circuit simulator using only standard-library Python.\n\nI wanted to explore how to construct a meaningful coding-agent evaluation where the solution must satisfy both a correctness constraint and a computational budget, rather than simply produce code that runs.\n\n## Benchmark design\n\n- 20 authored circuits, including 17 long-running nonlinear cases spanning roughly 100,000 to 400,000 oscillation cycles.\n- 30-second runtime limit per circuit on one CPU core.\n- At most 1% normalized RMS error at every probed node.\n- An automated grader that checks output validity, runtime and numerical error independently for each case.\n\n## Numerical approach\n\nThe reference design used higher-order implicit integration and adaptive cycle acceleration. Long-running nonlinear oscillators are challenging because a changing operating point can alter the period and amplitude, making naive cycle skipping inaccurate.\n\nI worked on the task specification, circuit selection, grading rules and reference validation. The validation approach included tighter integration tolerances and comparison with a separate C solver. Implementation and research were AI-assisted.\n\n## Results: reference validation\n\nThese are numerical validation results for the solver and circuit suite I developed, not scores from external agent evaluations.\n\n| Check | Result |\n| --- | ---: |\n| Independent direct integration of 7 free-running circuits (original authoring notes) | Agreement within 0.16% |\n| Tighter-tolerance diagnostic on 17 long-running circuits (original authoring notes) | Maximum discrepancy 0.107% |\n| Local reference recheck on all 20 version 6 circuits (Dec 26) | 20/20 passed |\n| Worst normalized RMS error in local recheck | 0.189% (limit: 1%) |\n| Slowest local circuit | 6.19 s (limit: 30 s) |\n\nThe December 26 recheck was a later AI-assisted verification of the archived reference, run sequentially on an Apple Silicon Mac with Python 3.10.5. Local wall-clock timing is hardware-dependent; CPU affinity was not enforced. These results establish feasibility for the local reference on this finite test suite, not general simulator performance.\n\nSee [validation results](docs/validation-results.md) for details, measurement definitions and limitations.\n\n## What I learned\n\nA useful numerical benchmark needs a credible reference, explicit accuracy and runtime requirements, and cases that stress meaningful numerical failure modes. A computational shortcut is only useful if it preserves the trajectory sufficiently well at every measured node.\n\n- [Technical report](docs/technical-report.md): motivation, numerical methods, task design and validation.\n- [Design iterations](docs/version-history.md): how the problem evolved.\n- [Contributions and scope](docs/contributions.md): what this project represents.\n\n## Repository scope\n\nThis is a public write-up of my own project work, not a runnable release of the assessment. The original solver, grader, circuit fixtures and expected trajectories remain private. No external agent submissions or third-party evaluation results are included. No model was trained.\n",
};

export default async function CircuitEvaluationPage() {
  const initial = { ...draft, html: await renderReadme(draft) };
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-3xl px-6 pt-16 pb-20">
        <Link href="/#active" className="text-sm text-neutral-500 hover:text-black">
          ← Selected projects
        </Link>
        <header className="mt-8 mb-10">
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight mb-4">
            AI Agent Evaluation: Circuit Simulation
          </h1>
          <p className="text-lg text-neutral-600">
            What happens when a coding agent needs to be both numerically correct and computationally efficient?
          </p>
          <p className="text-sm text-neutral-500 mt-4">
            December 2026 · Last updated <time dateTime="2026-12-26">December 26, 2026</time>
          </p>
          <p className="text-sm text-neutral-500 mt-1">Independent project write-up. The original solver, grader and circuit fixtures remain private.</p>
          <a className="personal-link mt-4" href="https://github.com/pravinrajah14/circuit-agent-evals" target="_blank" rel="noopener noreferrer">Technical write-up on GitHub</a>
        </header>
        <LiveReadme initial={initial} narrativeCommit="">
        <article className="prose prose-neutral max-w-none prose-headings:font-display">
          <h2>Starting point</h2>
          <p>
            I wanted an agent evaluation task where writing code that runs is not enough. A circuit
            simulator seemed like an interesting direction because a seemingly reasonable numerical
            method can produce the wrong trajectory or take too long. For a long-running nonlinear
            oscillator, small phase and amplitude errors can accumulate across repeated cycles.
          </p>
          <h2>Existing methods and motivation</h2>
          <p>
            Stiff ordinary differential equation solvers, adaptive time stepping and cycle
            acceleration offer different ways to balance accuracy and cost. For the reference,
            implicit Radau integration and adaptive cycle acceleration provided a practical approach
            to generating reliable trajectories. The benchmark challenged agents to find their own
            solution under a standard-library-only constraint, rather than giving them this reference
            algorithm as the expected implementation.
          </p>
          <h2>Ideas and technical approach</h2>
          <p>
            I worked on defining the task, the automated grader and validating the reference solver.
            Each of the 20 test circuits had a per-case runtime budget of 30 seconds on a single CPU
            core and a normalized RMS error tolerance of 1% at every probed node. Meeting only one
            of those constraints was not sufficient to pass a test.
          </p>
          <p>
            To check the reference, we compared results against tighter integration tolerances and
            a separate C solver. The key design consideration was that failures should reflect the
            agent’s implementation rather than an inaccurate reference or an impossible runtime
            target.
          </p>
          <h2>How the design evolved</h2>
          <p>
            The early design included short transients, sharp waveform edges and high-Q ringing.
            I shifted the emphasis toward longer nonlinear simulations because the central
            challenge was preserving accuracy while avoiding unnecessary computation.
            Of the 20 authored circuits, 17 spanned roughly 100,000 to 400,000 cycles.
          </p>
          <h2>Reference validation</h2>
          <p>
            The reference design combined implicit integration with adaptive cycle acceleration.
            It used tighter-tolerance comparisons and independent direct integration as checks.
            An independent every-cycle check of seven free-running circuits agreed with the expected trajectories
            within 0.16%, according to my original authoring notes. Tightened tolerances across all 17
            long cases changed the result by at most 0.107%.
          </p>
          <figure className="not-prose my-8 rounded-xl border border-neutral-200 p-5">
            <figcaption className="font-semibold mb-4">Local reference recheck, December 26</figcaption>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div><p className="text-3xl font-semibold">20/20</p><p className="text-sm text-neutral-600">Circuits passed</p></div>
              <div><p className="text-3xl font-semibold">0.189%</p><p className="text-sm text-neutral-600">Worst normalized RMS error</p></div>
              <div><p className="text-3xl font-semibold">6.19 s</p><p className="text-sm text-neutral-600">Slowest circuit</p></div>
            </div>
            <div className="space-y-4">
              <div>
                <p className="text-sm flex justify-between gap-4"><span>Worst error: 0.189%</span><span>Limit: 1%</span></p>
                <div className="bg-neutral-100 rounded h-3 mt-2" aria-hidden="true"><div className="h-3 rounded bg-neutral-700" style={{width: "18.9%"}} /></div>
              </div>
              <div>
                <p className="text-sm flex justify-between gap-4"><span>Slowest runtime: 6.19 s</span><span>Limit: 30 s</span></p>
                <div className="bg-neutral-100 rounded h-3 mt-2" aria-hidden="true"><div className="h-3 rounded bg-neutral-700" style={{width: "20.63%"}} /></div>
              </div>
            </div>
            <p className="text-xs text-neutral-500 mt-5">Later AI-assisted archival recheck on Apple Silicon, Python 3.10.5, sequential processes. CPU affinity was not enforced. Runtime is machine-dependent. Original solver, tests and raw trajectories remain private.</p>
          </figure>
          <h2>Current conclusions</h2>
          <p>
            I found that the most interesting part of designing this task was specifying what
            numerical correctness actually means when a circuit's frequency and operating point
            can change over time. A shortcut must preserve the trajectory rather than just
            produce plausible-looking oscillations. A future experiment could quantify how
            cycle acceleration error changes as the operating point drifts.
          </p>
          <p>
            This project involved benchmark design, AI-assisted implementation, numerical
            methods and reference validation. It did not involve training a model. My write-up
            focuses on the work I did to build the assessment.
          </p>
        </article>
        </LiveReadme>
        <Link href="/resume/" className="personal-link mt-8">Back to resume</Link>
      </main>
    </>
  );
}
