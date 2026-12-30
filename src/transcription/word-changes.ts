import { normalize, splitWords } from "./transcript";

export type WordChange = {
  kind: "same" | "removed" | "added";
  text: string;
};

const contextWords = 3;

// Length of the longest common subsequence for every pair of suffixes.
function commonSuffixes(a: string[], b: string[]) {
  const table = Array.from(
    { length: a.length + 1 },
    () => new Uint16Array(b.length + 1),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i][j] =
        a[i] === b[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
  return table;
}

// Punctuation and case differences do not count as changes in wording.
export function wordChanges(current: string, suggested: string): WordChange[] {
  const before = splitWords(current);
  const after = splitWords(suggested);
  const a = before.map(normalize);
  const b = after.map(normalize);
  const common = commonSuffixes(a, b);
  const changes: { kind: WordChange["kind"]; words: string[] }[] = [];
  const add = (kind: WordChange["kind"], word: string) => {
    const last = changes.at(-1);
    if (last?.kind === kind) last.words.push(word);
    else changes.push({ kind, words: [word] });
  };

  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      add("same", after[j]);
      i++;
      j++;
    } else if (
      i < a.length &&
      (j === b.length || common[i + 1][j] >= common[i][j + 1])
    ) {
      add("removed", before[i++]);
    } else {
      add("added", after[j++]);
    }
  }

  return changes.map(({ kind, words }, index) => ({
    kind,
    text:
      kind === "same"
        ? shorten(words, index === 0, index === changes.length - 1)
        : words.join(" "),
  }));
}

// Keep only the words next to a change so that a suggestion reads at a glance.
function shorten(words: string[], first: boolean, last: boolean) {
  const lead = first ? 0 : contextWords;
  const tail = last ? 0 : contextWords;
  if (words.length <= lead + tail + 1) return words.join(" ");
  return [
    ...words.slice(0, lead),
    "…",
    ...words.slice(words.length - tail),
  ].join(" ");
}
