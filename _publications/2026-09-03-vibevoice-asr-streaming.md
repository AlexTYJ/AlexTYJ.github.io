---
title: "VibeVoice-ASR-Streaming Technical Report"
collection: publications
category: multi_speaker_asr
permalink: /publication/2026-09-03-vibevoice-asr-streaming
header:
  teaser: publications/2026-09-03-vibevoice-asr-streaming.webp
excerpt: 'VibeVoice-ASR-Streaming is one of the first LLM-based end-to-end approaches to streaming speaker-attributed ASR. By interleaving fixed-size audio chunks, a small amount of lookahead audio, and previous text, it produces "who said what" as speech arrives, with no separate diarization stage. <br/><a href="https://github.com/microsoft/VibeVoice"><img src="https://img.shields.io/github/stars/microsoft/VibeVoice?style=social" alt="GitHub stars"></a>'
date: 2026-09-03
venue: 'arXiv preprint'
# TODO: fill in once the arXiv ID is live, then uncomment.
# paperurl: 'https://arxiv.org/abs/XXXX.XXXXX'
citation: '<b>Y. Tu</b>, Z. Peng, J. Yu, L. Dong, S. Xu, Y. Chang, W. Wang, Z. Wang, Z. Wang, Y. Xia, J. Zhang, X. Chen, and F. Wei. (2026). &quot;VibeVoice-ASR-Streaming Technical Report.&quot; <i>arXiv preprint</i>.'
---

Traditional speaker-attributed ASR systems treat recognition and speaker diarization as two separate tasks. End-to-end models such as VibeVoice-ASR have since unified the two within a single model, but existing unified models mainly support offline recognition, which is hard to reconcile with the low-latency requirements of real-time voice assistants and agents. This report presents VibeVoice-ASR-Streaming, one of the first LLM-based end-to-end approaches to streaming speaker-attributed ASR. It interleaves fixed-size audio chunks, a small amount of lookahead audio, and previous text, allowing the model to produce "who said what" as speech arrives, without a separate diarization stage.

For transcription accuracy, the 7B model achieves the lowest average WER/CER across five evaluation sets. For speaker attribution, it is best or tied-best on 12 of 13 evaluation settings. The 1.5B and 7B weights are released together with inference code, including a vLLM plugin for serving.

[![GitHub stars](https://img.shields.io/github/stars/microsoft/VibeVoice?style=social)](https://github.com/microsoft/VibeVoice)

<!-- TODO: add [Paper](https://arxiv.org/abs/XXXX.XXXXX){: .btn .btn--info} once the arXiv ID is live. -->
[Code](https://github.com/microsoft/VibeVoice){: .btn .btn--success}
[Documentation](https://github.com/microsoft/VibeVoice/blob/main/docs/vibevoice-asr-streaming.md){: .btn .btn--primary}
[Models](https://huggingface.co/microsoft/VibeVoice-ASR-Streaming-7B){: .btn .btn--warning}
