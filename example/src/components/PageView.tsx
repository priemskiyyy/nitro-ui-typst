import type React from "react";
import { Image, ScrollView, ScrollViewContent, View } from "nitro-ui-renderer";
import { type ObservableValue, type Page, useTypstValue } from "nitro-ui-typst";

import { COLORS } from "constants/COLORS";
import { GUTTER, PAGE_SHADOW } from "constants/LAYOUT";

type PageViewProps = {
  page: ObservableValue<Page | undefined>;
  /** How wide the page is shown, in points: the width it's drawn at. */
  width: number;
};

// The image is drawn at the width it's shown at, pixel for pixel, so it's never scaled. Its height follows the page's
// own shape, and a page taller than the space scrolls.
const PageView: React.FunctionComponent<PageViewProps> = ({ page, width }) => {
  const current = useTypstValue(page);

  return (
    <ScrollView>
      <ScrollViewContent layout={{ padding: GUTTER }}>
        {current === undefined ? null : (
          <View style={{ background: COLORS.PAPER, boxShadow: PAGE_SHADOW }}>
            <Image
              image={current.image}
              layout={{
                width,
                height: (width * current.height) / current.width,
              }}
            />
          </View>
        )}
      </ScrollViewContent>
    </ScrollView>
  );
};

export default PageView;
