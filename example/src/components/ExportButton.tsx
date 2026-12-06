import type React from "react";
import { useState } from "react";
import { Text, View } from "nitro-ui-renderer";
import { Typst, type TypstEditor } from "nitro-ui-typst";

import { PDF_FILE_NAME } from "constants/PDF";
import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";

type ExportButtonProps = {
  editor: TypstEditor;
};

// Writes the last text that typeset as a PDF, and opens the share sheet with it.
const ExportButton: React.FunctionComponent<ExportButtonProps> = ({
  editor,
}) => {
  const palette = usePalette();
  const [isExporting, setIsExporting] = useState(false);
  const tap = useTapGesture(() => {
    if (isExporting) {
      return;
    }
    setIsExporting(true);
    editor
      .exportPdf(PDF_FILE_NAME)
      .then((file) => Typst.share(file.path))
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => {
        setIsExporting(false);
      });
  });

  return (
    <View
      layout={{ height: 32, paddingHorizontal: 14, justifyContent: "center" }}
      style={{ background: palette.ACCENT, cornerRadius: 16 }}
      gestureRecognizers={tap}
    >
      <Text fontSize={14} fontWeight="semibold" color={palette.ON_ACCENT}>
        {isExporting ? "Exporting…" : "Export PDF"}
      </Text>
    </View>
  );
};

export default ExportButton;
