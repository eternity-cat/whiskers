# Diagrams and charts

## Is a picture needed

- One number is a sentence. Two or three numbers are text or a small table. Exact values that people look up are a table.
- A diagram is for something that text explains badly: parts that work at the same time, a path with branches, what is inside what. Three steps in a row are a numbered list.

## A diagram

- **One question for one diagram.** Write the question first. The title says the answer: "A payment is saved before it is sent", not "Payment architecture".
- **At most nine blocks.** More: split it into an overview and a detail.
- **Take away one block or line at a time.** If the meaning stays, it was not needed.
- One or two things have the accent color: the ones that the title speaks about. The rest is quiet.
- The shape has a meaning and keeps it: a step, a storage, a person. Lines go from the edge of a block to the edge of a block, do not cross words, and cross each other as little as possible. A line has a name when its meaning is not clear.
- Read in one direction: from left to right or from top to bottom. On a phone it goes from top to bottom or scrolls in its own box; its text is never smaller than 12 px.

## A chart

| The question                 | The form                                                  |
| ---------------------------- | --------------------------------------------------------- |
| How does it change over time | a line; columns for a few separate periods                |
| Which is larger              | horizontal bars, sorted by size                           |
| What part of the whole       | one bar in parts; a circle only for two or three parts    |
| How are values spread        | a histogram                                               |
| Do two things go together    | points                                                    |
| How far is it from the plan  | a bar with a mark of the plan                             |
| How do many series compare   | small charts with the same scale, or one series in accent |

- **Bars start from zero.** A line may start higher if the axis says so. Never two vertical axes with different scales.
- **Names stand at the lines,** not in a separate legend. The unit and the period are written.
- One series has the accent, the others are gray. Color is never the only difference: add a name, a shape or a dash. Red and green alone look the same to some people.
- Grid lines are thin and few. No 3D, no shadows, no gradient under a line without a reason.
- Missing data is a gap, not a zero and not a straight line. An estimate looks different from a fact.
- What shows on hover also shows on a tap and on keyboard focus.
- The numbers are real, with a source. In a mockup write that they are an example.

## For everyone

Next to the picture there is the same meaning in text: a sentence with the conclusion, and for a chart a table that can be opened. An SVG has `role="img"` and a name.
