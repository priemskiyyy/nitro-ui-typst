import type React from "react";
import { Text, View } from "nitro-ui-renderer";
import {
  type MutableValue,
  type ObservableValue,
  type Page,
  useTypstValue,
} from "nitro-ui-typst";

import { GUTTER } from "constants/LAYOUT";
import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";

type PageSwitcherProps = {
  page: ObservableValue<Page | undefined>;
  pageIndex: MutableValue<number>;
};

// Shown only for a document of more than one page. Setting the page typesets again: the text may have changed since.
const PageSwitcher: React.FunctionComponent<PageSwitcherProps> = ({
  page,
  pageIndex,
}) => {
  const palette = usePalette();
  const current = useTypstValue(page);
  const previous = useTapGesture(() => {
    if (current === undefined) {
      return;
    }
    pageIndex.set(Math.max(0, current.index - 1));
  });
  const next = useTapGesture(() => {
    if (current === undefined) {
      return;
    }
    pageIndex.set(Math.min(current.count - 1, current.index + 1));
  });
  if (current === undefined || current.count < 2) {
    return null;
  }

  return (
    <View
      layout={{
        position: "absolute",
        right: GUTTER + 8,
        bottom: GUTTER + 8,
        flexDirection: "row",
        alignItems: "center",
        height: 36,
      }}
      style={{ background: palette.CHIP, cornerRadius: 18 }}
    >
      <View
        layout={{
          width: 40,
          height: 36,
          alignItems: "center",
          justifyContent: "center",
        }}
        gestureRecognizers={previous}
      >
        <Text fontSize={20} color={palette.INK}>
          ‹
        </Text>
      </View>
      <Text fontSize={14} fontWeight="semibold" color={palette.INK}>
        {`${(current.index + 1).toString()} / ${current.count.toString()}`}
      </Text>
      <View
        layout={{
          width: 40,
          height: 36,
          alignItems: "center",
          justifyContent: "center",
        }}
        gestureRecognizers={next}
      >
        <Text fontSize={20} color={palette.INK}>
          ›
        </Text>
      </View>
    </View>
  );
};

export default PageSwitcher;
