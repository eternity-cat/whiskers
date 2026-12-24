/** What an edit must not lose or invent: numbers, links, names, and the words that limit a claim. */
export interface FactChange {
  kind: "number" | "link" | "name" | "code" | "limit";
  fact: string;
}

export interface FactDiff {
  lost: FactChange[];
  added: FactChange[];
}

const LIMITS = [
  ...["may", "might", "could", "often", "usually", "sometimes", "about"],
  ...["almost", "some", "most", "only", "except", "unless", "until", "if"],
  ...["at least", "up to", "from", "within", "optional", "beta"],
  ...["может", "могут", "обычно", "часто", "иногда", "около", "примерно"],
  ...["почти", "некоторые", "только", "кроме", "если", "до", "от", "не менее"],
  ...["не более", "как правило", "по возможности", "пока"],
  ...["puede", "pueden", "suele", "suelen", "casi", "algunos", "algunas"],
  ...["solo", "excepto", "salvo", "hasta", "desde", "al menos", "si"],
];
/** These limit something only before a number: “from 5000”, “до 10”. */
const BEFORE_NUMBER = new Set(["from", "about", "до", "от", "desde", "hasta"]);

const limitPattern = (word: string) =>
  new RegExp(
    `(?<![\\p{L}])${word}${BEFORE_NUMBER.has(word) ? "\\s+[$€£₽]?\\d" : "(?![\\p{L}])"}`,
    "giu",
  );

/** “5 000”, “5,000” and “5000” are the same number, and so are “3,5” and “3.5”. */
const number = (raw: string) =>
  raw
    .replace(/[\s\u00a0\u202f](?=\d{3}(?!\d))/g, "")
    .replace(/[.,](?=\d{3}(?!\d))/g, "")
    .replace(",", ".");

/** Russian and Spanish names change their endings, so a name is compared by its beginning. */
const stem = (name: string) =>
  name.toLowerCase().slice(0, Math.max(4, name.length - 2));

function factsOf(text: string): Map<string, FactChange> {
  const facts = new Map<string, FactChange>();
  const add = (kind: FactChange["kind"], key: string, fact: string) =>
    facts.set(`${kind} ${key}`, { kind, fact });
  let rest = text;
  const take = (
    kind: FactChange["kind"],
    pattern: RegExp,
    key: (match: string) => string,
  ) => {
    rest = rest.replace(pattern, (match) => {
      add(kind, key(match), match.trim());
      return " ";
    });
  };
  take("code", /`[^`\n]+`/g, (m) => m);
  take("link", /https?:\/\/[^\s)>\]"»]+|[\w.+-]+@[\w-]+\.[\w.]+\w/g, (m) =>
    m.replace(/[.,]$/, ""),
  );
  const words = rest;
  take(
    "number",
    /\d+(?:[\s\u00a0\u202f]\d{3}(?!\d))*(?:[.,:]\d+)*\s?%?/g,
    (m) => number(m.trim()).replace(/\s/g, ""),
  );
  // A capital inside a sentence, or inside a word: "Google Drive", "iPhone".
  for (const [name] of words.matchAll(
    /(?<=[\p{Ll}\p{N},;:)][^\S\n]+[«“"(]?)\p{Lu}[\p{L}\p{N}]+|\p{L}*\p{Ll}\p{Lu}\p{L}*/gu,
  ))
    add("name", stem(name), name);
  return facts;
}

/** Compares a text before and after an edit. It sees words, not meaning: read both texts too. */
export function compareFacts(before: string, after: string): FactDiff {
  const [was, now] = [factsOf(before), factsOf(after)];
  const names = after.toLowerCase();
  const namesBefore = before.toLowerCase();
  const missing = (
    from: Map<string, FactChange>,
    to: Map<string, FactChange>,
    other: string,
  ) =>
    [...from]
      .filter(
        ([key, { kind, fact }]) =>
          !to.has(key) && !(kind === "name" && other.includes(stem(fact))),
      )
      .map(([, change]) => change);
  const lost = missing(was, now, names);
  const added = missing(now, was, namesBefore);
  for (const word of LIMITS) {
    const count = (text: string) =>
      [...text.matchAll(limitPattern(word))].length;
    const difference = count(after) - count(before);
    if (difference < 0) lost.push({ kind: "limit", fact: word });
    if (difference > 0) added.push({ kind: "limit", fact: word });
  }
  return { lost, added };
}
