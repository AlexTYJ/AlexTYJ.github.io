---
title: VibeVoice-ASR-BitNet Technical Report
category: multi_speaker_asr
permalink: /publication/2026-07-23-vibevoice-asr-bitnet
excerpt: VibeVoice-ASR-BitNet compresses VibeVoice-ASR for real-time multilingual recognition on edge CPUs through
  heterogeneous quantization, custom SIMD kernels, and fused operators. It is 1.6-2.3x faster than Whisper.cpp at
  comparable model sizes.
date: 2026-07-23
venue: arXiv preprint arXiv:2607.21075
paperurl: https://arxiv.org/abs/2607.21075
citation: S. Xu, T. Song, S. Huang, Z. Peng, Y. Xia, <b>Y. Tu</b>, X. Huang, X. Wu, W. Wang, Y. Chang, J. Yu, L.
  Dong, and F. Wei. (2026). &quot;VibeVoice-ASR-BitNet Technical Report.&quot; <i>arXiv preprint arXiv:2607.21075</i>.
figure: publications/2026-07-23-vibevoice-asr-bitnet.webp
resources:
  Paper: https://arxiv.org/abs/2607.21075
  Code: https://github.com/microsoft/VibeASR.cpp
  Microsoft Research: https://www.microsoft.com/en-us/research/publication/vibevoice-asr-bitnet-technical-report/
---

VibeVoice-ASR-BitNet is a compressed variant of VibeVoice-ASR optimized for real-time inference on edge CPUs. It applies full-pipeline INT8 quantization to the VAE acoustic tokenizer and BitNet-style ternary weights to the autoregressive language model, while progressive quantization-aware training preserves accuracy. Custom SIMD kernels and fused ggml operators target both ARM and x86 platforms, achieving real-time recognition on low-thread-count CPUs.
