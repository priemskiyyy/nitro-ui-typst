import type { ColorSchemeName } from "nitro-ui-renderer";

const LIGHT = {
  INK: "#1d1b26",
  INK_SOFT: "#6e6a7c",
  DESK: "#ecebe6",
  EDITOR: "#fbfaf7",
  PAPER: "#ffffff",
  ACCENT: "#239dad",
  ON_ACCENT: "#ffffff",
  ERROR: "#b3261e",
  ERROR_BACKGROUND: "#fbe9e7",
  CHIP: "#ffffffd9",
  CARD: "#ffffff",
  SCRIM: "#1d1b2699",
};

/**
 * The demo's colours in the phone's light and dark appearance. The page stays white paper in both, as it prints, and
 * the editor's text takes the system's colour for the appearance from `Typst.setUpEditor`, as a TextInput has no colour
 * prop.
 */
export const PALETTES = {
  light: LIGHT,
  dark: {
    INK: "#ecebf2",
    INK_SOFT: "#a19dae",
    DESK: "#141318",
    EDITOR: "#1f1e25",
    PAPER: "#ffffff",
    ACCENT: "#239dad",
    ON_ACCENT: "#ffffff",
    ERROR: "#ffdad6",
    ERROR_BACKGROUND: "#8c1d18",
    CHIP: "#2a2931d9",
    CARD: "#26252c",
    SCRIM: "#00000099",
  },
} satisfies Record<ColorSchemeName, typeof LIGHT>;
