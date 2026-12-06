import type React from "react";
import { useKeyboardInset, useSafeAreaInsets, View } from "nitro-ui-renderer";
import { useTypstEditor } from "nitro-ui-typst";

import BenchmarkOverlay from "components/BenchmarkOverlay";
import Editor from "components/Editor";
import PageArea from "components/PageArea";
import TopBar from "components/TopBar";
import { DOCUMENT } from "constants/DOCUMENT";
import { GUTTER } from "constants/LAYOUT";
import { useBenchmark } from "hooks/useBenchmark";
import { usePalette } from "hooks/usePalette";
import { useWindowWidth } from "hooks/useWindowWidth";

// The editor on the top half and the page on the bottom, both shrinking above the keyboard. Nothing here reads the
// editor's values, so typing re-renders only the views that show what came back.
const App: React.FunctionComponent = () => {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();
  const pageWidth = useWindowWidth() - 2 * GUTTER;
  const editor = useTypstEditor({ initialText: DOCUMENT, width: pageWidth });
  const benchmark = useBenchmark(pageWidth);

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
        isBenchmarking={benchmark.state.status === "RUNNING"}
        onBenchmarkPress={benchmark.run}
      />
      <Editor editor={editor} />
      <PageArea editor={editor} width={pageWidth} />
      <BenchmarkOverlay
        state={benchmark.state}
        timings={editor.timings}
        onDismiss={benchmark.dismiss}
      />
    </View>
  );
};

export default App;
