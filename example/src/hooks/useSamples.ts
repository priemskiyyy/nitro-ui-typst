import { useState } from "react";
import type { TypstEditor } from "nitro-ui-typst";

import { SAMPLES } from "constants/SAMPLES";
import type { SampleName } from "types/SampleName";

export type Samples = {
  /** The sample in the editor. */
  current: SampleName;
  /** Puts a sample in the editor, as it was left if it's been typed in, and draws its first page. */
  show: (name: SampleName) => void;
};

/** The sample documents, starting with the paper, keeping what's typed in each while another is shown. */
export const useSamples = (editor: TypstEditor): Samples => {
  const [current, setCurrent] = useState<SampleName>("PAPER");
  const [typedTexts, setTypedTexts] = useState<
    Partial<Record<SampleName, string>>
  >({});

  const show = (name: SampleName) => {
    if (name === current) {
      return;
    }
    setTypedTexts({ ...typedTexts, [current]: editor.text.get() });
    editor.pageIndex.set(0);
    editor.text.set(typedTexts[name] ?? SAMPLES[name].text);
    setCurrent(name);
  };

  return { current, show };
};
