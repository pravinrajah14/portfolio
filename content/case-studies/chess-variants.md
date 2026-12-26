---
commit: cf3d068b7c875e88aa705eda061d0dd70aa956ea
updatedAt: "2026-12-12T22:16:43Z"
repository: anushar27/cs182-chess
---

## Starting point

**Do Example Games Teach New Rules? In-Context Learning of Unfamiliar Chess Variants** is a coauthored UC Berkeley CS 182 research paper by Pravin Rajah, Sarveshan Saravanan, Sebastian Vargas and Anusha Rao. This case study summarizes the final manuscript dated December 12, 2026. The public team repository and its README provide implementation context; the final manuscript contains additional experiments beyond that README revision.

The question emerged from a distinction in in-context learning: when a language model improves after seeing examples, has it inferred a new task or identified a familiar task it already knows how to solve? Chess offers a controlled setting for testing this. Changing how a rook moves or how a game is won changes the environment while retaining the board, pieces and notation. A model can therefore be evaluated on positions that look familiar but require different reasoning.

The initial idea was to predict the value of a position from demonstrations of whole games. Material-based labels would have embedded standard-chess assumptions into the target, particularly for antichess, where losing all one's pieces is desirable. The project instead generated probability targets by playing out the actual variant rules. The benchmark evolved from a simple demonstration comparison into a set of paired controls designed to distinguish genuinely useful rule information from changes in confidence, context length and visible board features.

## Existing research and motivation

The paper draws on several strands of prior work:

- Garg et al. (NeurIPS 2022), Akyürek et al. (ICLR 2023) and von Oswald et al. (ICML 2023) study how transformers can implement learning procedures through their forward passes, without updating weights at inference time.
- Xie et al. (ICLR 2022) and Chan et al. (NeurIPS 2022) motivate a different interpretation: context can identify a latent task or exploit properties of the training distribution. Pan et al. (Findings of ACL 2023) explicitly distinguish task recognition from task learning.
- Min et al. (EMNLP 2022) find that demonstration labels can sometimes be randomized without destroying few-shot performance. This motivates testing whether the actual game outcomes, rather than the moves or formatting, contribute to prediction.
- Guo et al. (ICML 2017) establish temperature scaling as a diagnostic for confidence calibration. It helps test whether context improves probabilistic prediction without conveying much task-specific information.
- Ruoss et al. (NeurIPS 2024) and Karvonen (COLM 2024) motivate game environments for studying learned planning and internal state representations. Our question is narrower: whether examples help a model predict outcomes under rules not included in its training task set.

Rather than claiming to reproduce these papers, the team designed a benchmark in which rules, the query board, the demonstration games and the target distribution can be manipulated independently. The goal was to make a positive result harder to explain away.

## Ideas and technical approach

### Idea 1: Change the rules while preserving the representation

The simulator supports standard chess and 13 variants. The primary models train on four movement variants (diagonal rook, straight bishop, weakened queen and extended pawn), then evaluate on nine held-out variants: short knight, mobile king, piece capture, forward pawn capture, dark-square immunity, blocked squares, extended initial pawn, knight army and antichess. The held-out set includes rule changes that alter the strategic objective, not just legal moves.

The data is split by source-game family, rather than randomly splitting individual nearby board states. There are 49,598 training, 1,765 validation and 1,773 test query positions, with separate demonstration pools of 3,583, 896 and 896 games. The main test set has 510 familiar-variant, 1,139 held-out-variant and 124 standard-chess queries.

A model receives a board grid, state and relevant rights, plus zero or more complete games in chess notation. It is not given the variant name, a verbal rule specification or the query's trajectory. The demonstrations include the actual game result. Context sizes are varied rather than treated as a single binary choice.

![Examples of game variants from the public team repository](figures/readme/game-lineup.webp)

### Idea 2: Predict a distribution instead of a deterministic winner

For each query, the simulator runs $R=32$ independent continuations under a fixed policy: choose uniformly among immediately winning moves if there are any, otherwise uniformly among legal moves. The target is the empirical distribution of wins, draws and losses from the query player's perspective:

$$
\hat q_c(s)=\frac{1}{R}\sum_{r=1}^{R}\mathbf{1}\{Y_r=c\},\qquad c\in\{W,D,L\}.
$$

The model outputs probabilities $p_\theta(c\mid s,D_K)$, where $D_K$ contains $K$ demonstration games. The loss is soft-target negative log likelihood:

$$
\mathcal L=-\sum_{c\in\{W,D,L\}}\hat q_c(s)\log p_\theta(c\mid s,D_K).
$$

This rewards calibrated probability estimates instead of just the most likely class. A uniform prediction has NLL $\log 3\approx1.0986$ nats. Even a perfect estimate of the policy's outcome distribution generally has nonzero loss because the target is stochastic. It is important that this is an estimate of outcomes under the chosen policy, not an optimal-play value function or a measure of playing strength.

### Idea 3: Compare adaptation across two model architectures

The pretrained model is Qwen2.5-7B-Instruct with frozen BF16 base weights and rank-8 LoRA adapters on the attention projections in its last four layers, plus a WDL prediction head (731,651 trainable parameters). The second is a 494M-parameter transformer trained from scratch with 24 layers, width 896 and 14 attention heads. Both use the Qwen tokenizer and the same episode format.

The models first warm up on standard chess for 1,000 updates. Primary variant training then uses 10,000 updates, approximately 80,000 episodes and 86M tokens, sampling $K\in\{0,1,2,4\}$. Each model is trained over three seeds (42, 123 and 456), with checkpoints selected by validation macro NLL. An all-rule control receives the same warmup, number of updates, context-size mix and near-identical token budget. A separate longer-context study trains on all rules with up to eight games.

This comparison does not isolate pretraining from architecture or parameter count: the two models differ in several ways. The most informative causal contrast is within a model family when the rule-exposure condition changes.

### Idea 4: Make alternative explanations testable

Enumerating valid moves and seeing wins in demonstrations is not enough to establish that a model uses the rules. The evaluation therefore compares the same query and model under several context conditions:

| Condition | What it tests |
|---|---|
| No demonstrations | What the query alone reveals |
| Relevant games | Whether examples from the correct variant help |
| Foreign games | Whether any comparably long context helps |
| Flipped results | Whether the recorded game outcome matters |
| Shuffled moves | Whether coherent move sequences matter |

Foreign demonstrations are matched within 10% of the relevant context length. Five independent draws of games are used per query. The evaluation uses per-variant macro NLL so frequently sampled variants do not dominate the aggregate. Paired bootstrap intervals resample source-game families, seeds and demonstration draws.

Two key metrics are context gain, $L_0-L_{\mathrm{relevant}}$, and relevance gain, $L_{\mathrm{foreign}}-L_{\mathrm{relevant}}$. Both are positive when relevant examples are helpful, but the second is more specific to task information. Piece-count regression, an outcome-mean baseline, a demonstration length/result histogram and board nearest neighbors offer simpler explanations for successful prediction.

## Experiments

### Experiment 1: Can models learn held-out rules from demonstrations?

The primary models were evaluated on the same query positions with varying numbers of demonstrations. The main results are macro NLL across variants (lower is better):

| Evaluation | Model | No games | 4 relevant games | 4 foreign games |
|---|---|---:|---:|---:|
| Familiar | Qwen | 0.9619 | 0.9533 | 0.9707 |
| Familiar | Scratch | 1.0125 | 1.0099 | Not reported |
| Held-out | Qwen | 1.1067 | 1.0990 | 1.1067 |
| Held-out | Scratch | 1.1958 | 1.1344 | 1.1588 |

On held-out variants, the Qwen gain is just 0.0078 nats (95% paired interval 0.0004 to 0.0149). Its relevance gain is 0.0077. Although these small differences are positive, the result is far weaker than expected. The held-out piece-count baseline achieves 1.0218 NLL, better than either neural model with demonstrations. On familiar variants, by contrast, Qwen beats the piece-count baseline of 0.9823.

The largest failures are antichess and knight army. For antichess, Qwen becomes worse when supplied examples (1.831 to 1.880). The variant changes the objective of the game, which is precisely where a recognizable chess position becomes an unreliable signal.

### Experiment 2: Is the scratch model learning rules or becoming less overconfident?

The raw scratch improvement of 0.061 nats appears much larger. However, examples from the wrong rules also improve its predictions. The team fitted a shared temperature per scratch seed across context conditions on 335 labeled held-out validation queries, then rescored the independent test set.

$$
p_T=\operatorname{softmax}(z/T).
$$

Approximately 87% of the scratch context gain disappears after calibration. Its relevance gain falls from 0.024 to 0.003 nats. This is an evaluation diagnostic, not a deployable way to learn a new rule, since its temperature is fitted on labeled data from the held-out variants.

A separate logistic probe identifies variants from visible query features with 34.5% macro recall against a 7.1% chance level. Some rule information is already available in the board itself. Together these checks indicate that improved NLL alone is not a sufficient test of new-rule learning.

### Experiment 3: Expose the models to the same rules before evaluating them

The decisive control in the final paper changes which rules are included in stage-two training while holding the start checkpoint, training updates and $K\in\{0,1,2,4\}$ mix constant. The token budgets are 86M versus 87M; the all-rule condition sees more distinct positions (approximately 38k rather than 14k), so the experiment does not perfectly isolate rule exposure. The matched-budget all-rule run is one seed, 42, per model.

| Model | Context gain | Relevance gain | Shuffle penalty | Advantage over piece count |
|---|---:|---:|---:|---:|
| Qwen, primary | 0.008 | 0.008 | 0.006 | -0.077 |
| Scratch, primary | 0.061 | 0.024 | 0.001 | -0.113 |
| Qwen, all rules | 0.066 | 0.099 | 0.056 | +0.122 |
| Scratch, all rules | 0.066 | 0.094 | 0.003 | +0.111 |

![Final paper Figure 3: paired context and relevance gains for primary and all-rule models, including the calibrated scratch relevance gain](/projects/chess-context-gain.png)

*Figure 3 from the final team manuscript. Higher gains are better. Solid bars represent three primary seeds; hatched bars represent the single matched-budget all-rule seed. Error bars for those hatched bars describe that model's paired test variation, not variation across training seeds.*

Qwen's context gain is approximately 8.5 times larger after rule exposure, and foreign games are substantially worse than relevant ones. The all-rule Qwen context gain has a 95% paired interval of 0.056 to 0.077 nats. Both all-rule models outperform the material baseline. Qwen's antichess NLL improves from 1.017 to 0.765 with examples and mobile king improves from 0.826 to 0.622.

The important result is that the benchmark is demonstrably sensitive to rule-specific gains when they exist. The small held-out effect is therefore not simply a consequence of using an insensitive evaluation pipeline.

Flipping game outcomes changes NLL by less than 0.001 across the models, whereas shuffling move sequences removes 0.056 of Qwen's 0.066 all-rule context gain. The scratch shuffle penalty is only 0.003. This suggests the pretrained model uses coherent move sequences for recognition; it does not prove that the model inferred a legal-move function. Shuffling can make games illegal, so the manipulation changes more than temporal order alone.

### Experiment 4: More context, better targets and unseen rule combinations

A separate three-seed all-rule experiment trained with up to eight demonstration games uses approximately 138M tokens, so it is not a budget-matched comparison against the primary models. At $K=8$, Qwen improves from 0.9634 to 0.8939 NLL and scratch from 0.9633 to 0.9025. Most of the gain arrives by four games. At $K=16$, beyond the training context sizes, performance slightly degrades in the reported seed-42 comparison.

To check whether the findings arise from noisy labels, the team generated 256 fresh rollouts each for 448 roots from 224 game families, totaling 114,688 additional continuations. With the more precise targets, primary Qwen at four games remains 0.324 nats above the estimated entropy floor on held-out variants but only 0.038 above it on familiar variants. The held-out baseline deficit persists. In the longer-context all-rule study, eight games reduce excess loss above the floor by 37.8% for Qwen and 31.0% for scratch.

An exploratory test on 384 positions from three previously unseen combinations of rules finds that the all-rule models beat piece count but have small, inconsistent context gains. The single-seed experiment is a starting point for testing compositional transfer, not strong evidence for it.

### Experiment 5: Audit the measurement pipeline

The team also diagnosed evaluation sensitivity: padding BF16 batches produced probability differences as high as 0.078 compared with single examples, motivating single unpadded episode evaluation. A checkpoint-loading issue involving the scratch model's RoPE base was corrected and checked against archival inputs; affected evaluations were excluded. The final manuscript records runtime differences between the longer-context seeds and uses the comparable seeds for the paired intervals.

These details matter when the primary effect is only a few thousandths of a nat. A measurement artifact of similar scale could reverse the conclusion.

## Current conclusions

The strongest evidence supports **task recognition rather than robust new-rule learning** in this benchmark. Examples have weak effects on unseen rules but become substantially more useful once the model has encountered those rules during training. Calibration and foreign-context controls explain why the larger raw scratch gain is not convincing evidence of rule discovery.

This is a negative result about a particular training and evaluation setup, not a general impossibility theorem for in-context learning. The team evaluated near-random-policy outcome prediction, not optimal play or direct move legality. Only four movement variants were used in primary variant training; Qwen's pretraining exposure to chess variants is unknown. Some variants are recognizable from board features, randomly sampled demonstration games may not reveal the decisive rule, and four variants lack independent engine verification. The main controlled rule-exposure result also needs replication over more training seeds and matched unique-position budgets.

A natural extension would select demonstrations specifically for rule-revealing moves, measure explicit legality prediction alongside WDL calibration, and test a broader range of procedurally constructed rules and matched training splits. That would separate a model's ability to identify a known environment from its ability to infer and apply a genuinely new one.

The work's value is the experimental design as much as the numerical results: it shows why a better score with examples is not by itself sufficient evidence of a learning mechanism. The team developed a controlled environment, designed counterfactual contexts, performed calibration and label-noise diagnostics, and used rule exposure as a positive control to make that distinction measurable.

**Source:** December 12, 2026 final CS 182 manuscript, *Do Example Games Teach New Rules? In-Context Learning of Unfamiliar Chess Variants*. See the [public team implementation](https://github.com/anushar27/cs182-chess) and synchronized README below. The project page reports team results, not sole-authored work or a peer-reviewed publication.
