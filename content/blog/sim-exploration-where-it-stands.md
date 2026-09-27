---
title: "sim_exploration: where it actually stands"
date: "2026-09-26"
project: "sim_exploration"
stage: checkpoint
summary: "Why I'm starting a research log, and an honest look at how well my training-step simulator predicts a real GPU: good in one spot, off by 2x or more in most others."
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

That translation is rough, so real GPUs don't match the ideal formulas out of the box. To close the gap I added a few correction constants and tuned them against the T4 measurements: a sustained-efficiency factor (the T4 reaches about 55% of its peak on these multiplies), an occupancy penalty for oddly shaped multiplies that can't fill the whole chip, and a per-kernel launch cost. Those constants matter for everything below. They're fit to one GPU, and in a couple of places they're patching over things the model doesn't really understand yet.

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

Look at the backward line. From 512 to 1024 it slowly drifts from about right to a bit too fast. Then between 1024 and 1536 it jumps to 1.6× too slow and stays there. A 1536×1536 weight matrix in fp16 is 4.7 MB, just over the T4's 4 MB L2 cache, and that's exactly where a penalty term in my model kicks in for data that doesn't fit on chip. The jump says that term charges far more memory traffic than the GPU actually moves. The same pattern shows up in the chained experiments with large layers at 8192 tokens, where backward is predicted 1.7 to 3.5× too slow. It's the biggest single source of error in the scoreboard, and it's a term I never validated against anything.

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
- **A research baseline** put together from published work. It splits each matrix multiply into tiles that get scheduled across the GPU's 40 cores in rounds ("waves"), the way NVIDIA's documentation describes. It counts extra memory traffic only when data actually falls out of the L2 cache. It includes the small elementwise operations around the loss (a paper called *Data Movement Is All You Need* found these take a surprisingly large share of transformer training time), plus a fixed cost for every kernel launch. The hardware numbers come from the T4's datasheet and a published set of T4 measurements.

On the 67 rows all three models cover:

| | median error | within 2× of measured | predicted ÷ measured |
|---|---|---|---|
| plain roofline | 60.1% | 8 | 0.40 |
| my current model (fitted constants) | 41.7% | 50 | 1.22 |
| research baseline (nothing fitted) | 38.6% | **58** | 0.61 |

The research baseline does as well as my model overall without tuning a single number to the data, and it's clearly better on every chained experiment. My model only wins by a lot on the one experiment its constants were fit to.

What I find more interesting is *how* each one is wrong. My model's errors scatter in both directions, sometimes too fast and sometimes too slow, and partly cancel out. The research baseline is too fast on 66 of 67 rows, and by a fairly steady amount: it predicts about 0.6× of the real time almost everywhere. That kind of steady error usually means the structure is right and the scale is off. Something makes the T4 run at about 60% of what its datasheet implies. My guesses are that the T4 slows its clocks under load (it's a 70-watt card, and I never recorded clock speeds), that real memory bandwidth is below the 320 GB/s spec, or that PyTorch adds overhead around each operation.

I could multiply the baseline by one number to fix that, but that number would be fit to the same data I'm testing on, which defeats the point. Instead it's something to measure directly.

## What's next

Most of these errors come from the same place: my model treats a GPU like a generic accelerator with one level of on-chip memory, and then patches the difference with constants fit to one GPU. The research baseline suggests a better starting point. The plan from here:

1. **Measure the missing scale.** Short benchmarks on the T4 for sustained matrix-multiply speed, real memory bandwidth, and clock speeds under load. Those numbers go into the baseline as measurements, not fitted values.
2. **Check the memory penalty term against Timeloop**, in the regime where data doesn't fit on chip. It's the one piece of the original model that was never validated.
3. **Build out the GPU-specific model** from the research baseline, adding what it still leaves out (like data staying in the L2 cache from one operation to the next), and read the closest published work (NeuSight, ASPLOS 2025) before going further.
4. **Test it on a second GPU**, and post the predictions here before running anything.

*A note on the name: this project used to be called accel-sim. I renamed it to sim_exploration after finding out Accel-Sim is already a well-known GPU simulator.*

The code, the scoreboard, and every raw measurement are in the [sim_exploration repo](https://github.com/pravinrajah14/sim-exploration).
