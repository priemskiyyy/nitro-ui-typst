# nitro-ui-typst

Type [Typst](https://typst.app) in a [NitroUI](https://nitro-ui.com) app and the page typesets as you type: headings, maths, tables. Typst, the typesetter written in Rust, runs on a thread of its own, with no internet, and a PDF goes to the share sheet in one tap.

> [!WARNING]
> An experiment, not meant for apps in production. It's for NitroUI 0.3 on iOS and Android, and NitroUI itself is in alpha.

<img alt="The demo app on an iPhone simulator and an Android emulator: a Typst editor on the top half of each screen, and the page typeset from it on the bottom half. On the iPhone, a paper with a title banner, justified text, the quadratic formula and a table of planets; on Android, a bar chart drawn from a list of numbers in the editor." src="https://raw.githubusercontent.com/priemskiyyy/nitro-ui-typst/main/docs/typst.png">

## Using it

It isn't on npm, as it's an experiment. Pack it from [the repo](https://github.com/priemskiyyy/nitro-ui-typst) with `npm pack` in `package/`, which builds the Rust library for iOS and Android first, then add the tarball to an app with `pnpm add <path to the tarball>`.

Then run `nitro-ui prepare` (an app made with `create-nitro-ui` runs it on `pnpm install`) and rebuild the app. The tarball carries the Rust library built for iOS 16 and later, on devices and on simulators on Apple silicon and Intel Macs, and for Android 8 and later, on arm64 phones and emulators and on x86_64 emulators, so the app itself needs no Rust. On Android, the app declares a FileProvider for sharing the PDF, as the repo's README shows.

```tsx
import { Typst, useTypstEditor, useTypstValue } from "nitro-ui-typst";

const editor = useTypstEditor({ initialText: "= Hello", width: 360 });

<TextInput
  multiline
  defaultValue={editor.text.get()}
  onTextChanged={({ text }) => editor.text.set(text)}
/>;

// In the component that shows the page, so typing re-renders only it.
const page = useTypstValue(editor.page);
<Image
  image={page.image}
  layout={{ width: 360, height: (360 * page.height) / page.width }}
/>;

const pdf = await editor.exportPdf("Notes.pdf");
await Typst.share(pdf.path);
```

The [repository](https://github.com/priemskiyyy/nitro-ui-typst) has the whole API, how it works, the numbers from two phones, and the demo app.

## License

MIT. The prebuilt libraries link Typst and the crates it uses, and bundle the Libertinus fonts, under the licences in `THIRD-PARTY-NOTICES.md`.
