# Sign catalog

One file per sign: `WH-<V|T><number>-<slug>.md`. V is a visual sign, T is a text sign.

| Field      | Meaning                                                                                            |
| ---------- | -------------------------------------------------------------------------------------------------- |
| `id`       | Permanent id. `taste.json` and findings refer to it                                                |
| `kind`     | `visual` or `text`                                                                                 |
| `level`    | `P0` always blocks, `P1` blocks by default, `P2` is a warning                                      |
| `detect`   | `static` checks the source, `render` checks computed styles, `manual` is only the `critique` skill |
| `figma`    | `yes` if `whiskers figma` checks the sign in a design, `no` if not                                 |
| `source`   | Where the sign comes from                                                                          |
| `reviewed` | When the sign was last reviewed                                                                    |

`pnpm catalog:check` checks three things. Every sign with `detect: static` has a detector rule with the same level. The signs with `figma: yes` are exactly the ones `whiskers figma` checks, with the same level. The detector has no rules outside the catalog.

Text signs are in `packages/detector/src/text/rules.mjs`. Before you add one, run it on real texts of people: a sign that finds honest sentences is worse than no sign. A new sign starts as `P2`.

Signs change with every new model version. When a new model comes out, review the catalog: run the model on a few typical tasks, write down its new habits, update `reviewed`.
