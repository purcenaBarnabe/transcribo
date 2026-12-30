import { describe, expect, it } from "vitest";
import { wordChanges } from "../../src/transcription/word-changes";

describe("wording suggestions", () => {
  it("marks replaced words and ignores case and punctuation", () => {
    expect(
      wordChanges("A audiência começou.", "a audiência foi aberta"),
    ).toEqual([
      { kind: "same", text: "a audiência" },
      { kind: "removed", text: "começou." },
      { kind: "added", text: "foi aberta" },
    ]);
  });

  it("shows words that only one of the versions has", () => {
    expect(wordChanges("Eu não vi.", "Eu vi.")).toEqual([
      { kind: "same", text: "Eu" },
      { kind: "removed", text: "não" },
      { kind: "same", text: "vi." },
    ]);
    expect(wordChanges("No local.", "No local, não.")).toEqual([
      { kind: "same", text: "No local," },
      { kind: "added", text: "não." },
    ]);
  });

  it("shortens long unchanged passages around the change", () => {
    const changes = wordChanges(
      "um dois três quatro cinco seis sete oito nove dez onze doze",
      "um dois três quatro cinco sexto sete oito nove dez onze doze",
    );
    expect(changes).toEqual([
      { kind: "same", text: "… três quatro cinco" },
      { kind: "removed", text: "seis" },
      { kind: "added", text: "sexto" },
      { kind: "same", text: "sete oito nove …" },
    ]);
  });
});
