import type React from "react";
import { View } from "nitro-ui-renderer";
import type { TypstEditor } from "nitro-ui-typst";

import FailureBanner from "components/FailureBanner";
import PageSwitcher from "components/PageSwitcher";
import PageView from "components/PageView";

type PageAreaProps = {
  editor: TypstEditor;
  width: number;
};

// The page, with what's wrong with the text and the page switcher laid over it.
const PageArea: React.FunctionComponent<PageAreaProps> = ({
  editor,
  width,
}) => (
  <View layout={{ flex: 1 }}>
    <PageView page={editor.page} width={width} />
    <FailureBanner failure={editor.failure} />
    <PageSwitcher page={editor.page} pageIndex={editor.pageIndex} />
  </View>
);

export default PageArea;
