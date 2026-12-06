/** What's wrong with a document's text. */
export type TypstFailure = {
  /** Typst's message for the first error, such as "unclosed delimiter". */
  message: string;
  /** The line of the text the error is on, from 0, when it's on one. */
  line?: number;
};
