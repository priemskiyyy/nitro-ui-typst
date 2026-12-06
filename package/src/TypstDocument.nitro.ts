import { Android, type HybridObject, iOS } from "nitro-core";
import type { Image } from "nitro-ui-renderer/hybrids";

/**
 * How a typeset went: the text typeset and its page was drawn, it has errors, or newer text came before Typst got to
 * it.
 */
export type TypesetOutcome = "TYPESET" | "FAILED" | "SUPERSEDED";

/**
 * What a typeset gave, as the native side reports it. Which fields mean something depends on the outcome, so
 * `createTypstEditor` parses it into a `Typeset`, where they're always there when they mean something.
 */
export type NativeTypeset = {
  outcome: TypesetOutcome;
  /** TYPESET: the page, drawn at the width asked for, at the screen's scale. */
  image?: Image;
  /** TYPESET: which page was drawn, from 0: the one asked for, or the last if the document has fewer. */
  pageIndex: number;
  /** TYPESET: how many pages the document has. */
  pageCount: number;
  /** TYPESET: the page's own size, in points. */
  pageWidth: number;
  pageHeight: number;
  /** FAILED: the first error's message. */
  message?: string;
  /** FAILED: the line of the text the error is on, from 0, if it's on one. */
  line?: number;
  /** TYPESET and FAILED: how long Typst took to compile the text, and to draw the page. */
  compileMilliseconds: number;
  renderMilliseconds: number;
};

/** A PDF written to a temporary folder, ready to share. */
export type PdfFile = {
  path: string;
  byteCount: number;
  /** How long Typst took to write it. */
  milliseconds: number;
};

/**
 * A document typed in an editor: its text, and its last layout that worked. Typst parses again only what an edit
 * changed, and reuses the rest of its work, so typesetting the text after each keystroke takes a few milliseconds.
 */
@iOS({
  language: "swift",
  implementation: { className: "HybridTypstDocument" },
})
@Android({
  language: "kotlin",
  implementation: { className: "HybridTypstDocument" },
})
export declare class TypstDocument extends HybridObject {
  /**
   * Typesets `text` on the document's thread, and draws page `page`, from 0, `width` points wide at the screen's
   * scale. Typesets run one at a time, in the order they're asked for, and one still waiting when a newer one comes is
   * dropped: it resolves as SUPERSEDED, so typing faster than Typst never falls behind. Text with errors leaves the
   * last layout that worked in place, for `exportPdf`.
   *
   * @throws If `page` isn't a whole number from 0, or `width` isn't more than 0.
   */
  typeset(text: string, page: number, width: number): Promise<NativeTypeset>;

  /**
   * Writes the last layout that worked as a PDF named `fileName`, in a temporary folder, after any typeset already
   * asked for.
   *
   * @throws If nothing has typeset yet, the export fails, or `fileName` isn't a plain file name ending in `.pdf`.
   */
  exportPdf(fileName: string): Promise<PdfFile>;
}

export * from "#nitro/TypstDocument";
