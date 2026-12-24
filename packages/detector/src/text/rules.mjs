// Signs of template writing in English, Russian and Spanish. They show places to rewrite and never say who wrote the text.
// Plain JavaScript on purpose: the agent hook runs it without a build. Each sign is described in catalog/rules/WH-T*.md.
import { segments } from "./segments.mjs";

/** @typedef {import("./segments.mjs").Segment} Segment */
/** @typedef {{ line: number, message: string, excerpt: string }} Hit */
/** @typedef {{ id: string, level: "P0" | "P1" | "P2", find(text: Segment[], path: string): Hit[] }} TextRule */

/** A phrase in any alphabet: `\b` of JavaScript knows only Latin letters. @param {string[]} parts */
const phrase = (...parts) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}_])(?:${parts.join("|")})(?![\\p{L}\\p{N}_])`,
    "iu",
  );

/** The words around the place, not the whole line: a compiled translation file is one line. @param {string} text @param {number} at @param {number} length */
export function around(text, at, length) {
  const from = Math.max(0, at - 50);
  const to = Math.min(text.length, at + length + 50);
  return `${from ? "…" : ""}${text.slice(from, to).trim()}${to < text.length ? "…" : ""}`;
}

/**
 * @param {string} id
 * @param {"P0" | "P1" | "P2"} level
 * @param {string} message
 * @param {RegExp[]} patterns
 * @param {{ skip?: RegExp }} [options] skip: files where this is normal
 * @returns {TextRule}
 */
function rule(id, level, message, patterns, { skip } = {}) {
  return {
    id,
    level,
    find: (text, path) =>
      skip?.test(path)
        ? []
        : text.flatMap((s) => {
            const match = patterns.map((p) => p.exec(s.text)).find(Boolean);
            return match
              ? [
                  {
                    line: s.line,
                    message,
                    excerpt: around(s.text, match.index, match[0].length),
                  },
                ]
              : [];
          }),
  };
}

/** Legal texts have their own language. */
const LEGAL =
  /(?:^|[/_.-])(?:legal|privacy|terms|licen[cs]e|cookies?|eula|dpa|offer|oferta|imprint|impressum)/i;
const SENTENCE = "(?:^|[.!?…:]\\s+)";

/** @type {TextRule} */
const labelledList = {
  id: "WH-T17",
  level: "P2",
  find(text, path) {
    // In documentation the reader looks things up, and labels help.
    if (
      !/\.mdx?$/i.test(path) ||
      /(?:^|\/)(?:docs?|releases|README)/i.test(path)
    )
      return [];
    const items = text.filter((s) =>
      /^(?:[-*•]|\d+\.)\s+\*\*[^*]+(?::\*\*|\*\*\s*[:—–-])/.test(s.text),
    );
    const first = items[0];
    return first && items.length >= 3
      ? [
          {
            line: first.line,
            message: `List with a bold label in each item (${items.length})`,
            excerpt: around(first.text, 0, 60),
          },
        ]
      : [];
  },
};

const MARKER_WORDS = [
  ...["seamless", "seamlessly", "unlock", "elevate", "robust", "pivotal"],
  ...["delve", "showcase", "effortless", "effortlessly", "supercharge"],
  ...["game-changer", "cutting-edge"],
];

/** The first signs of the catalog. In pages and Markdown the detector looks for them in the raw lines. */
export const firstSigns = {
  "WH-T01": {
    level: /** @type {const} */ ("P1"),
    message: "Contrast in place of a statement (“not just X”)",
    pattern: /\b(not just|isn['’]t just|not only)\b|не просто(?![а-яё])/i,
  },
  "WH-T04": {
    level: /** @type {const} */ ("P1"),
    message: "AI marker word",
    pattern: new RegExp(`\\b(${MARKER_WORDS.join("|")})\\b`, "i"),
  },
  "WH-T05": {
    level: /** @type {const} */ ("P2"),
    message: "Staccato one-word sentences",
    pattern:
      /(^|[>\s"'])[A-ZА-Я][a-zа-я]+\.\s+[A-ZА-Я][a-zа-я]+\.\s+[A-ZА-Я][a-zа-я]+\./,
  },
  "WH-T09": {
    level: /** @type {const} */ ("P0"),
    message: "Placeholder content",
    pattern: /\bAcme\b|\b(Jane|John) Doe\b|lorem ipsum/i,
  },
};

/** @type {readonly TextRule[]} */
export const textRules = [
  ...Object.entries(firstSigns).map(([id, s]) =>
    rule(id, s.level, s.message, [s.pattern]),
  ),
  rule("WH-T10", "P0", "Left over from a chat with a model", [
    /utm_source=(?:chatgpt\.com|openai|copilot\.com)|oaicite|contentReference\[|\bturn\d+(?:search|view|news)\d+/,
    // An empty field of a template, not a link: `[Product name](…)` is fine.
    /\[(?:your \p{L}+(?: \p{L}+)?|insert [^\]\n]{2,30}|(?:company|product|customer|first|last) name|имя|ваш[аеи]? \p{L}+|название (?:компании|продукта)|вставьте [^\]\n]{2,30}|tu \p{L}+|nombre(?: de (?:la empresa|cliente))?|inserta [^\]\n]{2,30})\](?![([:])/iu,
    phrase(
      "as an ai (?:language )?model",
      "(?:certainly|sure|absolutely)! here(?:['’]s| is| are)",
      "i hope this (?:helps|email finds you)",
      "let me know if you(?:['’]d| would) like me to",
      "как (?:языковая модель|искусственный интеллект)",
      "надеюсь,? это помо(?:жет|гло)",
      "вот (?:готовый |обновл[её]нный |исправленный )?(?:вариант|текст) (?:текста|письма|поста)",
      "espero que (?:esto (?:te |le )?(?:ayude|sirva)|este (?:correo|mensaje) (?:te|le|les) encuentre)",
      "como modelo de lenguaje",
    ),
  ]),
  rule(
    "WH-T11",
    "P2",
    "Says that something matters instead of saying what it does",
    [
      phrase(
        "this matters(?=[.:]|$)",
        "(?:this|that|it|which) matters because",
        "here['’]s why (?:that|this|it) matters",
        "it(?:['’]s| is) (?:important|worth|crucial) (?:to (?:note|remember|mention|understand)|noting|mentioning)",
        "plays? an? (?:key|crucial|vital|pivotal|important|significant) role",
        "(?:важно|стоит|следует|необходимо|нельзя не) (?:также )?(?:отметить|подчеркнуть|учитывать|учесть|помнить|понимать)",
        "(?:игра|сыгра)[а-яё]+ (?:[а-яё]+ )?(?:ключев|важн|значительн|решающ)[а-яё]+ роль",
        "явля[а-яё]+ неотъемлем[а-яё]+ частью",
        "(?:es (?:importante|fundamental|crucial)|cabe|vale la pena) (?:destacar|señalar|mencionar|recordar|tener en cuenta)",
        "(?:juega|juegan|desempeña|desempeñan) un (?:papel|rol) (?:clave|crucial|fundamental|importante|esencial)",
      ),
    ],
  ),
  rule("WH-T12", "P2", "Opening or ending without information", [
    phrase(
      "in (?:today['’]s|an? (?:ever|rapidly|fast)[- ]\\p{L}+) (?:[\\p{L}-]+ ){0,3}(?:world|landscape|era|environment|marketplace)",
      "in the (?:digital age|age of ai|world of today)",
      "let['’]s (?:dive (?:in|into|deeper)|explore|unpack|break (?:it|this) down)",
      "в (?:современном|сегодняшнем|быстро меняющемся) (?:[а-яё]+ ){0,2}мире",
      "в эпоху (?:цифров|ии|искусственн|информаци)[а-яё]*",
      "сегодня,? как никогда",
      "(?:в этой статье|в этом материале) (?:мы|я) (?:рассмотрим|разбер[её]м|расскаж|поговорим)[а-яё]*",
      "давайте (?:разбер[её]мся|погрузимся|рассмотрим)",
      "en (?:el|un) mundo (?:actual|digital|cada vez)[^.]{0,30}",
      "en la era (?:digital|de la)",
    ),
    new RegExp(
      `${SENTENCE}(?:in conclusion|in summary|to sum up|ultimately|at the end of the day|в заключение|подводя итоги?|резюмируя|en (?:resumen|conclusi[óo]n|definitiva)|para concluir),`,
      "iu",
    ),
  ]),
  rule("WH-T13", "P2", "Teaser or staged honesty in place of a statement", [
    new RegExp(
      `${SENTENCE}(?:(?:and )?(?:the|your) (?:result|best part|catch|outcome|bottom line|kicker)|sound familiar|(?:и )?результат|итог|секрет|звучит знакомо|знакомо|¿?(?:el resultado|lo mejor|te suena))\\?`,
      "iu",
    ),
    new RegExp(
      `${SENTENCE}(?:here['’]s the (?:thing|catch|kicker|truth)|the (?:honest|short) (?:answer|truth)|let['’]s be (?:honest|real|clear)|honestly,|(?:и )?вот (?:почему|в ч[её]м (?:дело|штука|секрет))[.:]|скажу честно|будем честны|никакой магии)`,
      "iu",
    ),
  ]),
  rule("WH-T14", "P2", "Tail that repeats the benefit", [
    /,\s+(?:thereby |thus )?(?:ensuring|highlighting|underscoring|emphasizing|empowering|fostering|enabling|allowing you|making it (?:easier|easy|simple|the perfect)|giving you the)\s[^.!?\n]*[.!?]?$/iu,
    /,\s+(?:тем самым\s+)?(?:подч[её]ркивая|обеспечивая|демонстрируя|отражая|позволяя|способствуя|гарантируя|укрепляя|усиливая|создавая\s+(?:уникальн|атмосфер|комфорт)[а-яё]*)(?![а-яё])/iu,
    /,\s+(?:garantizando|asegurando|mejorando|permitiendo|facilitando|fomentando|optimizando|potenciando)(?![\p{L}])/iu,
  ]),
  rule("WH-T15", "P2", "Stock promise that fits any product", [
    phrase(
      "without (?:sacrificing|compromising(?: on)?) (?:quality|performance|speed|security|privacy|flexibility|control|style|comfort|simplicity)",
      "(?:take|takes|taking) (?:your|the) [^.,\\n]{2,40} to the next level",
      "(?:unleash|harness) the (?:full )?(?:power|potential)",
      "whether you(?:['’]re| are) an? [^.\\n]{2,60} or an?",
      "(?:the future of|a new era of) \\p{L}+",
      "say goodbye to",
      "на (?:совершенно |качественно )?новый уровень",
      "раскро[а-яё]+ (?:весь |свой )?потенциал",
      "откр[а-яё]+ новые (?:горизонты|возможности)",
      "(?:инновационн|революционн|бесшовн|непревзойд[её]нн)[а-яё]+",
      "комплексн[а-яё]+ (?:решени|подход)[а-яё]*",
      "погрузитесь в",
      "забудьте о",
      "индивидуальн[а-яё]+ подход[а-яё]* к кажд[а-яё]+",
      "(?:lleva|lleve) (?:tu|su) [^.,\\n]{2,40} al siguiente nivel",
      "(?:descubre|libera|desbloquea) (?:el|todo el|tu) (?:poder|potencial)",
      "sum[ée]rgete en",
      "soluci(?:ón|ones) integral(?:es)?",
    ),
  ]),
  rule(
    "WH-T16",
    "P2",
    "Officialese: there is a shorter everyday word",
    [
      phrase(
        // Only with a "z": "utilise" is an ordinary French word.
        "utiliz(?:e|es|ed|ing)",
        "prior to",
        "due to the fact that",
        "in the event that",
        "осуществля[а-яё]+|осуществить",
        "представля(?:ет|ют) собой",
        "в целях",
        "в связи с тем,? что",
        "con el fin de",
        "llevar a cabo",
      ),
    ],
    { skip: LEGAL },
  ),
  labelledList,
  rule(
    "WH-T18",
    "P2",
    "Error message that does not say what happened and what to do",
    [
      phrase(
        "o{2,}ps",
        "uh[- ]oh",
        "something went wrong",
        "an (?:unknown |unexpected )?error (?:has )?occurred",
        "invalid (?:input|data|value|request|format)",
        "упс",
        "что-то пошло не так",
        "произошла (?:неизвестная |непредвиденная )?ошибка",
        "некорректн[а-яё]+ (?:данн|ввод|значени|формат|запрос)[а-яё]*",
        "algo (?:salió|ha salido|fue) mal",
        "ha ocurrido un error(?: inesperado)?",
        "datos (?:no válidos|inválidos|incorrectos)",
      ),
      /^(?:are you sure|вы уверены|¿?est[áa]s? seguro)\??$/iu,
    ],
  ),
  rule("WH-T19", "P2", "Trace of a word-for-word translation from English", [
    /[а-яё]\((?:а|ы|и|ов|ев|ей|ы\/ов|ка|ок)\)/iu,
    /^(?:#+\s*)?[А-ЯЁ][а-яё]+(?:\s+(?:и|в|на|с|для|по|от|к|о|из))?(?:\s+[А-ЯЁ][а-яё]{3,}(?:\s+(?:и|в|на|с|для|по|от|к|о|из))?){2,}$/u,
    phrase(
      "(?:позволяет|позволяют|помогает|помогают) вам",
      "введите ваш[а-яё]*",
      "(?:была?|было|были) успешно \\p{L}+",
      "успешно (?:сохран|загруж|удал|созда|обновл|отправл|добавл)[а-яё]+",
      "в конце дня,",
      "берите контроль",
      "(?:guardado|creado|eliminado|actualizado|enviado) (?:con éxito|exitosamente|correctamente)",
      "(?:introduce|ingresa|introduzca|ingrese) (?:tu|su) (?:contraseña|correo|nombre|email)",
      "al final del día,",
    ),
    /(?:^|(?:\d|[}%@d])\s+)\p{L}{3,}\((?:s|es)\)(?=$|[\s.,!])/u,
  ]),
  rule("WH-T20", "P2", "Proof without a name or a link", [
    phrase(
      "(?:industry )?experts (?:agree|say|believe|recommend)",
      "(?:trusted|loved|used) by (?:thousands|millions|hundreds|leading|top|teams)",
      "(?:award-winning|industry-leading|world-class)",
      "(?:эксперты|специалисты|уч[её]ные|аналитики) (?:считают|отмечают|утверждают|доказывают|рекомендуют)",
      "нам доверяют (?:тысячи|сотни|миллионы|ведущие)",
      "los expertos (?:coinciden|dicen|recomiendan)",
    ),
    // "Small studies suggest…" is an honest limit; a bare "Studies show" at the start is not.
    new RegExp(
      `${SENTENCE}(?:(?:studies|research) (?:shows?|proves?)|исследования (?:показывают|доказывают)|los estudios (?:demuestran|muestran))(?![\\p{L}])`,
      "iu",
    ),
  ]),
  rule("WH-T21", "P2", "Contrast that may be there only for effect", [
    // Only a short slogan: in a longer sentence “, not X” is nearly always a fact.
    /^(?:[#>*-]+\s+)?(?:[^\s,]+\s+){1,6}[^\s,]+, not (?:[^\s,]+\s*){1,4}$/iu,
    phrase(
      "less (?:like )?[^.,\\n]{2,30}, more (?:like )?\\p{L}+",
      "more than (?:just )?an? \\p{L}+[.:,]",
      "(?:isn['’]t|not) about [^.,\\n]{2,40}[.,;—] ?it['’]s about",
      "rather than (?:simply|merely|just)",
      "это не (?:про|о) [^.,\\n]{2,40}[.,;—] ?(?:а|это)",
      "не только [^.\\n]{2,60}, но и",
      "no (?:es |se trata )?(?:solo|sólo|simplemente) [^.\\n]{2,60}[,;] ?(?:es|sino)",
      "más que un[ao]? [^.,\\n]{2,30}, un[ao]?",
    ),
  ]),
];

/**
 * All signs in one file. A file that is not for readers gives nothing.
 * @param {string} path
 * @param {string} text
 */
export function checkText(path, text) {
  const found = segments(path, text);
  if (!found) return [];
  return textRules
    .flatMap((r) =>
      r
        .find(found, path)
        .map((hit) => ({ rule: r.id, level: r.level, ...hit })),
    )
    .sort((a, b) => a.line - b.line);
}
