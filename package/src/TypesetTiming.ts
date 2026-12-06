/** How long a typeset took, measured around the calls into Typst on its own thread. */
export type TypesetTiming = {
  compileMilliseconds: number;
  /** Undefined when the text had errors, as no page is drawn then. */
  renderMilliseconds: number | undefined;
};
