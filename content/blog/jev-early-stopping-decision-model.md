---
title: "Can a decision model make an agent cheaper? Eight rounds on early stopping"
date: "2026-10-05"
project: "agent-early-stopping"
stage: checkpoint
summary: "A simple rule (stop the agent at its first successful edit) cut large-model compute by 50-60%. Three off-the-shelf decision signals, including Open-Jev-2B, did not beat it. A decision head trained on agent states did, by about 3 points on fresh tasks, but missed the stricter bar I set in advance."
commit: ""
draft: true
---

<!-- PROMPT: Claude drafted this from the results in the jev-harness repo (docs/routing-experiment.md). Read it all the way through, check the numbers against that file, rewrite anything that doesn't sound like you, then delete this line. The build won't publish the post until you do. -->

## Result

Stopping a local coding agent at its first successful edit cut the compute spent in the large model by 50-60%. On easy tasks that was free. On harder tasks it cost about 5 points of success.

The question I actually cared about was whether a *decision model* could do better than that rule. Three off-the-shelf signals could not: a 1.5B Qwen, the 7B Qwen judging its own work, and Open-Jev-2B. A new decision head trained on agent states could, on tasks it had never seen: 71.2% success against 67.9% for the comparable rule at about the same cost, a difference of 3.2 points with a 95% interval of +0.6 to +7.1. It still missed the stricter bar I had written down beforehand (stay within 2 points of never stopping), by 0.6 points.

So the honest summary is: a rule gets most of the saving, and a trained decision model adds a small, real-looking improvement on top that I have not yet confirmed to my own standard.

## Background

**What a decision model is.** In September 2026 TypeSafe AI released Jev, which they call a "System One" model. It does not generate text. You give it a state and a typed question (yes/no, pick one of these, rate on a scale) and it returns probabilities. The pitch is that an agent harness should let deterministic code own the control flow, let a fast decision model make the narrow calls, and only use a large language model when the task needs real reasoning or writing.

[Open-Jev](https://github.com/Zefan-Cai/Open-Jev) is an independent open-source model inspired by that idea: a small LoRA adapter and a one-layer decision head on top of a Qwen base. It is not TypeSafe's Jev. It is what I could run locally.

**Why I thought this could save compute.** An agent loop makes many small control decisions: is this command safe, did that step work, is the task finished. If a cheap model can make those calls reliably, the expensive model runs less. That idea is not new. Confidence-based cascades (a small model answers when it is sure and escalates otherwise) are well studied, and that literature already says the quality of the small model's confidence is what decides whether a cascade pays off. What I had not found was an independent test of a decision model on real agent-harness decisions.

**What came before this experiment.** I first tried the same idea on a different decision: predicting when each agent will next need the model, to decide which KV caches to keep in memory. That came out negative. On recorded traces a perfect predictor never beat a simple rule, and the main effect (keeping a cache across a tool call instead of dropping it) is already published as [Continuum](https://arxiv.org/abs/2511.02230). I moved to the decision described here.

## How the experiment was organized

**The agent.** One loop, one shell command per step, at most 8 steps. The model is `qwen2.5:7b` running locally in Ollama. Commands run inside a macOS sandbox that confines writes to a private copy of the task and blocks the network. A task counts as solved if a hidden test passes at the end. The agent never sees that test.

**The tasks.** 172 single-function bug fixes that I wrote by hand, in four sets: 40 easy ones, and three sets of harder ones (40, 40 and 52) whose descriptions include edge cases. Every task was validated automatically: the buggy version must fail its hidden test and a known-good fix must pass.

**The cost metric.** GPU seconds spent in the large model per episode, taken from Ollama's own timing fields. Nothing about cost is estimated. Total GPU seconds, including any detector's own cost, is reported next to it.

**The decision being tested.** After each step, ask "is the bug fixed now, so the task is complete?" and stop the episode if the answer is yes. To evaluate this I ran the large model alone on every task and logged, after every step, the hidden test's status and each detector's probability. Stopping early only cuts a logged trajectory short, so every stopping rule and every threshold can be scored exactly from the log with no re-running.

**The rules I held myself to.**

- A protocol and a pass/fail criterion written before each test run.
- Thresholds and prompts tuned on a development set only.
- Each test set evaluated once.
- Any idea that came from looking at test results had to be re-tested on newly written tasks.
- Intervals from a paired bootstrap that resamples tasks, so runs of the same task stay together.

**The baselines.** Never stop early (the agent decides when it is done). An oracle that stops the moment the hidden test passes. Two rules with no model in them: stop after the first successful edit, and stop after the first successful check that follows an edit.

**The detectors.**

- `qwen2.5:1.5b`, asked the question as a one-token typed decision.
- `qwen2.5:7b`, the agent's own model, asked the same way.
- Open-Jev-2B, through a small loader I wrote after reading the project's source, so none of its code ran on my machine. I checked the loader against the project's published test data: 97.4% accuracy on 1,000 yes/no rows, against 95.9% reported for the trained model and 70.8% for the untrained base.
- A new decision head: a regularized logistic regression on Open-Jev-2B's frozen features, trained on 1,493 labeled steps from 80 tasks. Cross-validation folds kept all steps of a task together.
- A control: the same classifier on structural features only (step number, whether the step was an edit, exit codes), with no language model.

## Results

### The eight rounds

| Round | Idea | Outcome on held-out tasks |
|---|---|---|
| 1 | The small model takes some of the steps | Negative on dev: every variant lost 20 points or more. Not taken to test. |
| 2 | Stop early, easy tasks | 0.52x large-model time with no measured loss |
| 3 | Stop early, harder tasks | 0.41x at 5 points lower success. No detector beat the rule. |
| 4 | Extra short attempts, chosen by execution agreement | Negative on dev (+1.7 points, noise). Not taken to test. |
| 5 | Repeat round 3 on untouched tasks | Same result with tighter intervals |
| 6 | Open-Jev-2B as the detector | Did not beat the rule |
| 7 | Train a decision head on agent states | Much better signal, but stopped where the rule does at the operating point I had fixed |
| 8 | Confirm a stricter operating point on new tasks | Beat every rule by about 3 points. Missed the stricter bar by 0.6. |

Round 1 failed for a specific reason. The small model solves 5% of these tasks, and when it takes a step it leaves prose and broken commands in the shared conversation that the large model then has to work around. One variant used *more* large-model time than the large model alone.

### Early stopping by rule

| Task set | Success: never stop → stop at first edit | Large-model GPU time |
|---|---|---|
| Easy (60 episodes) | 96.7% → 96.7% | 0.52x (0.33-0.71) |
| Harder (60 episodes) | 70.0% → 65.0% | 0.41x (0.35-0.48) |
| Harder, untouched tasks (120 episodes) | 77.5% → 72.5% | 0.41x (0.34-0.50) |
| Harder, newest tasks (156 episodes) | 73.7% → 67.3% | 0.36x (0.31-0.41) |

The saving exists because the agent keeps working after it has already fixed the bug. On easy tasks its first edit is right about 97% of the time, so stopping there costs nothing. On harder tasks the first edit is wrong often enough that stopping there loses about 5 points.

### How good each "is it done?" signal is

Area under the ROC curve per step, on identical states. 0.5 is chance.

| Detector | Held-out steps |
|---|---|
| Qwen 1.5B | 0.56 |
| Open-Jev-2B, released head | 0.64 |
| Structure only, no model | 0.73 on one unseen set, 0.59 on the next |
| Qwen 7B, judging its own work | 0.75 |
| Decision head trained on agent states | 0.83 on one unseen set, 0.69 on the next |

The two Qwen models say "done" with about 0.97 confidence almost regardless of the truth. Open-Jev is not overconfident (it sits near 0.5 and moves the right way), but only slightly. The trained head was the best signal on one unseen task set and fell behind the 7B model on the next (0.69 against 0.76), so it is not stable with this little training data. The first three rows are pooled over two test sets.

### The confirmation run

After round 7 I looked at the whole threshold curve and saw that the trained head looked better than every rule at a stricter threshold. That was a look at test data after the fact, so I fixed the detector and the threshold (0.8), wrote 52 new tasks, and ran them once.

| Stopping rule (156 episodes) | Success | Large-model GPU time |
|---|---|---|
| Never stop early | 73.7% | 1.00x |
| Stop after first edit | 67.3% | 0.36x |
| Stop after a check following an edit | 67.9% | 0.63x |
| Structure-only control | 67.9% | 0.63x |
| Trained head, threshold 0.8 | 71.2% | 0.67x |
| Oracle | 74.4% | 0.63x |

I had set three conditions. The trained head met two: cost at or below 75% of never stopping, and success above both rules. It missed the third, staying within 2 points of never stopping, by 0.6 points. By my own rule that is "not confirmed".

The paired comparisons I had committed to reporting say more. The trained head beat the comparable rule by 3.2 points (95% interval +0.6 to +7.1), the first-edit rule by 3.8 (+0.6 to +7.7), and the structure-only control by 3.2 (+0.6 to +7.1). None of those intervals includes zero.

## Conclusion

**What I am confident in.** A rule with no model in it removes about half of the large model's compute for this agent, and that held on four separate held-out task sets. If the goal is cheaper agents, the first thing to check is whether the agent is doing work after it is already finished.

**What I am fairly confident in.** Off-the-shelf decision signals are not good enough for this decision. A 2B decision model that scores 97% on its own test data scored 0.64 here. A transcript of shell commands and Python output is far from what it was trained on, and judging whether code is correct from one check command is a hard question for a small model.

**What I think is true but have not established.** A decision head trained on the harness's own states beats rule-based stopping at equal cost. It is one positive comparison on 52 toy tasks, its interval starts near zero, and it missed the stricter bar I set. The same model's ranking quality swung from 0.83 to 0.69 between two test sets.

**What this does not show.**

- Anything about TypeSafe's Jev. I tested an open-source model inspired by it, at its smallest size, plus my own head on its features.
- That the saving transfers to a stronger or better-prompted agent, which may waste less to begin with.
- Anything beyond single-function bug fixes, one agent model, and one laptop.

**What I would do next.** Training data is the obvious lever: 80 tasks is very little, and the instability across test sets points straight at it. The gap worth closing is between the trained head (71.2% at 0.67x) and the oracle (74.4% at 0.63x). A detector that closed it would give the same success as never stopping for about a third less compute.

The full record, including each round's protocol as written before its data existed, is in `docs/routing-experiment.md` in the jev-harness repo.
