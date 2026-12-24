import { describe, expect, it } from "vitest";
import { checkFiles, checkText, compareFacts } from "../src/index.js";
import { segments } from "../src/text/segments.mjs";
import { textRules } from "../src/text/rules.mjs";

const rulesIn = (text: string, path = "text.md") => [
  ...new Set(checkText({ path, text }).findings.map((f) => f.rule)),
];

describe("text signs", () => {
  const signs: [string, string[]][] = [
    [
      "WH-T01",
      ["Not just a tool, a team", "Это не просто сервис, а экосистема"],
    ],
    [
      "WH-T10",
      [
        "Certainly! Here is your headline",
        "Dear [Customer Name], hello",
        "Надеюсь, это поможет!",
        "Компания [Название компании] рада помочь",
      ],
    ],
    [
      "WH-T11",
      [
        "This matters.",
        "Speed plays a key role here",
        "Важно отметить, что копия хранится 30 дней",
        "Склад играет ключевую роль в работе",
        "Cabe destacar que es rápido",
      ],
    ],
    [
      "WH-T12",
      [
        "In today's fast-paced digital world, teams need speed",
        "It works. In conclusion, use it",
        "В современном мире всё быстро",
        "En el mundo actual todo cambia",
      ],
    ],
    [
      "WH-T13",
      [
        "The result? More leads",
        "Here's the thing: it works",
        "Результат? Рост вдвое",
        "Скажу честно: это удобно",
      ],
    ],
    [
      "WH-T14",
      [
        "It saves time, ensuring your team stays aligned.",
        "Работает быстро, обеспечивая комфорт.",
        "Funciona rápido, garantizando resultados.",
      ],
    ],
    [
      "WH-T15",
      [
        "Grow without sacrificing quality",
        "Whether you're a founder or a designer, start here",
        "Выведите продажи на новый уровень",
        "Lleva tu negocio al siguiente nivel",
      ],
    ],
    [
      "WH-T16",
      ["Prior to payment, sign in", "Осуществляется доставка заказов"],
    ],
    [
      "WH-T18",
      ["Oops! Try again", "Something went wrong", "Упс", "Вы уверены?"],
    ],
    [
      "WH-T19",
      [
        "Создать Новый Проект",
        "5 файл(ов) загружено",
        "Введите ваш пароль",
        "3 file(s) uploaded",
        "Guardado con éxito",
      ],
    ],
    [
      "WH-T20",
      [
        "Experts agree: it is fast",
        "Studies show that it helps",
        "Эксперты отмечают рост",
      ],
    ],
    [
      "WH-T21",
      [
        "We build tools, not toys.",
        "Это не про деньги, это про свободу",
        "No es solo una app, es una comunidad",
      ],
    ],
  ];
  for (const [rule, texts] of signs)
    for (const text of texts)
      it(`${rule}: ${text}`, () => expect(rulesIn(text)).toContain(rule));

  it("covers every sign of the list", () => {
    const tested = new Set([...signs.map(([id]) => id), "WH-T17"]);
    const missing = textRules.map((r) => r.id).filter((id) => !tested.has(id));
    expect(missing).toEqual(["WH-T04", "WH-T05", "WH-T09"]);
  });

  it("says nothing about good texts", () => {
    const good = [
      "Склад — это место, где лежит инструмент.",
      "Персональные данные хранятся в Европе. Ёлка и ещё одна.",
      "Файлов: 5. Новый проект создан.",
      "Работаем январь—июнь, с Москвой и Казанью.",
      "Read the [product strategy](strategy.md) and [your plan](plan.md).",
      "Small studies suggest a modest effect.",
      "Le fromage utilise des moisissures.",
      "This matters less since June. Read ops are free.",
      "The card was declined. Try another card.",
      "¿Quieres probarlo? Introduce la contraseña.",
    ];
    expect(good.flatMap((text) => rulesIn(text))).toEqual([]);
  });

  it("skips quoted phrases and code in Markdown", () => {
    const text =
      "Do not write “This matters.”\n\n```\nOops! Something went wrong\n```\n`Oops`";
    expect(rulesIn(text)).toEqual([]);
  });

  it("finds a list with bold labels in an article, not in documentation", () => {
    const text = "- **Speed:** fast\n- **Safety:** safe\n- **Price:** low";
    expect(rulesIn(text, "blog/post.md")).toEqual(["WH-T17"]);
    expect(rulesIn(text, "docs/guide.md")).toEqual([]);
  });

  it("leaves legal texts their language", () => {
    const text = "Обработка осуществляется в целях исполнения договора";
    expect(rulesIn(text, "content/privacy.md")).toEqual([]);
  });
});

describe("texts in the files of a project", () => {
  const bad = "Oops! Something went wrong";
  const files: [string, string, number][] = [
    ["messages/en.json", `{\n  "error": "${bad}"\n}`, 2],
    ["App/Localizable.strings", `/* x */\n"error" = "${bad}";`, 2],
    ["App/Localizable.xcstrings", `{"strings":{\n"${bad}":{}}}`, 2],
    [
      "res/values-ru/strings.xml",
      `<resources>\n<string name="e">${bad}</string>`,
      2,
    ],
    [
      "Strings/en-US/Resources.resw",
      `<data name="e">\n<value>${bad}</value></data>`,
      2,
    ],
    ["src/content.ts", `export const t = {\n  error: "${bad}",\n};`, 2],
    ["src/error.tsx", `<div>\n  <p>\n    ${bad}\n  </p>\n</div>`, 3],
    ["index.html", `<p>\n<b>Oops!</b> Something went wrong</p>`, 2],
  ];
  for (const [path, text, line] of files)
    it(path, () => {
      const { findings, failed } = checkFiles([{ path, text }]);
      expect(findings.map((f) => [f.rule, f.line])).toEqual([["WH-T18", line]]);
      expect(failed).toBe(false);
    });

  it("does not read what is not for readers", () => {
    for (const path of [
      "package.json",
      "data/list.json",
      "src/api.ts",
      "messages/en.test.ts",
      "prompts/writer.md",
      "AGENTS.md",
      "fonts/OFL-Inter.txt",
    ])
      expect(segments(path, `{"a": "${bad}"}`), path).toBeNull();
  });

  it("reads a file that the person named, whatever it is", () => {
    expect(rulesIn(bad, "AGENTS.md")).toEqual(["WH-T18"]);
  });

  it("respects the exceptions of the taste file", () => {
    const taste = {
      allow: [{ rule: "WH-T18", reason: "our voice" }],
      failOn: ["P0" as const],
      ignore: [],
    };
    expect(checkText({ path: "a.md", text: bad }, taste).findings).toEqual([]);
  });
});

describe("facts before and after an edit", () => {
  const facts = (list: { fact: string }[]) => list.map((x) => x.fact);

  it("shows lost limits, numbers and links, and invented ones", () => {
    const { lost, added } = compareFacts(
      "Доставка может занять до 3 дней, стоимость от 5 000 ₽. Курьер СДЭК: https://a.example/d",
      "Доставка занимает 3 дня, стоимость 5000 ₽. Курьер СДЭК. Работаем с 2010 года.",
    );
    expect(facts(lost)).toEqual(["https://a.example/d", "может", "до", "от"]);
    expect(facts(added)).toEqual(["2010"]);
  });

  it("does not mind other forms of the same fact", () => {
    const { lost, added } = compareFacts(
      "We sync with Google Drive: 1,200 files, 3,5 GB",
      "Google Drive gets 1200 files (3.5 GB)",
    );
    expect([lost, added]).toEqual([[], []]);
  });
});

describe("notes", () => {
  const notes = (text: string) =>
    checkText({ path: "a.md", text }).notes.map((n) => n.message);

  it("shows a long sentence and even rhythm", () => {
    expect(notes(`${"word ".repeat(30)}end.`)[0]).toMatch(
      /Sentence of 31 words/,
    );
    expect(notes("The cat sat on the mat. ".repeat(25))[0]).toMatch(
      /same length/,
    );
  });

  it("does not count dashes in Russian", () => {
    const dashes = "Склад — место. Полка — часть. Ящик — коробка. Ключ — вещь.";
    expect(notes(dashes)).toEqual([]);
    expect(notes("A — b. C — d. E — f. G — h.")[0]).toMatch(/em dashes/);
  });
});
