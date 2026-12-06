import { assertUnreachable } from "./assertUnreachable";
import { createValue } from "./createValue";
import type { MutableValue } from "./MutableValue";
import type { ObservableValue } from "./ObservableValue";
import type { Page } from "./Page";
import { parseTypeset } from "./parseTypeset";
import type { Typeset } from "./Typeset";
import type { TypesetTimings } from "./TypesetTimings";
import { Typst } from "./Typst.nitro";
import type { PdfFile } from "./TypstDocument.nitro";
import type { TypstFailure } from "./TypstFailure";

export type TypstEditorOptions = {
  /** The text to start with. */
  text: string;
  /** How wide to draw the page, in points. 0, until the view's width is known, typesets nothing. */
  width?: number;
  /** Which page to draw, from 0. */
  pageIndex?: number;
};

/**
 * A Typst document wired for an editor. Its inputs are values to set, like Reanimated's shared values, and setting
 * one typesets the document on Typst's thread without re-rendering anything. What comes back are values to read with
 * `useTypstValue`, each on its own, so the page view re-renders for a new page and the error banner for a new error.
 */
export type TypstEditor = {
  /** The text, as typed. */
  text: MutableValue<string>;
  /**
   * How wide to draw the page, in points: the width of the view showing it. 0 typesets nothing, and a width that isn't
   * finite is a failure.
   */
  width: MutableValue<number>;
  /**
   * Which page to draw, from 0. Past the last page, the last is drawn, and one that isn't a whole number from 0 is a
   * failure.
   */
  pageIndex: MutableValue<number>;
  /** The last page drawn, from the last text that typeset: still there while the text has errors. */
  page: ObservableValue<Page | undefined>;
  /** What's wrong with the text, the page or the width as they stand, or undefined when the text typesets. */
  failure: ObservableValue<TypstFailure | undefined>;
  /** How long the first typeset and the latest took. Undefined before the first. */
  timings: ObservableValue<TypesetTimings | undefined>;
  /**
   * Writes the last layout that worked as a PDF named `fileName`, after the typesets already asked for.
   *
   * @throws If nothing has typeset yet, or `fileName` isn't a plain file name ending in `.pdf`.
   */
  exportPdf: (fileName: string) => Promise<PdfFile>;
};

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Typst couldn't typeset the text.";

/** An editor for a new document, typesetting `text` as soon as there's a width to draw it at. */
export const createTypstEditor = ({
  text: initialText,
  width: initialWidth = 0,
  pageIndex: initialPageIndex = 0,
}: TypstEditorOptions): TypstEditor => {
  const document = Typst.createDocument();
  const text = createValue(initialText);
  const width = createValue(initialWidth);
  const pageIndex = createValue(initialPageIndex);
  const page = createValue<Page | undefined>(undefined);
  const failure = createValue<TypstFailure | undefined>(undefined);
  const timings = createValue<TypesetTimings | undefined>(undefined);
  // Why Typst refused the latest page or width, if it did. It refuses before typesetting, so a typeset asked for
  // earlier may still come back, and it mustn't clear what's wrong.
  let refusal: TypstFailure | undefined = undefined;

  const apply = (typeset: Typeset) => {
    if (typeset.outcome === "SUPERSEDED") {
      return;
    }
    const last = timings.get();
    timings.set({
      first: last === undefined ? typeset.timing : last.first,
      latest: typeset.timing,
      count: last === undefined ? 1 : last.count + 1,
    });
    if (typeset.outcome === "TYPESET") {
      page.set(typeset.page);
      failure.set(refusal);
      return;
    }
    if (typeset.outcome === "FAILED") {
      failure.set(refusal ?? typeset.failure);
      return;
    }
    return assertUnreachable(typeset);
  };

  const typeset = () => {
    if (width.get() <= 0) {
      return;
    }
    try {
      // The document's thread typesets in the order asked and resolves in that order, so the last result is the
      // latest. Every result takes the same two steps, so they still arrive in that order, and a report that doesn't
      // parse, a bug in the module, shows as a failure rather than leaving the page as it was without a word.
      document
        .typeset(text.get(), pageIndex.get(), width.get())
        .then(parseTypeset)
        .then(apply, (error: unknown) => {
          failure.set({ message: messageOf(error) });
        });
      refusal = undefined;
    } catch (error) {
      refusal = { message: messageOf(error) };
      failure.set(refusal);
    }
  };

  text.subscribe(typeset);
  width.subscribe(typeset);
  pageIndex.subscribe(typeset);
  typeset();

  return {
    text,
    width,
    pageIndex,
    page,
    failure,
    timings,
    exportPdf: (fileName) => document.exportPdf(fileName),
  };
};
