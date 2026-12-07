import type React from "react";
import { type TextInputRef, View } from "nitro-ui-renderer";

import SymbolKey from "components/SymbolKey";
import { GUTTER } from "constants/LAYOUT";
import { SYMBOLS } from "constants/SYMBOLS";

type SymbolBarProps = {
  inputRef: React.RefObject<TextInputRef | null>;
};

// Above the keyboard while it's up, with the characters Typst's markup leans on most.
const SymbolBar: React.FunctionComponent<SymbolBarProps> = ({ inputRef }) => (
  <View
    layout={{
      flexDirection: "row",
      gap: 5,
      paddingHorizontal: GUTTER / 2,
      paddingVertical: 6,
    }}
  >
    {SYMBOLS.map((symbol) => (
      <SymbolKey key={symbol} symbol={symbol} inputRef={inputRef} />
    ))}
  </View>
);

export default SymbolBar;
