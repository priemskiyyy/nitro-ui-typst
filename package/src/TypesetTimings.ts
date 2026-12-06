import type { TypesetTiming } from "./TypesetTiming";

/** How long an editor's typesets took. */
export type TypesetTimings = {
  /** The first, which loads Typst's library and fonts and starts its cache empty. */
  first: TypesetTiming;
  /** The latest, after the last change to the text, the page or the width. */
  latest: TypesetTiming;
  /** How many typesets there have been, not counting the superseded ones. */
  count: number;
};
