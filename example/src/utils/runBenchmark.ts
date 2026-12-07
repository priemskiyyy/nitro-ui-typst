import {
  type NativeTypeset,
  type PdfFile,
  Typst,
  type TypstDocument,
} from "nitro-ui-typst";

import { KEYSTROKES, KEYSTROKES_AFTER, PDF_EXPORTS } from "constants/BENCHMARK";
import { SAMPLES } from "constants/SAMPLES";
import type { BenchmarkReport } from "types/BenchmarkReport";
import { summarize } from "utils/summarize";

type Keystroke = { compile: number; render: number; roundTrip: number };

/** Typesets `text`, and throws unless it worked: the benchmark's text always typesets. */
const typeset = async (
  document: TypstDocument,
  text: string,
  width: number
): Promise<NativeTypeset> => {
  const result = await document.typeset(text, 0, width);
  if (result.outcome !== "TYPESET") {
    throw new Error(
      `The benchmark's text didn't typeset: ${result.message ?? result.outcome}`
    );
  }
  return result;
};

const typeKeystroke = async (
  document: TypstDocument,
  typed: string,
  width: number
): Promise<Keystroke> => {
  const text = SAMPLES.PAPER.text.replace(
    KEYSTROKES_AFTER,
    KEYSTROKES_AFTER + typed
  );
  const start = performance.now();
  const result = await typeset(document, text, width);
  return {
    compile: result.compileMilliseconds,
    render: result.renderMilliseconds,
    roundTrip: performance.now() - start,
  };
};

/**
 * Types `KEYSTROKES` into a new document one at a time, as fast as Typst keeps up, drawing the page `width` points
 * wide after each, then exports the PDF `PDF_EXPORTS` times. Each typeset waits for the one before, so none is
 * superseded.
 */
export const runBenchmark = async (width: number): Promise<BenchmarkReport> => {
  const document = Typst.createDocument();
  const first = await typeset(document, SAMPLES.PAPER.text, width);
  const keystrokes: Keystroke[] = [];
  for (let length = 1; length <= KEYSTROKES.length; length += 1) {
    keystrokes.push(
      await typeKeystroke(document, KEYSTROKES.slice(0, length), width)
    );
  }
  const pdfs: PdfFile[] = [];
  for (let count = 0; count < PDF_EXPORTS; count += 1) {
    pdfs.push(await document.exportPdf("benchmark.pdf"));
  }
  return {
    firstCompile: first.compileMilliseconds,
    keystrokes: keystrokes.length,
    compile: summarize(keystrokes.map((keystroke) => keystroke.compile)),
    render: summarize(keystrokes.map((keystroke) => keystroke.render)),
    roundTrip: summarize(keystrokes.map((keystroke) => keystroke.roundTrip)),
    pdf: summarize(pdfs.map((pdf) => pdf.milliseconds)),
    pdfBytes: pdfs.at(-1)?.byteCount ?? 0,
  };
};
