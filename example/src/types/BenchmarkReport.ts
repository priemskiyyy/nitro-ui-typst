import type { Summary } from "types/Summary";

/** What the benchmark measured, all in milliseconds. */
export type BenchmarkReport = {
  /** The first compile of a new document, with Typst's library and fonts already loaded. */
  firstCompile: number;
  /** How many keystrokes were typed, each typeset and drawn before the next. */
  keystrokes: number;
  /** Typst's compile after a keystroke, on its thread. */
  compile: Summary;
  /** Drawing the page after it, on the same thread. */
  render: Summary;
  /** From asking for a typeset to having the page, as JavaScript sees it: both, and the trips between threads. */
  roundTrip: Summary;
  /** Typst writing the PDF, on its thread. */
  pdf: Summary;
  /** How big the PDF is, in bytes. */
  pdfBytes: number;
};
