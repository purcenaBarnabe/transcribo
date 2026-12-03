# Brazilian Portuguese hearing benchmark

The generator renders eleven fictional turns with three eSpeak NG voices, including a name, two different amounts, a negation, short answers and an interruption. It writes mono audio and a timed speaker reference locally. Synthetic speech gives contributors a repeatable regression case. Scores from real hearings can differ substantially.

Use Python 3.10+, eSpeak NG (tested with 1.52.0), uv, and the project's pnpm dependencies. From the repository root, generate the fixture and start the production preview.

```sh
python3 benchmarks/pt-br/generate.py /tmp/transcribo-bench
pnpm exec playwright install chromium
pnpm build
pnpm preview --host 127.0.0.1 --port 4173 --strictPort
```

In another terminal, run the models and score the repeat export.

```sh
node benchmarks/pt-br/run.mjs /tmp/transcribo-bench
uv run --script benchmarks/pt-br/score.py /tmp/transcribo-bench/reference.json /tmp/transcribo-bench/repeat.txt
```

The runner times the first visible draft and final transcript, writes both exports, and repeats in the same browser profile. A new output directory starts with an empty model cache. Set `BENCH_FAST=1` to test faster speaker detection or `BENCH_SPEAKERS=3` to supply the known count. For paired comparisons, reuse the directory and compare repeat runs on the same computer, browser and model. Save each result before the next run overwrites it.

The scorer ignores punctuation, case and overlap annotations. It compares number spellings literally. It reports word error rate, speaker agreement among exactly matching words after one-to-one label mapping, and the number of reference turns of up to five words for which a majority of reference words match both wording and speaker. Unassigned and missing words cannot earn speaker credit. The script orders overlapping turns by start time.

To evaluate passage suggestions, record the original and suggested wording before applying an edit. Count corrected errors and newly introduced errors against the reference, including unchanged and empty suggestions in the trial count.
