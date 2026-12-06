import { useEffect, useState } from "react";

import { createTypstEditor, type TypstEditor } from "./createTypstEditor";

export type UseTypstEditorOptions = {
  /** The text to start with. Later changes are ignored: the text is `editor.text`, which the editor's input sets. */
  initialText: string;
  /** How wide to draw the page, in points, kept in step with the view showing it. 0 typesets nothing. */
  width: number;
};

/**
 * An editor for a new document, for the component's life: its text typesets as it changes, off the main thread, and
 * nothing re-renders until a page comes back.
 *
 * @example
 * ```tsx
 * const editor = useTypstEditor({ initialText: "= Hello", width: 360 });
 * const page = useTypstValue(editor.page);
 *
 * <TextInput multiline defaultValue="= Hello" onTextChanged={({ text }) => editor.text.set(text)} />
 * ```
 */
export const useTypstEditor = ({
  initialText,
  width,
}: UseTypstEditorOptions): TypstEditor => {
  const [editor] = useState(() =>
    createTypstEditor({ text: initialText, width })
  );

  useEffect(() => {
    editor.width.set(width);
  }, [editor, width]);

  return editor;
};
