import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import {
  type ObservableValue,
  type TypstFailure,
  useTypstValue,
} from "nitro-ui-typst";

import { GUTTER } from "constants/LAYOUT";
import { usePalette } from "hooks/usePalette";

type FailureBannerProps = {
  failure: ObservableValue<TypstFailure | undefined>;
};

// Laid over the top of the page, which still shows the last text that typeset, so nothing moves while the markup
// typed so far is unfinished.
const FailureBanner: React.FunctionComponent<FailureBannerProps> = ({
  failure,
}) => {
  const palette = usePalette();
  const current = useTypstValue(failure);
  if (current === undefined) {
    return null;
  }

  return (
    <View
      layout={{
        position: "absolute",
        top: 8,
        left: GUTTER + 8,
        right: GUTTER + 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
      }}
      style={{ background: palette.ERROR_BACKGROUND, cornerRadius: 10 }}
    >
      <Text fontSize={14} color={palette.ERROR} numberOfLines={2}>
        {current.line === undefined
          ? current.message
          : `Line ${(current.line + 1).toString()}: ${current.message}`}
      </Text>
    </View>
  );
};

export default FailureBanner;
