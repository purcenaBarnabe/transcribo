import { verifyWords } from "./verification";
import { addAlternatives } from "./transcript";
import type { Turn, InferenceBudget } from "./types";

export type PassageRequest = {
  samples: Float32Array;
  turn: Turn;
  inference: InferenceBudget;
};
export type PassageResponse =
  { alternative?: string; matched: boolean } | { error: true };

self.onmessage = async ({ data }: MessageEvent<PassageRequest>) => {
  try {
    const words = await verifyWords(data.samples, data.inference, () => {});
    const selected = words.filter((word) => {
      const middle = (word.start + word.end) / 2;
      return middle >= data.turn.start && middle <= data.turn.end;
    });
    const [checked] = addAlternatives([data.turn], selected);
    self.postMessage({
      alternative: checked.alternative,
      matched: selected.length > 0,
    } satisfies PassageResponse);
  } catch {
    self.postMessage({ error: true } satisfies PassageResponse);
  }
};
