import { Android, type HybridObject, iOS } from "nitro-core";
import type { TextInput } from "nitro-ui-renderer/hybrids";

import type { TypstDocument } from "./TypstDocument.nitro";

/** Typst, the typesetter, on the phone: documents to typeset as they're typed, and what an app needs around them. */
@iOS({ language: "swift", implementation: { className: "HybridTypst" } })
@Android({ language: "kotlin", implementation: { className: "HybridTypst" } })
export declare class Typst extends HybridObject {
  /**
   * A document with no text yet, typeset on a thread of its own, away from the main thread and JavaScript. Its fonts
   * are Libertinus, bundled with the module, so it typesets without the internet.
   */
  static createDocument(): TypstDocument;

  /**
   * Makes a multiline `TextInput` fit for typing Typst: a monospaced font, and no autocorrection, capital letters,
   * smart quotes or smart dashes, each of which would change Typst's syntax as it's typed. Its text takes the colour of
   * the phone's light or dark appearance, on Android too, where NitroUI's input is black in both. On iOS, dragging the
   * text down past the top of the keyboard hides the keyboard, as in Notes.
   *
   * @throws If the input isn't multiline.
   */
  static setUpEditor(input: TextInput): void;

  /**
   * Opens the share sheet for the file at `path`, such as a PDF `TypstDocument.exportPdf` wrote, so it can be sent,
   * saved or printed. Resolves once the sheet is up on iOS, and once the system's chooser is asked for on Android.
   *
   * On Android, another app reads the file through the app's FileProvider, with the authority `<applicationId>.typst`,
   * which shares the `typst` folder of the cache that `exportPdf` writes to. NitroUI doesn't merge a module's manifest,
   * so the app declares it, as the README shows, and only files in that folder can be shared.
   *
   * @throws If there's no file at `path`, or on Android, if it's outside the folder the FileProvider shares.
   */
  static share(path: string): Promise<void>;
}

export * from "#nitro/Typst";
