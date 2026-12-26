---
commit: f4a712f22cc7818b6f570233b4aeb3cfcbdda3b4
updatedAt: "2026-09-23T00:53:52Z"
repository: pravinrajah14/sim-exploration
---

## Starting point

The motivation was to understand how accelerator characteristics affect the cost of training a neural network, rather than optimizing model architecture in isolation. A training step includes forward computation, gradient propagation, weight-gradient accumulation, and optimizer updates. A fast inference model that prices only forward matrix multiplications cannot directly answer questions about the memory and arithmetic costs of a complete training step.

The goal was to build a transparent, small analytical model with a different emphasis from a detailed hardware simulator: given an array size, clock, SRAM capacity, DRAM bandwidth and workload shapes, produce a quick estimate of which resource is limiting the step and what happens when a training optimization changes the balance. The initial scope is six linear transformations in a GPT-2-small layer, not a full distributed training system.

## Existing research and motivation

The project's [related-work discussion](README.md#related-work) places it in the context of accelerator cost modeling. The key direct influences and comparison tools are:

- [Timeloop (Parashar et al., ISPASS 2019)](https://research.nvidia.com/publication/2019-03_timeloop-systematic-approach-dnn-accelerator-evaluation): mapping-search-based accelerator evaluation. Its published example designs are the external check on the project's ideal-array cycles and compulsory memory traffic.
- [MAESTRO (Kwon et al., MICRO 2019)](https://research.nvidia.com/publication/2020-04_maestro-data-centric-approach-understand-reuse-performance-and-hardware-cost): models how data reuse and mapping decisions affect performance costs. It motivates distinguishing data movement from arithmetic.
- [SCALE-Sim (Samajdar et al.)](https://arxiv.org/abs/1811.02883): cycle-accurate systolic-array modeling. The project's one-equation compute model deliberately trades cycle-level detail for quick arithmetic evaluation.
- [LLMCompass (Zhang et al., ISCA 2024)](https://ieeexplore.ieee.org/abstract/document/10609604): hardware design exploration for LLM inference. It provides context for analytical hardware modeling, rather than a directly comparable full-training benchmark.
- [Roofline (Williams, Waterman and Patterson)](https://people.eecs.berkeley.edu/~kubitron/courses/cs252-S09/handouts/papers/RooflineVyNoYellow.pdf) and Hong–Kung's matrix-multiplication I/O lower bound inform the compute/memory crossover and a first-order traffic model.
- [FlashAttention (Dao et al., NeurIPS 2022)](https://arxiv.org/abs/2205.14135): IO-aware attention motivates a fused-attention cost model that avoids materializing the full sequence-length-squared score tensor.

The project is not a recreation of any of these tools. It isolates a small set of mathematical assumptions and adds an explicit forward/backward/optimizer breakdown with training-specific levers.

## Ideas and technical approach

### Idea 1: Closed-form compute and traffic

For a matrix multiplication of dimensions $M\times K$ by $K\times N$ on an $R\times C$ processing-element array, the idealized compute estimate is roughly

$$
\text{cycles}=\left\lceil\frac{MNK}{RC}\right\rceil + K+R+C.
$$

The first term charges the multiply–accumulate workload; the remaining terms represent fill/drain overhead. Memory traffic starts from reading the two input matrices and writing the result. When the smallest tensor cannot stay resident in the modeled SRAM, a tiling penalty approximates extra streaming; this part of the model is heuristic, unlike the compulsory-traffic term validated in the experiment below.

For each phase, timing uses a roofline-style approximation:

$$
t_{\rm phase}=\max(t_{\rm compute},t_{\rm memory}).
$$

The max presumes ideal overlap between compute and data transfer. The model totals the forward, input-gradient and weight-gradient GEMMs, then adds Adam optimizer costs. Its purpose is to make the assumptions inspectable rather than hide them inside a slow mapping search.

### Idea 2: Price training optimizations together

The model includes optimizer state precision and residency, activation recomputation, gradient accumulation through microbatches, and naive versus fused attention. Each changes a different combination of data traffic, arithmetic and activation memory. An exhaustive autotuner evaluates the 40-config optimizer/recompute/microbatch space and returns latency estimates and a Pareto frontier under activation-memory constraints. These are model predictions, not hardware measurements.

## Experiments

### Phase 1: Ideal-array validation and hardware sweeps

The first check was whether the model's GEMM equations agreed with Timeloop under matched mappings. Fifteen configurations cover the six GPT-2 linear-layer shapes under forward weight-stationary mapping and weight-gradient output-stationary mapping, plus a three-point SRAM staircase:

| Mapping family | Configs | Cycle MAPE | Compulsory DRAM MAPE |
|---|---:|---:|---:|
| Weight-stationary forward | 6 | 1.2% | 0.0% |
| Output-stationary weight gradient | 6 | 0.2% | 0.0% |
| Weight-stationary staircase | 3 | 0.7% | 0.0% |

This validates agreement for those mappings, not accuracy against physical hardware. Crucially, the matched mapping check overturned an earlier claim that output-stationary weight gradients saved up to 34% of memory traffic. Timeloop found the same compulsory traffic with a well-scheduled weight-stationary mapping. The claim was retracted rather than retained as an optimization success.

The idealized hardware sweeps illustrate the intended usage. For the specified GPT-2 workload at a 128×128 array and 100 GB/s DRAM, moving from 2 MiB to 8 MiB SRAM reduced modeled step time from 16.96 to 13.58 ms and shifted the bottleneck from memory to compute. Above the crossover further investment in the same resource has diminishing value; these thresholds are model-specific predictions.

![Modeled step latency as on-chip capacity varies](results/plots/sweep_sram.png)

### Phase 2: Compare against measured silicon

Timeloop is also an analytical model. To validate physical timing, the project added GPU anchors using PyTorch and CUDA events. The flagship measures isolated forward, backward and Adam update phases for six GPT-2-small GEMMs at 8,192 tokens, FP16, on a Tesla T4, with 50 timed iterations after 15 warmups.

The ideal-array model was initially overly optimistic. A first BF16 profile was discarded because the T4 lacks native BF16 tensor-core support. The profiler also initially omitted input gradients, so it measured only weight-gradient work. These mistakes were corrected rather than treated as architectural effects.

The model introduced adjustable sustained-compute efficiency, occupancy effects for skinny output shapes, library-kernel memory behavior and launch overhead. After fitting to this GPU and adding an explicit optimizer elementwise-compute cost, the saved comparison is:

| Phase | Measured | Predicted | Absolute error |
|---|---:|---:|---:|
| Forward | 4.118 ms | 4.108 ms | 0.25% |
| Backward | 20.620 ms | 17.793 ms | 13.71% |
| Optimizer | 1.784 ms | 2.832 ms | 58.79% |
| Aggregate | 26.521 ms | 24.733 ms | 6.74% |

![Measured and predicted T4 timing by phase](results/plots/silicon_anchor.png)

The aggregate error looks impressive in isolation, but the optimizer overprediction partly cancels backward underprediction. This is a calibrated, isolated-GEMM aggregate on one particular GPU; it is not a 6.74% general training prediction guarantee. The pinned [timing CSV](results/validation/silicon.csv) records the phase-level measurements and sampling uncertainty.

### Phase 3: Probe optimization deltas and find failure modes

The additional hardware anchors revealed issues that were invisible in the aggregate:

- **Optimizer precision.** On T4, BF16 optimizer state initially appeared faster in the model (+20.2% predicted saving) but actually ran slower (-33.3% measured saving). Lower byte traffic did not compensate for non-native arithmetic. The model added an elementwise compute primitive and a native-dtype penalty; after calibrating against the isolated anchor, the prediction correctly changed direction.
- **Activation memory.** With gradient accumulation, the measured peak memory exceeded the raw stored-activation estimate by 3–12×. A fitted framework overhead model captured the measured memory trend within 2% for that chain, but is not adopted as a general GPU constant.
- **Recomputation and attention.** The measured recomputation tradeoff on the tested T4 configuration was small (+0.2% measured latency versus +1.5% predicted). The fused attention model underestimated backward costs; the original estimate ignored score/probability recomputation. Modeling that operation improved the explanation, but accurate fused backward prediction remains unsolved.

These experiments illustrate why the effect of an optimization depends on the machine, workload, kernel implementation and validation context. An apparent benefit from an ideal memory model can have the opposite sign on real silicon.

### Phase 4: The isolated-versus-chained investigation

The flagship anchor sums individually timed GEMMs. A real transformer uses a linked autograd graph. The project measured four chained configurations and found that chained backward was 1.4–3.5× faster than the original calibrated estimate.

A depth sweep held shape and token count fixed (768×768, 8,192 tokens). Measured backward time was approximately $0.49\cdot\text{depth}+1.36$ milliseconds, with $R^2=0.974$. An occupancy adjustment and fixed chain overhead captured that one family better. The hypothesis that these constants would transfer was then tested against different shapes and batch sizes; two of four chain-grid cases became worse. The correction remains opt-in rather than default.

Further shape and token-count sweeps explored whether fixed overhead or size-dependent efficiency could explain the discrepancy. Plausible fits were rejected when they violated physical bandwidth constraints or failed transfer. The [silicon anchor notes](docs/silicon_anchor.md) document the negative results and the remaining uncertainty.

## Current conclusions

The strongest result is an inspectable analytical training-step model with validated compulsory traffic and ideal-array compute for a specific set of Timeloop mappings. The model can guide hardware sensitivity studies and expose compute-versus-memory tradeoffs. Comparison with real T4 measurements made it useful as a diagnostic tool, but also revealed that agreement on one aggregate can conceal large phase errors.

The next step is to validate the heuristic SRAM-spill traffic term and collect independent GPU and kernel-level measurements across shapes, precisions and chained workloads. A more GPU-native performance model should be evaluated through held-out configurations or a separate accelerator, not a further refit on the existing T4 curves.

The current implementation is neither cycle-accurate on physical GPUs nor a reliable end-to-end simulator for other hardware. Its value is in offering explicit equations, reproducible cross-checks, optimization hypotheses and a clear account of what the evidence does not yet support.
