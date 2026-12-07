import type React from "react";
import { useRef } from "react";
import {
  type TextInputRef,
  useKeyboardInset,
  useSafeAreaInsets,
  View,
} from "nitro-ui-renderer";
import { useTypstEditor } from "nitro-ui-typst";

import BenchmarkOverlay from "components/BenchmarkOverlay";
import Editor from "components/Editor";
import PageArea from "components/PageArea";
import SampleChips from "components/SampleChips";
import SymbolBar from "components/SymbolBar";
import TopBar from "components/TopBar";
import { GUTTER } from "constants/LAYOUT";
import { SAMPLES } from "constants/SAMPLES";
import { useBenchmark } from "hooks/useBenchmark";
import { usePalette } from "hooks/usePalette";
import { useSamples } from "hooks/useSamples";
import { useWindowWidth } from "hooks/useWindowWidth";

// The editor on the top half and the page on the bottom, both shrinking above the keyboard. While it's up, the
// samples make way for a bar of Typst's symbols above it. Nothing here reads the editor's values, so typing
// re-renders only the views that show what came back.
const App: React.FunctionComponent = () => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();
  const pageWidth = useWindowWidth() - 2 * GUTTER;
  const editor = useTypstEditor({
    initialText: SAMPLES.PAPER.text,
    width: pageWidth,
  });
  const samples = useSamples(editor);
  const benchmark = useBenchmark(pageWidth);
  const inputRef = useRef<TextInputRef | null>(null);
  const isKeyboardUp = keyboardInset > 0;

  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top,
        paddingBottom: insets.bottom + keyboardInset,
      }}
      style={{ background: palette.DESK }}
    >
      <TopBar
        editor={editor}
        benchmarkStatus={benchmark.state.status}
        onBenchmarkPress={benchmark.run}
      />
      {isKeyboardUp ? null : <SampleChips samples={samples} />}
      <Editor key={samples.current} editor={editor} inputRef={inputRef} />
      <PageArea editor={editor} width={pageWidth} />
      {isKeyboardUp ? <SymbolBar inputRef={inputRef} /> : null}
      <BenchmarkOverlay
        state={benchmark.state}
        timings={editor.timings}
        onDismiss={benchmark.dismiss}
      />
    </View>
  );
};

export default App;
