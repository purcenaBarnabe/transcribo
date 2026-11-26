import { describe, expect, it } from "vitest";
import { suggestSpeakerLabels } from "../../src/transcription/speaker-labels";
import type { Turn } from "../../src/transcription/types";

function turn(
  speaker: number | null,
  text: string,
  start: number,
  overlap = false,
): Turn {
  return { speaker, text, start, end: start + 1, overlap };
}

describe("speaker label suggestions", () => {
  it("picks up first-person introductions in both languages", () => {
    const labels = suggestSpeakerLabels([
      turn(0, "Bom dia, meu nome é Joana da Costa.", 0),
      turn(1, "I'm Officer Riley Chen.", 2),
      turn(2, "My name is Elliot Brooks.", 4),
      turn(3, "Sou testemunha da ocorrência.", 6),
    ]);
    expect([...labels]).toEqual([
      [0, { name: "Joana da Costa" }],
      [1, { name: "Officer Riley Chen" }],
      [2, { name: "Elliot Brooks" }],
    ]);
  });

  it("suggests a legal role and assigns a name from a direct reply", () => {
    const labels = suggestSpeakerLabels([
      turn(0, "Declaro aberta a audiência.", 0),
      turn(0, "Dra. Luísa Nogueira, tem perguntas?", 2),
      turn(2, "Sem perguntas.", 4),
      turn(2, "Olá, boa tarde, policial Rafael Duarte.", 6),
      turn(5, "Boa tarde, doutora.", 8),
      turn(2, "O senhor se recorda do ocorrido?", 10),
      turn(6, "Eu me lembro.", 12),
    ]);
    expect(labels.get(0)).toEqual({ role: "judge" });
    expect(labels.get(2)).toEqual({ name: "Dra. Luísa Nogueira" });
    expect(labels.get(5)).toEqual({ name: "Policial Rafael Duarte" });
    expect(labels.get(6)).toEqual({ name: "Policial Rafael Duarte" });
  });

  it("leaves mentions, conflicting names and overlapping introductions unlabeled", () => {
    const labels = suggestSpeakerLabels([
      turn(0, "A promotora Isabel Lima acompanhou o depoimento.", 0),
      turn(1, "Sim.", 2),
      turn(0, "Doutora Isabel Lima?", 4),
      turn(1, "Sim.", 12),
      turn(2, "My name is Casey Lane.", 14, true),
      turn(3, "Meu nome é Julia Reis.", 16),
      turn(3, "Meu nome é Fernanda Reis.", 18),
      turn(null, "Meu nome é Lucas Teixeira.", 20),
    ]);
    expect(labels.size).toBe(0);
  });
});
