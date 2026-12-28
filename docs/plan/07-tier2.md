# Part 7 — Tier 2 open-vocabulary experiment

**Status:** not started. It needs recordings of dysarthric speech and a GPU, and the first question is whether the recogniser of Part 4 is good enough on such speech.

**Goal:** a reproducible experiment showing how much per-speaker fine-tuning reduces word error rate on dysarthric speech, with a chart of our own numbers.

**PRD:** section 11.4 (lines 510–519), 11.8 (586–595), experiment E4 (line 618), FR-15 (line 292), FR-34 (line 315), build step 11 (line 989).

## Milestones

1. Data loader for one speaker from a public dataset, with a fixed train and held-out split.
2. Baseline word error rate with the unadapted model.
3. LoRA fine-tune of `whisper-small` on a free GPU notebook; record rank, steps and data size.
4. Word error rate after fine-tuning on the held-out set; the before/after chart.
5. Optional: a transcribe endpoint and the "I also heard" line on the confirm screen.

Before quoting any figure from the PRD's references in a pitch, open the paper and check it. They have not been verified.

## Open questions for the interview

- Is live Tier 2 inference wanted in the product, or only the chart?
- Which dataset and speaker?
- If live: where does the GPU come from, and what consent covers sending audio to a server?
