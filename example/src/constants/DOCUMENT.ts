/** What the editor starts with: a page as tall as what's on it, so it fits a phone, with headings, maths and a table. */
export const DOCUMENT = `#set page(width: 12cm, height: auto, margin: 1cm)
#set par(justify: true)
#set heading(numbering: "1.")

= Typst on a phone

This page is typeset on the phone as you type, by Typst, the typesetter written in Rust. No server, no internet.

== Maths

A circle of radius $r$ has the area $A = pi r^2$, and the roots of $a x^2 + b x + c = 0$ are

$ x = (-b plus.minus sqrt(b^2 - 4 a c)) / (2 a). $

== A table

#table(
  columns: (1fr, auto, auto),
  align: (left, right, right),
  table.header[*Planet*][*Moons*][*Radius*],
  [Mercury], [0], [2,440 km],
  [Earth], [1], [6,371 km],
  [Mars], [2], [3,390 km],
)
`;
