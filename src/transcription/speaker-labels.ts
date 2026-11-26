import type { Turn } from "./types";

type Name = { name: string; title?: string };
type SpeakerLabel = { name: string } | { role: "judge" };

const titles =
  /^(doutora?|dra?\.?|senhora?|sra?\.?|policial|promotora?|defensora?|advogad[oa]|juíza|juiz|judge|officer|attorney|counsel|mrs?\.?|ms\.?)\s+/iu;
const nameWord = String.raw`\p{Lu}[\p{Ll}\p{M}][\p{L}\p{M}]*(?:[-'’]\p{L}+)*`;
const names = new RegExp(
  `^(${nameWord}(?:(?: (?:da|das|de|do|dos|del|van|von))? ${nameWord}){0,3})(?![\\p{L}\\p{M}'’-])`,
  "u",
);
const introductions =
  /(?:^|[,.!?;]\s+)(?:(meu nome é|o meu nome é|me chamo|my name is)|(?:(?:eu )?sou(?: [oa])?|i am|i['’]m))\s+/giu;
const addresses =
  /(?:^|[.!?]\s+)(?:(?:olá[,.]?\s+)?(bom dia|boa tarde|boa noite|olá|good morning|good afternoon|good evening|hello|hi)[,\s]+)?(?=\p{L})/giu;
const greetings =
  /^(?:bom dia|boa tarde|boa noite|olá|good morning|good afternoon|good evening|hello|hi)\b/iu;
const answers =
  /^(?:sim|não|eu|obrigad[oa]|pois não|sem (?:perguntas|diligências)|yes|no|i\b|thank you)\b/iu;
const judge =
  /(?:^|[,;.!?]\s+)(?:declaro (?:a revelia|aberta a audiência)|i (?:hereby )?call (?:this|the) court to order)\b/iu;

function readName(text: string) {
  const title = titles.exec(text)?.[1];
  const start = title ? text.replace(titles, "") : text;
  const name = names.exec(start)?.[1];
  if (!name) return;
  return { name, title, tail: start.slice(name.length).trim() };
}

function addName(
  evidence: Map<number, Name | null>,
  speaker: number,
  name: Name,
) {
  const previous = evidence.get(speaker);
  if (previous === null) return;
  if (!previous) {
    evidence.set(speaker, name);
  } else if (previous.name !== name.name) {
    evidence.set(speaker, null);
  } else if (!previous.title && name.title) {
    evidence.set(speaker, name);
  }
}

function displayName({ name, title }: Name) {
  return title ? `${title[0].toUpperCase()}${title.slice(1)} ${name}` : name;
}

function directReply(prompt: Turn, reply: Turn | undefined) {
  if (
    reply &&
    reply.speaker !== null &&
    reply.speaker !== prompt.speaker &&
    !reply.overlap &&
    reply.start >= prompt.end - 0.1 &&
    reply.start - prompt.end <= 5
  ) {
    return { speaker: reply.speaker, text: reply.text.trim() };
  }
}

function followUpSpeaker(turns: Turn[], greetingIndex: number) {
  const greeting = turns[greetingIndex];
  let index = greetingIndex + 2;
  while (
    turns[index]?.speaker === greeting.speaker &&
    !turns[index].overlap &&
    turns[index].start - greeting.end <= 20
  ) {
    index++;
  }
  if (index === greetingIndex + 2) return;
  const question = turns[index - 1];
  if (
    !/\b(?:o senhor|a senhora|you)\b[^.!?]*\?$/iu.test(question.text.trim())
  ) {
    return;
  }
  const reply = directReply(question, turns[index]);
  if (reply && answers.test(reply.text)) return reply.speaker;
}

export function suggestSpeakerLabels(turns: Turn[]) {
  const introduced = new Map<number, Name | null>();
  const addressed = new Map<number, Name | null>();
  const judges = new Set<number>();

  for (const [index, turn] of turns.entries()) {
    if (turn.speaker === null || turn.overlap) continue;
    const speaker = turn.speaker;
    const text = turn.text.trim().normalize("NFC");
    if (judge.test(text)) judges.add(speaker);

    for (const match of text.matchAll(introductions)) {
      const name = readName(text.slice(match.index + match[0].length));
      // “I am” and “sou” need a title to distinguish names from ordinary speech.
      if (name && (match[1] || name.title)) addName(introduced, speaker, name);
    }

    const reply = directReply(turn, turns[index + 1]);
    if (!reply) continue;

    for (const match of text.matchAll(addresses)) {
      const name = readName(text.slice(match.index + match[0].length));
      if (!name?.title) continue;
      const directed = match[1]
        ? /^[.!]?$/.test(name.tail) && greetings.test(reply.text)
        : /^(?:\?|,\s[^.!?]*\?)$/.test(name.tail) && answers.test(reply.text);
      if (!directed) continue;
      addName(addressed, reply.speaker, name);
      if (match[1]) {
        // The brief greeting and the answer can be placed in different voice clusters.
        const followUp = followUpSpeaker(turns, index);
        if (followUp !== undefined) addName(addressed, followUp, name);
      }
    }
  }

  const labels = new Map<number, SpeakerLabel>();
  for (const speaker of new Set([
    ...introduced.keys(),
    ...addressed.keys(),
    ...judges,
  ])) {
    const name = introduced.get(speaker) ?? addressed.get(speaker);
    // Conflicting introductions may indicate that diarization merged voices.
    if (introduced.get(speaker) === null) continue;
    if (name) labels.set(speaker, { name: displayName(name) });
    else if (judges.has(speaker)) labels.set(speaker, { role: "judge" });
  }
  return labels;
}
