import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import {
  type ObservableValue,
  type TypesetTimings,
  useTypstValue,
} from "nitro-ui-typst";

import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";
import type { BenchmarkState } from "types/BenchmarkState";
import { formatMilliseconds } from "utils/formatMilliseconds";

type TimingChipProps = {
  timings: ObservableValue<TypesetTimings | undefined>;
  benchmarkStatus: BenchmarkState["status"];
  onPress: () => void;
};

const labelOf = (
  timings: TypesetTimings | undefined,
  benchmarkStatus: BenchmarkState["status"]
) => {
  if (benchmarkStatus === "RUNNING") {
    return "Benchmarking…";
  }
  if (timings === undefined) {
    return "Typesetting…";
  }
  const { compileMilliseconds, renderMilliseconds } = timings.latest;
  if (renderMilliseconds === undefined) {
    return formatMilliseconds(compileMilliseconds);
  }
  return `${formatMilliseconds(compileMilliseconds)} + ${formatMilliseconds(renderMilliseconds)}`;
};

// How long the latest typeset took: Typst's compile, then drawing the page, if the text typeset. A tap runs the
// benchmark.
const TimingChip: React.FunctionComponent<TimingChipProps> = ({
  timings,
  benchmarkStatus,
  onPress,
}) => {
  const palette = usePalette();
  const current = useTypstValue(timings);
  const tap = useTapGesture(onPress);

  return (
    <View
      layout={{ height: 32, paddingHorizontal: 12, justifyContent: "center" }}
      style={{ background: palette.CHIP, cornerRadius: 16 }}
      gestureRecognizers={tap}
    >
      <Text fontSize={13} fontWeight="medium" color={palette.INK_SOFT}>
        {labelOf(current, benchmarkStatus)}
      </Text>
    </View>
  );
};

export default TimingChip;
