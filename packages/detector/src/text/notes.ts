import type { Segment } from "./segments.mjs";

const LONG_SENTENCE = 25;
/** Fewer sentences say nothing about rhythm. */
const ENOUGH = 20;

export interface Note {
  line: number;
  message: string;
}

/** What is worth a look in a longer text. These are not signs and never fail a check. */
export function textNotes(text: Segment[]): Note[] {
  const notes: Note[] = [];
  const prose = text.filter((s) => !/^(?:\||#|\w+:\s)/.test(s.text));
  const lengths: number[] = [];
  for (const { line, text: content } of prose) {
    for (const sentence of content.split(
      /(?<=[.!?…])["”»)]*\s+(?=["“«(]?[\p{Lu}\d])/u,
    )) {
      const words = sentence.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length;
      if (!words) continue;
      if (/[.!?…]["”»)]*$/.test(sentence)) lengths.push(words);
      if (words > LONG_SENTENCE)
        notes.push({
          line,
          message: `Sentence of ${words} words: “${sentence.slice(0, 60)}…”`,
        });
    }
  }
  if (lengths.length >= ENOUGH) {
    const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const spread = Math.sqrt(
      lengths.reduce((sum, n) => sum + (n - mean) ** 2, 0) / lengths.length,
    );
    if (spread / mean < 0.35)
      notes.push({
        line: 0,
        message: `Sentences are all about the same length (${mean.toFixed(0)} words): let the content decide`,
      });
  }
  const all = prose.map((s) => s.text).join(" ");
  const words = all.split(/\s+/).length;
  const dashes = all.match(/—/g)?.length ?? 0;
  // In Russian the dash is often required by grammar, so it is not counted there.
  if (!/[а-яё]/i.test(all) && dashes >= 4 && (dashes / words) * 1000 > 6)
    notes.push({
      line: 0,
      message: `${dashes} em dashes in ${words} words: people use about 3 in 1000`,
    });
  return notes;
}
