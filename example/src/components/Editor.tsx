import type React from "react";
import { TextInput, View } from "nitro-ui-renderer";
import { Typst, type TypstEditor } from "nitro-ui-typst";

import { GUTTER } from "constants/LAYOUT";
import { usePalette } from "hooks/usePalette";

type EditorProps = {
  editor: TypstEditor;
};

// Typing sets the editor's text without re-rendering anything here: the page comes back on its own. A new sample
// mounts a new editor, which starts from the editor's text.
const Editor: React.FunctionComponent<EditorProps> = ({ editor }) => {
  const palette = usePalette();

  return (
    <View
      layout={{ flex: 1, marginHorizontal: GUTTER, padding: 4 }}
      style={{ background: palette.EDITOR, cornerRadius: 12 }}
    >
      <TextInput
        ref={(input) => {
          if (input !== null) {
            Typst.setUpEditor(input);
          }
        }}
        multiline
        defaultValue={editor.text.get()}
        onTextChanged={(change) => {
          editor.text.set(change.text);
        }}
        layout={{ height: "100%" }}
      />
    </View>
  );
};

export default Editor;
