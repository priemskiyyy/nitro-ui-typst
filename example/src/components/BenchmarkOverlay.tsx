import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import type { ObservableValue, TypesetTimings } from "nitro-ui-typst";

import BenchmarkReportRows from "components/BenchmarkReportRows";
import { useTapGesture } from "hooks/useTapGesture";
import type { BenchmarkState } from "types/BenchmarkState";
import { usePalette } from "hooks/usePalette";

type BenchmarkOverlayProps = {
  state: BenchmarkState;
  timings: ObservableValue<TypesetTimings | undefined>;
  onDismiss: () => void;
};

// Over everything, so a screenshot of it is the whole result. A tap anywhere hides it.
const BenchmarkOverlay: React.FunctionComponent<BenchmarkOverlayProps> = ({
  state,
  timings,
  onDismiss,
}) => {
  const palette = usePalette();
  const tap = useTapGesture(onDismiss);
  if (state.status === "IDLE" || state.status === "RUNNING") {
    return null;
  }

  return (
    <View
      layout={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        justifyContent: "center",
        padding: 24,
      }}
      style={{ background: palette.SCRIM }}
      gestureRecognizers={tap}
    >
      <View
        layout={{ padding: 20 }}
        style={{ background: palette.CARD, cornerRadius: 16 }}
      >
        {state.status === "DONE" ? (
          <BenchmarkReportRows report={state.report} timings={timings} />
        ) : (
          <Text fontSize={15} color={palette.ERROR}>
            {state.message}
          </Text>
        )}
      </View>
    </View>
  );
};

export default BenchmarkOverlay;
