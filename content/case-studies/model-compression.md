---
commit: d4b72a8363f6a4f2aa9a1de216d74996618b47ab
updatedAt: "2026-12-25T13:11:05-08:00"
repository: null
---

## Starting point

The question behind this project was not how to train a more accurate neural network, but how much of a model's accuracy can be retained while representing its weights with substantially fewer bits. A uniform reduction in precision is attractive because it simplifies the format, but it assumes every layer and filter is equally tolerant of quantization. It was unclear whether that assumption was justified.

The initial experimental platform is a frozen, ImageNet-pretrained ResNet-18 evaluated on Imagenette, with labels mapped back to the original 1,000 ImageNet classes. The study operates on convolution and linear weights only. Activations, biases and batch-normalization parameters remain floating point. Weight quantization is simulated by replacing weights with their dequantized approximations; neither an integer inference kernel nor a packed storage format is implemented.

The project has consequently evolved around two distinct questions: which weights should receive a higher precision budget, and whether a better choice of 4-bit values can reduce the need for extra bits in the first place.

## Existing research and motivation

Post-training quantization (PTQ) changes an already-trained model without an end-to-end retraining cycle. Two useful points of comparison for the approach are:

- [AdaRound (Nagel et al., ICML 2020)](https://proceedings.mlr.press/v119/nagel20a.html): optimizes how weights are rounded using unlabeled examples and a local reconstruction objective, instead of relying entirely on nearest rounding.
- [BRECQ (Li et al., ICLR 2021)](https://arxiv.org/abs/2102.05426): reconstructs network blocks and considers sensitivity in low-precision settings, rather than treating weight errors independently of the network.

Both establish why data-dependent reconstruction is more informative than minimizing a generic distance between floating-point and quantized weights. This project is a deliberately smaller experiment: it searches a finite set of per-channel clipping thresholds using fixed weights, instead of implementing their rounding optimization or block reconstruction. The papers are methodological context, not directly benchmarked competitors.

## Ideas and technical approach

### Idea 1: Estimate layer sensitivity without evaluating a model for every possible allocation

A straightforward way to find important layers is to upgrade each layer separately from 4-bit to 8-bit and measure its effect on end-to-end accuracy. That becomes expensive when there are many candidate layers or several allowable bit widths. A cheaper proxy is the change in the layer's outputs on a small set of inputs after quantization.

For an output filter with weights $w$ and unfolded input patches $X$, the reconstruction error produced by the dequantized approximation $q$ is

$$
\|X(w-q)\|_2^2 = (w-q)^T X^T X(w-q).
$$

Unlike weight-space error $\|w-q\|^2$, this expression weights perturbations by the activation statistics. Errors pointing along directions frequently excited by the inputs can be much more consequential than equally large errors in unused directions. This motivated the local output-error proxy and a budgeted 4/8-bit allocation, with exact-cost random allocations as a comparison.

### Idea 2: Clipping may be a cheaper alternative to a higher bit width

Symmetric per-channel W4 uses signed levels from -7 to 7. A clipping threshold $t$ determines the scale $s=t/7$:

$$
q=s\,\operatorname{clip}(\operatorname{round}(w/s),-7,7).
$$

Max-absolute scaling avoids saturation but can waste quantization resolution on a few extreme weights. Reducing the threshold introduces saturation for outliers while giving the rest of the channel smaller rounding increments. Rather than choosing one threshold everywhere, the method tries five candidates (100%, 90%, 80%, 70% and 60% of the maximum absolute weight) for each output channel. Keeping the max-absolute candidate in the search makes it possible to isolate the effect of clipping against the original W4 baseline.

### Idea 3: Compensate for upstream quantization errors

Local reconstruction typically assumes clean floating-point inputs. Once an earlier layer is quantized, subsequent layers receive different inputs. A sequential variant uses the actual compressed upstream activations $X_q$ and minimizes

$$
\|Xw-X_q q\|_2^2.
$$

The hypothesis was that this could compensate for some upstream degradation. It is not guaranteed: the candidate thresholds are constrained, and ReLU, normalization and residual connections make local reconstruction imperfectly correlated with final classification accuracy.

## Experiments

### Experiment 1: Exploratory layer sensitivity

The November pilot used 32 images for the proxy, 128 separate training images for per-layer sensitivity sweeps, and 256 validation images for evaluation. The retained run produced 36.72% top-1 accuracy at uniform W4 and 62.89% at both FP32 and uniform W8. A proxy-selected mixed allocation reached 62.89% at 5.980 mean weight bits, compared with 55.34% averaged across three random allocations of the same nominal cost.

The proxy and direct sensitivity rankings had Spearman correlation 0.356: useful enough to motivate more investigation, but not a strong predictor of the full ranking. The proxy was much cheaper to compute (1.50 s versus 39.30 s for the sweep), which measures the allocation procedure, not inference speed. Small samples and only three random draws make this a pilot result rather than a demonstrated general-purpose allocation algorithm.

Two small early layers, the initial convolution and the first residual block's initial convolution, emerged as interesting targets. Their size motivated testing whether a carefully localized change could recover a disproportionate amount of performance.

### Experiment 2: Fresh fixed-split follow-up

The follow-up fixed the two pilot-selected layers, rather than searching again on the new evaluation data. It used two disjoint evaluation sets of 1,024 images and three disjoint unlabeled calibration sets of 64 images each. The manifest records the splits and seeds, and all methods use the same frozen checkpoint. The test images are held out from the new calibration, but their relationship to the original ImageNet training data and early exploration is not fully known.

Seven comparison groups separate uniform precision, selective precision, weight-MSE threshold selection, clean-input activation reconstruction and sequential reconstruction. Each calibration-dependent variant is evaluated for three calibration seeds. Repeated predictions on the same image are averaged before image-paired uncertainty estimates are computed.

| Method | Mean weight bits | Pooled top-1 |
|---|---:|---:|
| FP32 | 32 | 67.43% |
| Uniform W8 | 8 | 68.02% |
| Uniform W4 | 4 | 36.87% |
| Two layers W8 | 4.016 | 54.59% |
| W4 weight-MSE clipping | 4 | 43.85% |
| W4 clean-input activation clipping | 4 | 52.07% |
| W4 sequential activation clipping | 4 | 52.34% |

![Accuracy by precision and clipping objective across the two evaluation splits](assets/clipping_study.png)

The two selected layers contain 46,272 of the 11,678,912 quantized weights (0.396%). Upgrading them to W8 recovers 17.72 percentage points over uniform W4, with only about 23,136 theoretical additional packed weight bytes, excluding scale, bias, buffer and padding overhead.

Sequential W4 clipping recovers 15.48 points over uniform W4 and 8.50 points over weight-MSE clipping. However, it improves over clean-input activation clipping by only 0.28 points (approximate paired 95% interval -0.18 to +0.74). It still trails the selective W8 control by 2.25 points. Thus, the data supports activation-aware reconstruction, but not a clear advantage for the more complex sequential procedure in this setting.

The follow-up retains raw predictions, split manifests, method summaries and a reproducible test pipeline. The 22,528 recorded evaluations include repeated predictions for different methods and calibration seeds; they are not 22,528 independent images.

## Current conclusions

The result is not near-lossless 4-bit inference. The gap to FP32 remains substantial. Instead, the project demonstrates that a very small subset of early weights can have an outsized effect on accuracy in this particular architecture, and that activation-aware clipping improves a fixed W4 format much more than weight-MSE clipping.

The strongest practical control remains the selective W8 upgrade. It improves accuracy more than the best W4 clipping variant, at an extremely small nominal bit-budget increase. Uniform clipping may nevertheless be attractive when a hardware path requires all layers to use one precision. That advantage has not been measured here.

The next meaningful experiment is to predefine clipping across more layers, test additional pretrained architectures on fresh splits, and evaluate a genuinely bit-packed implementation. The present results do not establish a novel general quantizer, independence from original ImageNet pretraining, or any actual latency, energy, and storage improvements.
