import type React from "react";
import { View } from "nitro-ui-renderer";

import SampleChip from "components/SampleChip";
import { SAMPLE_NAMES } from "constants/SAMPLES";
import { GUTTER } from "constants/LAYOUT";
import type { Samples } from "hooks/useSamples";

type SampleChipsProps = {
  samples: Samples;
};

// A tap puts another sample in the editor, each showing off something else Typst does.
const SampleChips: React.FunctionComponent<SampleChipsProps> = ({
  samples,
}) => (
  <View
    layout={{
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: GUTTER,
      paddingBottom: 10,
    }}
  >
    {SAMPLE_NAMES.map((name) => (
      <SampleChip
        key={name}
        name={name}
        currentName={samples.current}
        onPress={samples.show}
      />
    ))}
  </View>
);

export default SampleChips;
