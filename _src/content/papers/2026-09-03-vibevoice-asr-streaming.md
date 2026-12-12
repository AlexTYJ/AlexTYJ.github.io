---
title: VibeVoice-ASR-Streaming Technical Report
featured_order: 2
featured_summary_zh: 在音频到达时同步转写并标注说话人，直接输出「谁说了什么」。
featured_summary_en: Transcribes speech as it arrives and attributes each utterance to its speaker in a single model.
category: multi_speaker_asr
permalink: /publication/2026-09-03-vibevoice-asr-streaming
excerpt: VibeVoice-ASR-Streaming is one of the first LLM-based end-to-end approaches to streaming speaker-attributed
  ASR. By interleaving fixed-size audio chunks, a small amount of lookahead audio, and previous text, it produces
  "who said what" as speech arrives, with no separate diarization stage.
date: 2026-09-03
venue: arXiv preprint arXiv:2609.02812
paperurl: https://arxiv.org/abs/2609.02812
citation: <b>Y. Tu</b>, Z. Peng, J. Yu, L. Dong, S. Xu, Y. Chang, W. Wang, Z. Wang, Z. Wang, Y. Xia, R. Yuan, J.
  Zhang, X. Chen, and F. Wei. (2026). &quot;VibeVoice-ASR-Streaming Technical Report.&quot; <i>arXiv preprint arXiv:2609.02812</i>.
figure: publications/2026-09-03-vibevoice-asr-streaming.webp
resources:
  Paper: https://arxiv.org/abs/2609.02812
  Code: https://github.com/microsoft/VibeVoice
  Documentation: https://github.com/microsoft/VibeVoice/blob/main/docs/vibevoice-asr-streaming.md
  Models: https://huggingface.co/microsoft/VibeVoice-ASR-Streaming-7B
---

Traditional speaker-attributed ASR systems treat recognition and speaker diarization as two separate tasks. End-to-end models such as VibeVoice-ASR have since unified the two within a single model, but existing unified models mainly support offline recognition, which is hard to reconcile with the low-latency requirements of real-time voice assistants and agents. This report presents VibeVoice-ASR-Streaming, one of the first LLM-based end-to-end approaches to streaming speaker-attributed ASR. It interleaves fixed-size audio chunks, a small amount of lookahead audio, and previous text, allowing the model to produce "who said what" as speech arrives, without a separate diarization stage.

For transcription accuracy, the 7B model achieves the lowest average WER/CER across five evaluation sets. For speaker attribution, it is best or tied-best on 12 of 13 evaluation settings. The 1.5B and 7B weights are released together with inference code, including a vLLM plugin for serving.
