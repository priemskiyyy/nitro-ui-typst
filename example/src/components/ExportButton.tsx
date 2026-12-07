import type React from "react";
import { useState } from "react";
import { Text, View } from "nitro-ui-renderer";
import { Typst, type TypstEditor } from "nitro-ui-typst";

import { PDF_FILE_NAME } from "constants/PDF";
import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";
import type { ExportStatus } from "types/ExportStatus";

type ExportButtonProps = {
  editor: TypstEditor;
};

// Writes the last text that typeset as a PDF, and opens the share sheet with it. It says it's exporting only while the
// PDF is written, which takes milliseconds, not while the share sheet is open.
const ExportButton: React.FunctionComponent<ExportButtonProps> = ({
  editor,
}) => {
  const palette = usePalette();
  const [status, setStatus] = useState<ExportStatus>("IDLE");
  const tap = useTapGesture(() => {
    if (status !== "IDLE") {
      return;
    }
    setStatus("EXPORTING");
    editor
      .exportPdf(PDF_FILE_NAME)
      .then((file) => {
        setStatus("SHARING");
        return Typst.share(file.path);
      })
      .catch((error: unknown) => {
        console.error(error);
      })
      .finally(() => {
        setStatus("IDLE");
      });
  });

  return (
    <View
      layout={{ height: 32, paddingHorizontal: 14, justifyContent: "center" }}
      style={{ background: palette.ACCENT, cornerRadius: 16 }}
      gestureRecognizers={tap}
    >
      <Text fontSize={14} fontWeight="semibold" color={palette.ON_ACCENT}>
        {status === "EXPORTING" ? "Exporting…" : "Export PDF"}
      </Text>
    </View>
  );
};

export default ExportButton;
