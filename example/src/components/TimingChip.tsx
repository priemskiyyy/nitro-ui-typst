import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import {
  type ObservableValue,
  type TypesetTimings,
  useTypstValue,
} from "nitro-ui-typst";

import { COLORS } from "constants/COLORS";
import { useTapGesture } from "hooks/useTapGesture";
import { formatMilliseconds } from "utils/formatMilliseconds";

type TimingChipProps = {
  timings: ObservableValue<TypesetTimings | undefined>;
  isBenchmarking: boolean;
  onPress: () => void;
};

const labelOf = (
  timings: TypesetTimings | undefined,
  isBenchmarking: boolean
) => {
  if (isBenchmarking) {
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
  isBenchmarking,
  onPress,
}) => {
  const current = useTypstValue(timings);
  const tap = useTapGesture(onPress);

  return (
    <View
      layout={{ height: 32, paddingHorizontal: 12, justifyContent: "center" }}
      style={{ background: COLORS.CHIP, cornerRadius: 16 }}
      gestureRecognizers={tap}
    >
      <Text fontSize={13} fontWeight="medium" color={COLORS.INK_SOFT}>
        {labelOf(current, isBenchmarking)}
      </Text>
    </View>
  );
};

export default TimingChip;
