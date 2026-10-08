---
title: "sim_exploration: where it actually stands"
date: "2026-09-26"
project: "sim_exploration"
stage: checkpoint
summary: "Why I'm starting a research log, how my training-step simulator works, how well it really predicts a GPU, and how a baseline built from published measurements, with nothing fit to my data, got to a 6% median error."
commit: ""
draft: true
---

<!-- PROMPT: Claude drafted this from your results. Read it all the way through, rewrite anything that doesn't sound like you, then delete this line. The build won't publish the post until you do. -->

## Why this log exists

I've been working on sim_exploration for a while, and the only record of how it's going has been the README and a pile of result CSVs. I wanted to create a more formalized and polished way to display
my work.

The plan is to post at each real milestone in the project. Some posts will be results. Some will be predictions I write down *before* running an experiment, so there's a timestamp showing I didn't adjust them afterward. Some will be things that looked like they worked and didn't. This first post is a baseline to explain what the project is and where it currently stands.

## What sim_exploration is

sim_exploration is a closed-form model that predicts how long one training step of a transformer layer takes on a hardware accelerator. It covers the forward pass, the backward pass, and the Adam optimizer update. "Closed-form" means every prediction is a formula instead of a search or a simulation, so each query takes microseconds. That speed is what lets it try every combination of training tricks (lower-precision optimizer state, recomputing activations, gradient accumulation, fused attention) in about a millisecond and pick the fastest.

The reason I built it: most fast accelerator models (Timeloop, MAESTRO, SCALE-Sim) only model inference, meaning the forward pass. The tools that do model training mostly work at the scale of whole clusters and are much slower. I wanted something small enough to understand completely that could answer questions about training on a single chip, like "is this layer limited by math or by memory?" and "which hardware upgrade would actually help?"

## How it works

### What a training step actually is

Almost all the work in a transformer layer is matrix multiplication. A linear layer computes $Y = XW$, where $X$ is the input (one row per token) and $W$ is the weight matrix. In a GPT-2 small block there are six of these per layer: the query, key, value and output projections (768×768 each) and the two MLP layers (768×3072 and 3072×768). I use 8,192 tokens (batch 8 × sequence 1024), so each one is a big matrix multiply.

One training step on a layer has three parts:

- **Forward:** compute $Y = XW$. One matrix multiply.
- **Backward:** two matrix multiplies, each the same size as the forward one. $dX = dY\,W^\top$ passes the gradient back to the previous layer, and $dW = X^\top dY$ is the gradient for this layer's weights. So backward does about **2× the math** of forward.
- **Optimizer:** Adam updates every weight using two running averages it keeps per weight. There's almost no math here, but it has to read and write the weights and both averages, so it's limited by **memory speed**, not compute.

Attention (the softmax over tokens) is modeled separately on top of these six layers.

### Two costs: math and memory

The model imagines a **systolic array**: a square grid of multiply-add units (for example 128×128) that data flows through, which is how accelerators like Google's TPU work. Every matrix multiply has two costs.

**Compute time** is the number of multiply-adds divided by how many the grid does per clock cycle, plus a small fill/drain overhead:

$$
\text{cycles} \approx \left\lceil \frac{M \cdot N \cdot K}{\text{rows} \cdot \text{cols}} \right\rceil + \text{overhead}
$$

**Memory time** is how many bytes have to move between off-chip memory (DRAM) and the chip, divided by the memory bandwidth. At minimum, each matrix has to cross once:

$$
\text{compulsory bytes} = (M K + K N + M N) \times \text{bytes per element}
$$

That's the best case, and it only works if the chip's on-chip memory (SRAM) is big enough to keep the smallest of the three matrices on chip while streaming the other two through. If it isn't, some data has to be read more than once. For that case the model adds a **penalty term** based on the classic lower bound for matrix-multiply data movement (Hong & Kung, 1981): extra traffic that grows with $M N K / \sqrt{S}$, where $S$ is the on-chip memory size. This penalty term is the part that shows up again in the results below.

The chip can move data while it computes, so a layer's time is whichever cost is bigger:

$$
\text{time} = \max(\text{compute time},\ \text{memory time})
$$

If compute is bigger, the layer is **compute-bound** and a bigger grid would help. If memory is bigger, it's **memory-bound** and only more bandwidth or on-chip memory helps. A lot of what sim_exploration is for is finding where that switch happens. For the GPT-2 block, for example, it flips from compute-bound to memory-bound between a 128×128 and 192×192 grid, and past that point a bigger grid is wasted.

### Fitting a GPU into the model

A GPU isn't a systolic array, so to compare against real hardware I translate one into the model's terms. The GPU's peak matrix-multiply throughput becomes an equivalent square grid (the T4 becomes about 143×143 at 1.59 GHz), its L2 cache plays the role of on-chip memory (4 MB on the T4), and its memory bandwidth is its memory bandwidth (320 GB/s).

That translation is rough, so real GPUs don't match the ideal formulas out of the box. To close the gap I added a few correction constants and tuned them against the T4 measurements: a sustained-efficiency factor (set to 55% of peak), an occupancy penalty for oddly shaped multiplies that can't fill the whole chip, and a per-kernel launch cost. Those constants matter for everything below. They're fit to one GPU, and in a couple of places they're patching over things the model doesn't really understand yet.

## How I check it

It's checked against two things:

- **Timeloop**, an established accelerator modeling tool. sim_exploration's cycle counts land within 1.2% and 0.2% of Timeloop's for the two dataflows, and its memory traffic matches exactly across 15 configurations. But Timeloop is also a model, so agreeing with it only shows the two share assumptions, not that either one is right.
- **A real GPU.** I ran nine experiments on an NVIDIA Tesla T4 (Google Colab) and compared the measured times to the predictions.

## The number I've been quoting

For the six matrix multiplies in a GPT-2 block, timed one layer at a time on the T4, the predicted training step is within **6.7%** of the measured time. That's the number in the README and on my resume.

It's a real result. But it's one comparison out of many, and it's the best one.

## All the results at once

This week I built a scoreboard that runs all nine T4 experiments and puts every comparison in one table: 82 rows, each with a measured time, a predicted time, and the error.

- **Median error across all 82 rows: 46.8%.**
- **Rows within 20% of the measured time: 20 of 82.**
- **Worst row: predicted 3.5× too slow.**

So the honest summary is that the model is within 2× of reality on 57 of the 82 rows, it's close in a few places, and it's badly off at the extremes. The errors aren't random, though. They fall into three patterns.

### 1. Small layers: the model is way too fast

For a 256×256 layer, the model predicts 0.035 ms for the forward pass. The GPU takes 0.38 ms, about 11× longer. Real GPU work has a floor of a few tenths of a millisecond (launching kernels, PyTorch overhead) that the model doesn't account for at all. When the actual math is tiny, that floor is most of the time.

### 2. Large layers: the model is too slow, starting right where the cache runs out

![Prediction accuracy vs. layer size on a Tesla T4](/blog/sim-exploration-where-it-stands/ratio-vs-size.png)

*Each point is predicted time divided by measured time for one layer size. The shaded region is where the layer's weights no longer fit in the T4's 4 MB L2 cache.*

Look at the backward line. From 512 to 1024 it slowly drifts from about right to a bit too fast. Then between 1024 and 1536 it jumps to 1.6× too slow and stays there. A 1536×1536 weight matrix in fp16 is 4.7 MB, just over the T4's 4 MB L2 cache, and that's exactly where a penalty term in my model kicks in for data that doesn't fit on chip. The jump says that term charges far more memory traffic than the GPU actually moves. The same pattern shows up in the chained experiments whose layer weights don't fit in L2: at 8,192 or more tokens, backward is predicted 1.7 to 2.9× too slow. It's the biggest single source of error in the scoreboard, and it's a term I never validated against anything.

### 3. Attention: the model is too fast

Standard attention is predicted about 1.75× too fast, and fused (FlashAttention-style) attention about 5.8× too fast. The model counts the matrix multiplies and the memory traffic, but not the actual compute cost of the softmax. On newer GPUs, that softmax work is often the real bottleneck.

## Something I didn't expect

Two of my T4 experiments measure the same six GPT-2 layers at the same size. One times each layer on its own (the 6.7% result). The other times them chained together like a real model. Here's what they measured:

| | forward | backward | backward ÷ forward |
|---|---|---|---|
| one layer at a time | 4.12 ms | 20.6 ms | 5.0× |
| chained together | 3.79 ms | 7.1 ms | 1.9× |

The backward pass does about twice the math of the forward pass, so you'd expect a ratio around 2×. The chained run gives 1.9×. The one-at-a-time run gives 5×, which works out to the GPU running at about 17% of its peak speed, which is low for layers this large.

That matters because several constants in my GPU mode were tuned so the model would match the one-at-a-time numbers. If that measurement includes extra work besides the matrix multiplies, the 6.7% result means the model agrees with a slightly wrong target. My best guess is that each layer in that benchmark computes its own loss in fp32, and the backward pass of that loss adds a lot of extra elementwise work that a chained model only pays once. I haven't tested that yet, so for now it's just a hypothesis.

## A baseline with nothing fitted

All of this made me want a fair comparison: how good is a model that doesn't get to tune anything to my T4 data? I built two, and wrote down how they'd work before scoring either one so I couldn't adjust them to fit the results.

- **A plain roofline.** Every matrix multiply takes whichever is longer: its math at the GPU's peak speed, or its data at peak memory bandwidth. Nothing else.
- **A research baseline** put together from published work. It splits each matrix multiply into tiles that get scheduled across the GPU's 40 cores in rounds ("waves"), the way NVIDIA's documentation describes. It counts extra memory traffic only when data actually falls out of the L2 cache. It includes the small elementwise operations around the loss (a paper called *Data Movement Is All You Need* found these take a surprisingly large share of transformer training time), plus a fixed cost for every kernel launch. The first version used the T4's datasheet numbers for speed and bandwidth.

On the 67 rows all three models cover, the first scoring looked like this:

| | median error | within 2× of measured | predicted ÷ measured |
|---|---|---|---|
| plain roofline | 60.1% | 8 | 0.40 |
| my current model (fitted constants) | 41.7% | 50 | 1.22 |
| research baseline, first version | 38.6% | 58 | 0.61 |

It already matched my model without tuning anything, but what stood out was *how* each one was wrong. My model's errors scatter in both directions and partly cancel out. The research baseline was too fast on 66 of 67 rows, by a steady amount: about 0.6× of the real time almost everywhere. That kind of steady error usually means the structure is right and the scale is off.

I could have multiplied it by one number to fix that, but that number would be fit to the same data I'm testing on, which defeats the point. So I set a rule: every change had to be justified by something other than the score (a traced operation, a fact about the benchmark code, a published measurement), and I'd keep it even if it made the score worse.

## Fixing it without fitting

Five changes, in order:

1. **Counting the loss correctly.** Instead of guessing which GPU operations the loss uses, I traced them with PyTorch's profiler. The backward pass runs 6 operations moving 38 bytes per element, not the 3 operations and 22 bytes I'd assumed.
2. **A benchmark detail I'd missed.** The gradient-accumulation benchmark's input doesn't track gradients, so its first layer skips one matrix multiply in the backward pass.
3. **How the cache actually gets reused.** Tiles running at the same time share the data they read, so data that doesn't fit in L2 gets re-read once per wave, not once per row of tiles. This one made the score slightly *worse*. I kept it because it's closer to what the GPU does.
4. **Measured speeds instead of datasheet speeds.** This was the big one. A 2019 study that benchmarked the T4 in detail (Jia et al., *Dissecting the NVIDIA Turing T4 GPU via Microbenchmarking*) measured its matrix multiplies at **41.6 TFLOP/s**, not the 65 on the datasheet, and its memory at **about 69%** of the rated bandwidth. They also found the T4 cuts its clock speed "very early" under heavy matrix math to stay within its 70-watt power limit. Those two measurements alone close almost the entire 0.6× gap, and they were made by someone else on a different machine.
5. **Cache bandwidth as a third limit.** The same study measured the T4's L2 cache at 1,270 GB/s. It only matters for a few small operations and didn't change the overall numbers.

| | median error | within 20% | within 2× | predicted ÷ measured |
|---|---|---|---|---|
| my current model (fitted constants) | 41.7% | 18 | 50 | 1.22 |
| research baseline, first version | 38.6% | 0 | 58 | 0.61 |
| **research baseline, now** | **6.2%** | **54** | **67 (all)** | **0.97** |

![Predicted vs. measured time for every measurement, by experiment](/blog/sim-exploration-where-it-stands/fitted-vs-measured.png)

*Each dot is one measurement. The shaded band is within 20% of the real time. Orange is my original model; blue is the research baseline after the five changes.*

The research baseline now beats my original model on every experiment it covers except one (it doesn't model attention or the optimizer yet), and it doesn't have a single number tuned to my data. On the chained experiments the difference is huge: 3.1% vs. 59.7% average error on one, 6.6% vs. 92.6% on another.

### What's still off

Three things, and each one looks like a measurement problem rather than a modeling problem:

- **The one-layer-at-a-time benchmark disagrees with the rest of my data.** Four of its layers are exactly the same workload as one point in my layer-size sweep (a single 768×768 layer on 8,192 tokens with its own loss), but the two runs measured its forward pass at 0.35 to 0.65 ms and 0.85 ms respectively. Its largest layer's forward pass came in at 1.16 ms, even though the loss alone has to move about 450 MB of data, which takes at least 1.4 ms at the T4's *datasheet* bandwidth. This is the benchmark my original model's constants were tuned to, which makes me trust that 6.7% number even less.
- **Tiny layers still come out too fast.** PyTorch adds some overhead around every operation, and my guess of 5 µs per launch is too small. I haven't measured it yet.
- **Two experiments that share the same four-layer chain run 20 to 30% slower than predicted,** while the others line up closely. It could be something about that particular chain, or the GPU throttling its clock harder in those Colab sessions. I never recorded clock speeds, so I can't tell which yet. One of them, the recompute experiment, also has the opposite problem in its backward pass: re-running the forward pass costs less than the model charges for it.

## What's next

My original model treats a GPU like a generic accelerator with one level of on-chip memory, and then patches the difference with constants fit to one GPU. The research baseline shows that modeling the GPU's actual structure, with measured speeds, works much better. The plan from here:

1. **One more T4 session to fix the measurements:** record clock speeds during every run, measure PyTorch's per-operation overhead, and re-run the one-layer-at-a-time benchmark to see if it lines up with the others.
2. **Check the memory penalty term against Timeloop**, in the regime where data doesn't fit on chip. It's the one piece of the original model that was never validated.
3. **Build the GPU model out from the research baseline**, adding what it still leaves out (like data staying in the L2 cache from one operation to the next), and read the closest published work (NeuSight, ASPLOS 2025) before going further.
4. **Test it on a second GPU**, and post the predictions here before running anything.

*A note on the name: this project used to be called accel-sim. I renamed it to sim_exploration after finding out Accel-Sim is already a well-known GPU simulator.*

The code, the scoreboard, and every raw measurement are in the [sim_exploration repo](https://github.com/pravinrajah14/sim-exploration).
