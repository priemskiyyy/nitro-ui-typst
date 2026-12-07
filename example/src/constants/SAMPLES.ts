import type { Sample } from "types/Sample";
import type { SampleName } from "types/SampleName";

// Each is a page as tall as what's on it, so it fits a phone, and each shows off something else Typst does. They're
// raw strings, so Typst's backslashes, its line breaks, stay as typed. Their colours are flat: a gradient takes Typst
// ten times as long to draw, and a page is drawn after every keystroke.

const PAPER = String.raw`#set page(width: 12cm, height: auto, margin: 1cm)
#set par(justify: true)
#set heading(numbering: "1.")
#show heading: set text(fill: eastern)

#block(fill: eastern, inset: 12pt, radius: 6pt, width: 100%)[
  #set text(fill: white)
  #text(20pt)[*Typst on a phone*] \
  Headings, maths, tables, live.
]

This page is typeset on the phone as you type, by Typst, the typesetter written in Rust. No server, no internet.

= Maths

A circle of radius $r$ has the area $A = pi r^2$, and the roots of $a x^2 + b x + c = 0$ are

$ x = (-b plus.minus sqrt(b^2 - 4 a c)) / (2 a). $

= A table

#show table.cell.where(y: 0): set text(fill: white, weight: "bold")
#table(
  columns: (1fr, auto, auto),
  align: (left, right, right),
  stroke: none,
  fill: (_, y) => if y == 0 { eastern } else if calc.even(y) { eastern.lighten(90%) },
  table.header[Planet][Moons][Radius],
  [Mercury], [0], [2,440 km],
  [Earth], [1], [6,371 km],
  [Mars], [2], [3,390 km],
)
`;

const MATHS = String.raw`#set page(width: 12cm, height: auto, margin: 1cm)
#show heading: set text(fill: eastern)

= Maths, live

Euler's identity:
$ e^(i pi) + 1 = 0 $

The Gaussian integral:
$ integral_(-oo)^oo e^(-x^2) dif x = sqrt(pi) $

The Basel problem:
$ sum_(n = 1)^oo 1 / n^2 = pi^2 / 6 $

Maxwell's equations:
$ nabla dot bold(E) &= rho / epsilon_0 \
  nabla dot bold(B) &= 0 \
  nabla times bold(E) &= -(partial bold(B)) / (partial t) \
  nabla times bold(B) &= mu_0 (bold(J) + epsilon_0 (partial bold(E)) / (partial t)) $

The Fibonacci numbers:
$ F_n = cases(
  n & "if" n < 2,
  F_(n - 1) + F_(n - 2) & "otherwise",
) $

A matrix and its inverse:
$ mat(1, 2; 3, 4)^(-1) = -1 / 2 mat(4, -2; -3, 1) $
`;

const CHART = String.raw`#set page(width: 12cm, height: auto, margin: 1cm)
#show heading: set text(fill: eastern)

= Coffees while building this

#let week = (Mon: 2, Tue: 3, Wed: 1, Thu: 4, Fri: 6, Sat: 3, Sun: 5)

#let most = calc.max(..week.values())
#grid(
  columns: (1fr,) * week.len(),
  column-gutter: 6pt,
  row-gutter: 4pt,
  align: center + bottom,
  ..week.values().map(cups => stack(
    spacing: 4pt,
    text(size: 9pt)[#cups],
    rect(
      width: 100%,
      height: cups / most * 3.5cm,
      radius: (top: 3pt),
      fill: if cups == most { eastern.darken(40%) } else { eastern },
    ),
  )),
  ..week.keys().map(day => text(size: 9pt, fill: gray)[#day]),
)

That's #week.values().sum() coffees. Change a number above and the chart follows.
`;

const INVOICE = String.raw`#set page(width: 12cm, height: auto, margin: 1cm)

#let items = (
  ([Typst, running on a phone], 1, 120),
  ([Coffee], 24, 4),
  ([Saying it's the last experiment], 3, 0),
)
#let total = items.map(((_, count, price)) => count * price).sum()

#text(size: 22pt, weight: "bold", fill: eastern)[Invoice] #h(1fr) No. 3

#table(
  columns: (1fr, auto, auto, auto),
  align: (left, right, right, right),
  stroke: none,
  table.header[*Item*][*Qty*][*Price*][*Total*],
  table.hline(stroke: 0.5pt + gray),
  ..items.map(((name, count, price)) => (name, [#count], [€#price], [€#(count * price)])).flatten(),
  table.hline(stroke: 0.5pt + gray),
  [], [], [*Total*], [*€#total*],
)

Change a quantity above and the total follows. It's typed on a phone, so please don't actually send it.
`;

/** The documents the demo starts from. */
export const SAMPLES = {
  PAPER: { label: "Paper", text: PAPER },
  MATHS: { label: "Maths", text: MATHS },
  CHART: { label: "Chart", text: CHART },
  INVOICE: { label: "Invoice", text: INVOICE },
} satisfies Record<SampleName, Sample>;

/** The order their chips come in. */
export const SAMPLE_NAMES: SampleName[] = [
  "PAPER",
  "MATHS",
  "CHART",
  "INVOICE",
];
