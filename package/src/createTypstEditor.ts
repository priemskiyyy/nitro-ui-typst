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
  /** How wide to draw the page, in points: the width of the view showing it. 0 typesets nothing. */
  width: MutableValue<number>;
  /** Which page to draw, from 0. Past the last page, the last is drawn. */
  pageIndex: MutableValue<number>;
  /** The last page drawn, from the last text that typeset: still there while the text has errors. */
  page: ObservableValue<Page | undefined>;
  /** What's wrong with the text as it stands, or undefined when it typesets. */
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
  // Results come back in the order they were asked for, but a later one applied is never undone by an earlier one,
  // whatever order the native side resolves them in.
  let requested = 0;
  let applied = 0;

  const apply = (request: number, typeset: Typeset) => {
    if (typeset.outcome === "SUPERSEDED") {
      return;
    }
    if (request < applied) {
      return;
    }
    applied = request;
    const last = timings.get();
    timings.set({
      first: last === undefined ? typeset.timing : last.first,
      latest: typeset.timing,
      count: last === undefined ? 1 : last.count + 1,
    });
    if (typeset.outcome === "TYPESET") {
      page.set(typeset.page);
      failure.set(undefined);
      return;
    }
    if (typeset.outcome === "FAILED") {
      failure.set(typeset.failure);
      return;
    }
    return assertUnreachable(typeset);
  };

  const typeset = () => {
    if (width.get() <= 0) {
      return;
    }
    requested += 1;
    const request = requested;
    document.typeset(text.get(), pageIndex.get(), width.get()).then(
      (native) => {
        apply(request, parseTypeset(native));
      },
      (error: unknown) => {
        failure.set({ message: messageOf(error) });
      }
    );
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
