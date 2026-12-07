import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { SAMPLES } from "constants/SAMPLES";
import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";
import type { SampleName } from "types/SampleName";

type SampleChipProps = {
  name: SampleName;
  currentName: SampleName;
  onPress: (name: SampleName) => void;
};

const SampleChip: React.FunctionComponent<SampleChipProps> = ({
  name,
  currentName,
  onPress,
}) => {
  const palette = usePalette();
  const tap = useTapGesture(() => {
    onPress(name);
  });
  const isCurrent = name === currentName;

  return (
    <View
      layout={{ height: 30, paddingHorizontal: 14, justifyContent: "center" }}
      style={{
        background: isCurrent ? palette.ACCENT : palette.CHIP,
        cornerRadius: 15,
      }}
      gestureRecognizers={tap}
    >
      <Text
        fontSize={14}
        fontWeight="semibold"
        color={isCurrent ? palette.ON_ACCENT : palette.INK_SOFT}
      >
        {SAMPLES[name].label}
      </Text>
    </View>
  );
};

export default SampleChip;
