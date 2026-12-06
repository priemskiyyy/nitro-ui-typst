import type React from "react";
import {
  Image,
  Keyboard,
  ScrollView,
  ScrollViewContent,
  View,
} from "nitro-ui-renderer";
import { type ObservableValue, type Page, useTypstValue } from "nitro-ui-typst";

import { GUTTER, PAGE_SHADOW } from "constants/LAYOUT";
import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";

type PageViewProps = {
  page: ObservableValue<Page | undefined>;
  /** How wide the page is shown, in points: the width it's drawn at. */
  width: number;
};

// The image is drawn at the width it's shown at, pixel for pixel, so it's never scaled. Its height follows the page's
// own shape, and a page taller than the space scrolls. A tap on the page, or the desk around it, puts the keyboard
// away, so the page gets the room back.
const PageView: React.FunctionComponent<PageViewProps> = ({ page, width }) => {
  const palette = usePalette();
  const current = useTypstValue(page);
  const hideKeyboard = useTapGesture(() => {
    Keyboard.dismiss().catch((error: unknown) => {
      console.error(error);
    });
  });

  return (
    <ScrollView>
      <ScrollViewContent
        layout={{ padding: GUTTER }}
        gestureRecognizers={hideKeyboard}
      >
        {current === undefined ? null : (
          <View style={{ background: palette.PAPER, boxShadow: PAGE_SHADOW }}>
            <Image
              image={current.image}
              layout={{
                width,
                height:
                  current.width > 0
                    ? (width * current.height) / current.width
                    : 0,
              }}
            />
          </View>
        )}
      </ScrollViewContent>
    </ScrollView>
  );
};

export default PageView;
