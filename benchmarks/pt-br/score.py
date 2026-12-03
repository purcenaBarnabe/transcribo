# /// script
# requires-python = ">=3.10"
# dependencies = ["rapidfuzz==3.14.3", "scipy==1.15.3"]
# ///
"""Score a Transcribo export against the generated hearing."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

from rapidfuzz.distance import Levenshtein
from scipy.optimize import linear_sum_assignment


def flatten(rows):
    words, owners = [], []
    for index, row in enumerate(rows):
        for word in re.findall(r"[^\W_]+", row["text"].casefold()):
            words.append(word)
            owners.append(index)
    return words, owners


def read_export(path):
    rows = []
    for block in re.split(r"\n\s*\n", path.read_text().strip()):
        if not block:
            continue
        header, body = block.split("\n", 1)
        label = header.split("] ", 1)[1].split(" · ")[0]
        body = re.sub(r"\[(?:Falas sobrepostas|Overlapping speech): (.*?)\]", r"\1", body, flags=re.S)
        rows.append(dict(speaker=label, text=body))
    return rows


def score(reference, actual):
    ref, ref_owner = flatten(reference)
    hyp, hyp_owner = flatten(actual)
    speakers = sorted({r["speaker"] for r in reference})
    labels = sorted({r["speaker"] for r in actual} - {"Sem locutor", "Unassigned"})
    matches = Counter()
    by_turn = [Counter() for _ in reference]
    for tag, a, b, c, d in Levenshtein.opcodes(ref, hyp):
        if tag == "equal":
            for i, j in zip(range(a, b), range(c, d)):
                turn = ref_owner[i]
                label = actual[hyp_owner[j]]["speaker"]
                matches[reference[turn]["speaker"], label] += 1
                by_turn[turn][label] += 1
    matrix = [[matches[s, label] for label in labels] for s in speakers]
    rows, cols = linear_sum_assignment(matrix, maximize=True)
    mapping = {speakers[i]: labels[j] for i, j in zip(rows, cols)}
    lengths = Counter(ref_owner)
    short = [i for i in lengths if lengths[i] <= 5]
    correct_short = sum(by_turn[i][mapping.get(reference[i]["speaker"])] > lengths[i] / 2 for i in short)
    return dict(word_error_rate=Levenshtein.distance(ref, hyp) / len(ref),
                correctly_attributed_matching_words=sum(matches[s, label] for s, label in mapping.items()),
                matching_words=matches.total(), short_turns_correct=correct_short, short_turns=len(short),
                displayed_blocks=len(actual))


if __name__ == "__main__":
    print(json.dumps(score(json.loads(Path(sys.argv[1]).read_text()), read_export(Path(sys.argv[2]))), indent=2))
