import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import type { TypstEditor } from "nitro-ui-typst";

import ExportButton from "components/ExportButton";
import TimingChip from "components/TimingChip";
import { GUTTER } from "constants/LAYOUT";
import { usePalette } from "hooks/usePalette";
import type { BenchmarkState } from "types/BenchmarkState";

type TopBarProps = {
  editor: TypstEditor;
  benchmarkStatus: BenchmarkState["status"];
  onBenchmarkPress: () => void;
};

const TopBar: React.FunctionComponent<TopBarProps> = ({
  editor,
  benchmarkStatus,
  onBenchmarkPress,
}) => {
  const palette = usePalette();

  return (
    <View
      layout={{
        height: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: GUTTER,
      }}
    >
      <Text
        layout={{ flex: 1 }}
        fontSize={20}
        fontWeight="bold"
        color={palette.INK}
      >
        Typst
      </Text>
      <TimingChip
        timings={editor.timings}
        benchmarkStatus={benchmarkStatus}
        onPress={onBenchmarkPress}
      />
      <ExportButton editor={editor} />
    </View>
  );
};

export default TopBar;
