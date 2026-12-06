/** Milliseconds as a person reads them: a decimal under ten, whole above. */
export const formatMilliseconds = (milliseconds: number): string =>
  `${milliseconds < 10 ? milliseconds.toFixed(1) : Math.round(milliseconds).toString()} ms`;
