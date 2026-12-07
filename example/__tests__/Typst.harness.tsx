import type React from "react";
import {
  describe,
  expect,
  fn,
  it,
  render,
  spyOn,
  waitFor,
} from "nitro-ui-harness";
import { Application, TextInput, type TextInputRef } from "nitro-ui-renderer";
import type { Image } from "nitro-ui-renderer/hybrids";
import {
  createTypstEditor,
  type NativeTypeset,
  type ObservableValue,
  Typst,
  type TypstFailure,
  useTypstValue,
} from "nitro-ui-typst";

import { SAMPLE_NAMES, SAMPLES } from "constants/SAMPLES";

type RawPixelData = ReturnType<Image["toRawPixelData"]>;

/** A5, in points, as Typst has it. */
const A5 = { width: 419.527_56, height: 595.275_6 };

const A5_TEXT = '#set page(paper: "a5")\n= Hello\n\nSome text.';

const BROKEN_TEXT = "= A title\n\nSome text, then #nowhere.";

/**
 * An emoji, outside the Basic Multilingual Plane, which JNI's own strings would mangle, before an error that repeats
 * it, so it has to cross to Typst and back intact.
 */
const EMOJI_TEXT = '😀 ünïcödé\n\n#panic("Typst 😀")';

const WIDTH = 200;

/**
 * An empty page with no margins, which has no height, and a page as wide as content with no width, which has no
 * width.
 */
const NO_HEIGHT_TEXT = "#set page(width: 10pt, height: auto, margin: 0pt)";
const NO_WIDTH_TEXT =
  "#set page(width: auto, height: auto, margin: 0pt)\n#v(10pt)";

/**
 * Enough pages that Typst takes far longer than the pause the supersede test gives it to start: about 130 ms, on a
 * simulator on an M5.
 */
const SLOW_TEXT = "#for page in range(300) [#lorem(400) #pagebreak()]";

/** Where red, green and blue are in a pixel of each format, or undefined for a format with no known layout. */
const CHANNELS: Record<
  RawPixelData["pixelFormat"],
  [number, number, number] | undefined
> = {
  ARGB: [1, 2, 3],
  BGRA: [2, 1, 0],
  ABGR: [3, 2, 1],
  RGBA: [0, 1, 2],
  XRGB: [1, 2, 3],
  BGRX: [2, 1, 0],
  XBGR: [3, 2, 1],
  RGBX: [0, 1, 2],
  RGB: [0, 1, 2],
  BGR: [2, 1, 0],
  unknown: undefined,
};

const firstPixel = (pixels: RawPixelData) => {
  const channels = CHANNELS[pixels.pixelFormat];
  if (channels === undefined) {
    throw new Error(`No channel layout for ${pixels.pixelFormat}.`);
  }
  const bytes = new Uint8Array(pixels.buffer);
  const [red, green, blue] = channels;
  return {
    red: bytes[red] ?? -1,
    green: bytes[green] ?? -1,
    blue: bytes[blue] ?? -1,
  };
};

const pause = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });

/** The input a ref was given once it rendered. */
const typed = (input: TextInputRef | null) => {
  if (input === null) {
    throw new Error("The TextInput didn't render.");
  }
  return input;
};

const typesetImage = (typeset: NativeTypeset) => {
  if (typeset.image === undefined) {
    throw new Error(`A ${typeset.outcome} typeset has no image.`);
  }
  return typeset.image;
};

describe("TypstDocument", () => {
  it("typesets text and reports its page", async () => {
    const document = Typst.createDocument();

    const typeset = await document.typeset(A5_TEXT, 0, WIDTH);

    expect(typeset).toMatchObject({
      outcome: "TYPESET",
      pageIndex: 0,
      pageCount: 1,
    });
    expect(typeset.pageWidth).toBeCloseTo(A5.width);
    expect(typeset.pageHeight).toBeCloseTo(A5.height);
    expect(typeset.compileMilliseconds).toBeGreaterThan(0);
    expect(typeset.renderMilliseconds).toBeGreaterThan(0);
  });

  it("draws the page at the width asked for, in the page's shape, at two pixels a point or more", async () => {
    const document = Typst.createDocument();

    const narrow = typesetImage(
      await document.typeset(A5_TEXT, 0, WIDTH)
    ).toRawPixelData();
    const wide = typesetImage(
      await document.typeset(A5_TEXT, 0, 2 * WIDTH)
    ).toRawPixelData();

    const scale = narrow.width / WIDTH;
    // Every phone and simulator this runs on has at least two pixels to a point.
    expect(scale).toBeGreaterThanOrEqual(2);
    expect(Math.abs(wide.width - 2 * WIDTH * scale)).toBeLessThanOrEqual(1);
    expect(
      Math.abs(narrow.height - (narrow.width * A5.height) / A5.width)
    ).toBeLessThanOrEqual(1);
  });

  it("draws the page's colours in their own channels", async () => {
    const document = Typst.createDocument();

    const typeset = await document.typeset(
      "#set page(fill: rgb(32, 80, 224))",
      0,
      WIDTH
    );

    const pixel = firstPixel(typesetImage(typeset).toRawPixelData());
    expect(Math.abs(pixel.red - 32)).toBeLessThanOrEqual(3);
    expect(Math.abs(pixel.green - 80)).toBeLessThanOrEqual(3);
    expect(Math.abs(pixel.blue - 224)).toBeLessThanOrEqual(3);
  });

  it("draws the last page for a page past it", async () => {
    const document = Typst.createDocument();

    const typeset = await document.typeset("One #pagebreak() Two", 5, WIDTH);

    expect(typeset).toMatchObject({
      outcome: "TYPESET",
      pageIndex: 1,
      pageCount: 2,
    });
  });

  it("fails text with errors, with the first error and its line", async () => {
    const document = Typst.createDocument();

    const typeset = await document.typeset(BROKEN_TEXT, 0, WIDTH);

    expect(typeset).toMatchObject({
      outcome: "FAILED",
      message: "unknown variable: nowhere",
      line: 2,
    });
    expect(typeset.image).toBeUndefined();
  });

  it("keeps every character of the text and of its error, emoji included", async () => {
    const document = Typst.createDocument();

    const typeset = await document.typeset(EMOJI_TEXT, 0, WIDTH);

    expect(typeset).toMatchObject({
      outcome: "FAILED",
      message: "panicked with: Typst 😀",
      line: 2,
    });
  });

  it("drops a typeset still waiting when a newer one comes", async () => {
    const document = Typst.createDocument();
    const slow = document.typeset(SLOW_TEXT, 0, WIDTH);
    // The document's thread has started on the slow text by now, so the next two wait behind it.
    await pause(10);

    const waiting = document.typeset("Waiting", 0, WIDTH);
    const latest = document.typeset("Latest", 0, WIDTH);

    await expect(slow).resolves.toMatchObject({ outcome: "TYPESET" });
    await expect(waiting).resolves.toMatchObject({ outcome: "SUPERSEDED" });
    await expect(latest).resolves.toMatchObject({ outcome: "TYPESET" });
  }, 30_000);

  it("refuses a page that isn't a whole number from 0, and a width that isn't over 0", () => {
    const document = Typst.createDocument();

    expect(() => document.typeset("", -1, WIDTH)).toThrow("whole number");
    expect(() => document.typeset("", 1.5, WIDTH)).toThrow("whole number");
    expect(() => document.typeset("", 0, 0)).toThrow("more than 0");
    expect(() => document.typeset("", 0, Number.NaN)).toThrow("more than 0");
  });

  it("exports the last layout that worked as a PDF", async () => {
    const document = Typst.createDocument();
    await document.typeset("One #pagebreak() Two", 0, WIDTH);
    await document.typeset(BROKEN_TEXT, 0, WIDTH);

    const pdf = await document.exportPdf("pages.pdf");

    expect(pdf.path).toMatch(/\/typst\/pages\.pdf$/);
    expect(pdf.byteCount).toBeGreaterThan(1_000);
    expect(pdf.milliseconds).toBeGreaterThan(0);
  });

  it("exports after the typesets asked for before", async () => {
    const document = Typst.createDocument();
    const typeset = document.typeset("Hello", 0, WIDTH);

    const pdf = document.exportPdf("after.pdf");

    await expect(typeset).resolves.toMatchObject({ outcome: "TYPESET" });
    await expect(pdf).resolves.toMatchObject({
      path: expect.stringMatching(/after\.pdf$/),
    });
  });

  it("rejects an export before anything has typeset", async () => {
    const document = Typst.createDocument();

    await expect(document.exportPdf("empty.pdf")).rejects.toThrow(
      "Nothing has typeset yet"
    );
  });

  it("refuses to export to anything but a plain file name ending in .pdf", () => {
    const document = Typst.createDocument();

    expect(() => document.exportPdf("../escape.pdf")).toThrow(
      "plain file name"
    );
    expect(() => document.exportPdf("notes.txt")).toThrow("plain file name");
    expect(() => document.exportPdf(".pdf")).toThrow("plain file name");
  });
});

describe("Typst", () => {
  it("sets up a multiline TextInput for typing Typst", () => {
    expect(() => {
      Typst.setUpEditor(Application.createTextInput(true));
    }).not.toThrow();
  });

  it("refuses to set up a single-line TextInput", () => {
    expect(() => {
      Typst.setUpEditor(Application.createTextInput(false));
    }).toThrow("multiline");
  });

  it("types text at the end of an input that isn't being typed in, as a keystroke", async () => {
    const input = Application.createTextInput(true);
    input.setText("Hello");
    const changes: string[] = [];
    input.addOnTextChangedListener((change) => {
      changes.push(change.text);
    });

    Typst.insertText(input, ", ");
    Typst.insertText(input, "world 😀");

    expect(input.text).toBe("Hello, world 😀");
    await waitFor(() => {
      expect(changes.at(-1)).toBe("Hello, world 😀");
    });
  });

  it("types text where the cursor is, and leaves the cursor after it", async () => {
    let input: TextInputRef | null = null;
    await render(
      <TextInput
        ref={(created) => {
          input = created;
        }}
        multiline
        defaultValue="Hello"
      />
    );
    const focused = typed(input);
    expect(focused.focus()).toBe(true);
    // Where focusing puts the cursor is each platform's own choice.
    const cursor = focused.selectedTextRange?.start;
    expect(cursor).toBeDefined();

    Typst.insertText(focused, "a");
    Typst.insertText(focused, "b");
    focused.blur();

    const before = "Hello".slice(0, cursor);
    const after = "Hello".slice(cursor);
    expect(focused.text).toBe(`${before}ab${after}`);
  });

  it("refuses to share a file that isn't there", () => {
    expect(() => Typst.share("/nowhere/at/all.pdf")).toThrow("no file");
  });
});

describe("createTypstEditor", () => {
  it("typesets nothing until it has a width, then its page and timings follow", async () => {
    const editor = createTypstEditor({ text: A5_TEXT });
    await pause(50);
    expect(editor.page.get()).toBeUndefined();

    editor.width.set(WIDTH);

    await waitFor(() => {
      expect(editor.page.get()).toMatchObject({ index: 0, count: 1 });
    });
    expect(editor.timings.get()).toMatchObject({ count: 1 });
    expect(editor.failure.get()).toBeUndefined();
  });

  it("keeps the last page while the text has errors, and says what's wrong", async () => {
    const editor = createTypstEditor({ text: A5_TEXT, width: WIDTH });
    await waitFor(() => {
      expect(editor.page.get()).toBeDefined();
    });
    const page = editor.page.get();

    editor.text.set(BROKEN_TEXT);

    await waitFor(() => {
      expect(editor.failure.get()).toEqual({
        message: "unknown variable: nowhere",
        line: 2,
      });
    });
    expect(editor.page.get()).toBe(page);
    expect(editor.timings.get()?.latest.renderMilliseconds).toBeUndefined();
  });

  it("clears what's wrong once the text typesets again", async () => {
    const editor = createTypstEditor({ text: BROKEN_TEXT, width: WIDTH });
    await waitFor(() => {
      expect(editor.failure.get()).toBeDefined();
    });

    editor.text.set(A5_TEXT);

    await waitFor(() => {
      expect(editor.failure.get()).toBeUndefined();
    });
    expect(editor.page.get()).toBeDefined();
  });

  it("keeps the first typeset's timing, and counts every typeset", async () => {
    const editor = createTypstEditor({ text: A5_TEXT, width: WIDTH });
    await waitFor(() => {
      expect(editor.timings.get()).toBeDefined();
    });
    const first = editor.timings.get()?.first;

    editor.text.set(BROKEN_TEXT);

    await waitFor(() => {
      expect(editor.timings.get()).toMatchObject({ count: 2 });
    });
    expect(editor.timings.get()?.first).toBe(first);
  });

  it("draws the page asked for", async () => {
    const editor = createTypstEditor({
      text: "One #pagebreak() Two",
      width: WIDTH,
    });
    await waitFor(() => {
      expect(editor.page.get()).toMatchObject({ index: 0, count: 2 });
    });

    editor.pageIndex.set(1);

    await waitFor(() => {
      expect(editor.page.get()).toMatchObject({ index: 1, count: 2 });
    });
  });

  it("says why it can't draw a page that isn't a whole number from 0, until one is asked for that is", async () => {
    // The first typeset, of text that typesets and of text with errors, is still on its way back when the page is
    // asked for, and what it brings mustn't clear what's wrong with the page, or take its place.
    const editors = [A5_TEXT, BROKEN_TEXT].map((text) =>
      createTypstEditor({ text, width: WIDTH })
    );
    for (const editor of editors) {
      editor.pageIndex.set(1.5);
      expect(editor.failure.get()?.message).toContain("whole number");
    }
    await waitFor(() => {
      expect(editors.map((editor) => editor.timings.get())).not.toContain(
        undefined
      );
    });
    for (const editor of editors) {
      expect(editor.failure.get()?.message).toContain("whole number");
      editor.pageIndex.set(0);
    }

    await waitFor(() => {
      expect(editors.map((editor) => editor.failure.get()?.message)).toEqual([
        undefined,
        "unknown variable: nowhere",
      ]);
    });
  });

  it("shows a page with no height or no width, as Typst lays it out", async () => {
    const editor = createTypstEditor({ text: NO_HEIGHT_TEXT, width: WIDTH });

    await waitFor(() => {
      expect(editor.page.get()).toMatchObject({ width: 10, height: 0 });
    });

    editor.text.set(NO_WIDTH_TEXT);

    await waitFor(() => {
      expect(editor.page.get()).toMatchObject({ width: 0, height: 10 });
    });
    expect(editor.failure.get()).toBeUndefined();
  });

  it("tells a listener once per change, not for a value it has, and not after it unsubscribes", () => {
    const editor = createTypstEditor({ text: "Hello" });
    const listener = fn();
    const unsubscribe = editor.text.subscribe(listener);

    editor.text.set("Hello");
    editor.text.set("Hello, world");
    unsubscribe();
    editor.text.set("Goodbye");

    expect(listener).toHaveBeenCalledTimes(1);
    expect(editor.text.get()).toBe("Goodbye");
  });

  it("tells the other listeners when one throws, and throws its error again in a microtask", () => {
    const editor = createTypstEditor({ text: "Hello" });
    const listener = fn();
    const mistake = new Error("A listener's mistake");
    editor.text.subscribe(() => {
      throw mistake;
    });
    editor.text.subscribe(listener);
    const microtasks: (() => void)[] = [];
    spyOn(globalThis, "queueMicrotask").mockImplementation((callback) => {
      microtasks.push(callback);
    });

    editor.text.set("Hello, world");

    expect(listener).toHaveBeenCalledTimes(1);
    expect(microtasks).toHaveLength(1);
    expect(() => {
      microtasks[0]?.();
    }).toThrow(mistake);
  });
});

describe("The demo", () => {
  it("has samples that each typeset without an error", async () => {
    const document = Typst.createDocument();
    for (const name of SAMPLE_NAMES) {
      const typeset = await document.typeset(SAMPLES[name].text, 0, WIDTH);
      expect({ name, message: typeset.message }).toEqual({
        name,
        message: undefined,
      });
      expect(typeset.outcome).toBe("TYPESET");
    }
  });
});

type FailureReaderProps = {
  failure: ObservableValue<TypstFailure | undefined>;
  onRender: (failure: TypstFailure | undefined) => void;
  onChange: (failure: TypstFailure | undefined) => void;
};

// The React Compiler runs on tests too, so what the component reports goes out through props.
const FailureReader: React.FunctionComponent<FailureReaderProps> = ({
  failure,
  onRender,
  onChange,
}) => {
  const current = useTypstValue(failure, onChange);
  onRender(current);
  return null;
};

describe("useTypstValue", () => {
  it("re-renders with each new value, and calls onChange with it", async () => {
    const editor = createTypstEditor({ text: A5_TEXT, width: WIDTH });
    const onRender = fn();
    const onChange = fn();
    await render(
      <FailureReader
        failure={editor.failure}
        onRender={onRender}
        onChange={onChange}
      />
    );
    expect(onRender).toHaveBeenLastCalledWith(undefined);

    editor.text.set(BROKEN_TEXT);

    const failure = { message: "unknown variable: nowhere", line: 2 };
    await waitFor(() => {
      expect(onRender).toHaveBeenLastCalledWith(failure);
    });
    expect(onChange).toHaveBeenCalledWith(failure);
  });
});
