import type { Image } from "nitro-ui-renderer/hybrids";

/** A page of a document, drawn for the screen. */
export type Page = {
  /** The page, drawn at the editor's width, at the screen's scale. */
  image: Image;
  /** Which page it is, from 0. */
  index: number;
  /** How many pages the document has. */
  count: number;
  /** The page's own size, in points. Show the image `width` wide and `width * height / this width` high. */
  width: number;
  height: number;
};
