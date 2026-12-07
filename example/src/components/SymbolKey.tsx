import type React from "react";
import { Text, type TextInputRef, View } from "nitro-ui-renderer";
import { Typst } from "nitro-ui-typst";

import { KEY_SHADOW } from "constants/LAYOUT";
import { usePalette } from "hooks/usePalette";
import { useTapGesture } from "hooks/useTapGesture";

type SymbolKeyProps = {
  symbol: string;
  inputRef: React.RefObject<TextInputRef | null>;
};

// Types its symbol where the cursor is, as the keyboard would, so the editor hears of it as a keystroke.
const SymbolKey: React.FunctionComponent<SymbolKeyProps> = ({
  symbol,
  inputRef,
}) => {
  const palette = usePalette();
  const tap = useTapGesture(() => {
    const input = inputRef.current;
    if (input === null) {
      return;
    }
    Typst.insertText(input, symbol);
  });

  return (
    <View
      layout={{
        flex: 1,
        height: 38,
        alignItems: "center",
        justifyContent: "center",
      }}
      style={{
        background: palette.EDITOR,
        cornerRadius: 8,
        boxShadow: KEY_SHADOW,
      }}
      gestureRecognizers={tap}
    >
      <Text fontSize={18} fontWeight="medium" color={palette.INK}>
        {symbol}
      </Text>
    </View>
  );
};

export default SymbolKey;
