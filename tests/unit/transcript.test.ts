import { describe, expect, it } from "vitest";
import {
  addAlternatives,
  buildTurns,
  editTranscript,
  transcriptParts,
  exportText,
  formatTime,
  preserveDraftEdits,
  turnAt,
} from "../../src/transcription/transcript";

describe("speaker turns", () => {
  it("keeps chronological speakers, literal words and unassigned speech", () => {
    const turns = buildTurns(
      [
        { text: " Eu", start: 0, end: 0.2 },
        { text: " eu disse.", start: 0.23, end: 0.8 },
        { text: " right.", start: 1.1, end: 1.55 },
        { text: " Okay.", start: 3, end: 3.3 },
      ],
      [
        { speaker: 2, start: 1, end: 2 },
        { speaker: 0, start: 0, end: 1 },
      ],
    );
    expect(turns.map(({ speaker, text }) => [speaker, text])).toEqual([
      [0, "Eu eu disse."],
      [2, "right."],
      [null, "Okay."],
    ]);
  });

  it("joins apostrophe-led word fragments", () => {
    const words = ["It", "’s", "nine", "o", "'clock."].map((text, i) => ({
      text,
      start: i,
      end: i + 1,
    }));
    expect(buildTurns(words, [])[0].text).toBe("It’s nine o'clock.");
  });

  it("flags actual simultaneous speech without flagging sequential speakers", () => {
    const words = [{ text: "Yes.", start: 0, end: 0.75 }];
    expect(
      buildTurns(words, [
        { speaker: 0, start: 0, end: 0.5 },
        { speaker: 1, start: 0.5, end: 1 },
      ])[0].overlap,
    ).toBe(false);
    expect(
      buildTurns(words, [
        { speaker: 0, start: 0, end: 0.5 },
        { speaker: 1, start: 0.3, end: 1 },
      ])[0].overlap,
    ).toBe(true);
  });

  it("splits after a long pause and formats hour-long recordings", () => {
    const turns = buildTurns(
      [
        { text: "Olá", start: 0, end: 0 },
        { text: "Olá", start: 2, end: 2.5 },
      ],
      [],
    );
    expect(turns).toHaveLength(2);
    expect(formatTime(3723.96)).toEqual("1:02:03");
  });

  it("finds the turn being played, including the pause after it", () => {
    const turns = [1, 4, 9].map((start) => ({
      speaker: 0,
      start,
      end: start + 2,
      text: "Sim.",
      overlap: false,
    }));
    expect([0, 1, 3.5, 3.97, 8, 60].map((time) => turnAt(turns, time))).toEqual(
      [undefined, 0, 0, 1, 1, 2],
    );
    expect(turnAt([], 5)).toBeUndefined();
  });
});

describe("verification and export", () => {
  const first = {
    speaker: 0,
    text: "A audiência começou.",
    start: 0,
    end: 1,
    overlap: false,
  };
  const second = {
    speaker: 2,
    text: "Yes, indeed.",
    start: 2,
    end: 3,
    overlap: true,
  };

  it("shows independent text where models disagree and keeps the original wording", () => {
    const result = addAlternatives(
      [first, second],
      [
        { text: "a audiência começou", start: 0, end: 1 },
        { text: "Yes, it did", start: 2.1, end: 2.8 },
      ],
    );
    expect(result).toEqual([first, { ...second, alternative: "Yes, it did" }]);
    expect(
      exportText(
        result,
        (speaker) => `Speaker ${speaker}`,
        "Overlapping speech",
      ),
    ).toBe(
      "[00:00] Speaker 0\nA audiência começou.\n\n[00:02] Speaker 2 · Overlapping speech\nYes, indeed.",
    );
  });
});

describe("second-model wording at the edges of a turn", () => {
  const turn = (start: number, end: number, text: string) => ({
    speaker: 0,
    start,
    end,
    text,
    overlap: false,
  });
  const word = (start: number, end: number, text: string) => ({
    start,
    end,
    text,
  });
  const alternatives = (...input: Parameters<typeof addAlternatives>) =>
    addAlternatives(...input).map(({ alternative }) => alternative);

  it("ignores a shared word timed on the other side of a boundary", () => {
    expect(
      alternatives(
        [turn(33.2, 34.9, "Boa tarde, doutora."), turn(35.2, 36, "O senhor?")],
        [
          word(33, 33.4, "Boa"),
          word(33.4, 34, "tarde,"),
          word(34, 34.9, "doutora."),
          word(34.9, 35.1, "O"),
          word(35.2, 35.7, "senhor?"),
        ],
      ),
    ).toEqual([undefined, undefined]);
    expect(
      alternatives(
        [turn(0, 1, "Carrega caixa? Não,"), turn(1, 2, "não, senhor.")],
        [
          word(0, 0.4, "Carrega"),
          word(0.4, 0.7, "caixa?"),
          word(1, 1.1, "Não,"),
          word(1.1, 1.3, "não,"),
          word(1.3, 1.9, "senhor."),
        ],
      ),
    ).toEqual([undefined, undefined]);
  });

  it("keeps a real difference next to a boundary", () => {
    expect(
      alternatives(
        [
          turn(99.6, 102.7, "Fazer um cajeto"),
          turn(102.7, 104, "e não sabia."),
        ],
        [
          word(99.6, 101.9, "Fazer"),
          word(101.9, 102.1, "um"),
          word(102.1, 102.4, "cafeto"),
          word(102.5, 102.7, "e"),
          word(102.9, 103.1, "não"),
          word(103.1, 103.5, "sabia."),
        ],
      ),
    ).toEqual(["Fazer um cafeto", undefined]);
  });

  it("keeps a last word that trails off into a pause", () => {
    expect(
      alternatives(
        [turn(51, 52.9, "O começo da noite."), turn(55, 56, "Quando?")],
        [
          word(51, 51.2, "O"),
          word(52, 52.5, "começo"),
          word(52.5, 52.8, "da"),
          word(52.8, 53.8, "noite."),
          word(55, 55.8, "Quando?"),
        ],
      ),
    ).toEqual([undefined, undefined]);
  });
});

it("preserves draft corrections across speaker splits and labels unedited turns", () => {
  const words = ["Sim.", "Não.", "Depois."].map((text, i) => ({
    text,
    start: [0, 1, 4][i],
    end: [1, 2, 5][i],
  }));
  const draft = buildTurns(words, []);
  const final = buildTurns(
    words,
    [
      { speaker: 0, start: 0, end: 1 },
      { speaker: 1, start: 1, end: 5 },
    ],
    draft,
  );
  const edited = [{ ...draft[0], text: "Sim. Eu não." }, draft[1]];
  expect(
    preserveDraftEdits(final, edited, draft).map((t) => [t.speaker, t.text]),
  ).toEqual([
    [null, "Sim. Eu não."],
    [1, "Depois."],
  ]);
});

it("joins consecutive displayed speakers and keeps mixed overlap scoped to the words", () => {
  const turns = [
    { speaker: 1, start: 0, end: 2, text: "Eu disse", overlap: false },
    { speaker: 7, start: 2, end: 3, text: "não.", overlap: true },
    { speaker: 2, start: 3, end: 4, text: "Quando?", overlap: false },
    { speaker: 1, start: 4, end: 5, text: "Ontem.", overlap: false },
  ];
  expect(
    exportText(turns, (id) => (id === 2 ? "B" : "A"), "Sobreposição"),
  ).toBe(
    "[00:00] A\nEu disse [Sobreposição: não.]\n\n[00:03] B\nQuando?\n\n[00:04] A\nOntem.",
  );
});

it("retains exact free-form text through cross-turn edits, deletion and typing again", () => {
  let turns = buildTurns(
    [
      { text: "Sim.", start: 0, end: 1 },
      { text: "Não.", start: 3, end: 4 },
    ],
    [],
  );
  const label = () => "Voz";
  for (const next of [
    "[00:00] Voz\nSim, talvez.\n\n[00:03] Voz\nNão.",
    "Uma linha\nmais uma.  ",
    "",
    "Outro texto.\n",
  ]) {
    const old = exportText(turns, label, "Sobreposição");
    turns = editTranscript(
      turns,
      transcriptParts(turns, label, "Sobreposição"),
      old,
      next,
    );
    expect(exportText(turns, label, "Sobreposição")).toBe(next);
    expect(turns.map((turn) => turn.start)).toEqual([0, 3]);
  }
});
