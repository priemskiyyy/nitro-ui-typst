# nitro-ui-typst

Type [Typst](https://typst.app) on a phone and the page typesets below as you type: headings, maths, tables. Typst, the typesetter written in Rust, runs inside a [NitroUI](https://nitro-ui.com) app on a thread of its own, with no internet, and Export PDF hands a real PDF to the share sheet.

> [!WARNING]
> An experiment, not meant for apps in production. It's for NitroUI 0.3 on iOS and Android, and NitroUI itself is in alpha.

<img alt="The demo app on an iPhone simulator and an Android emulator. Under a top bar with a timing chip and an Export PDF button, chips pick a sample: Paper, Maths, Chart or Invoice. The top half of each screen is a monospaced editor with Typst markup, and the bottom half the page typeset from it on white paper. On the iPhone, the paper: a teal title banner, justified text, numbered teal headings, the quadratic formula set in Libertinus Math, and a table of planets with a teal header. On Android, the chart: a bar chart of coffees for each day of the week, drawn from a list of numbers at the top of the editor, the busiest day darker than the rest. The chips read 3.1 ms + 1.8 ms for the iPhone's first typeset and 1.0 ms + 1.8 ms for the chart." src="docs/typst.png">

## Using it

It isn't on npm, as it's an experiment. To try it in an app, pack it from this repo, which builds the Rust library for iOS and Android first and needs the tools under [Build and test](#build-and-test), then add the tarball:

```sh
git clone https://github.com/priemskiyyy/nitro-ui-typst
cd nitro-ui-typst/package && npm pack
cd <your app> && pnpm add <path to>/nitro-ui-typst/package/nitro-ui-typst-0.1.0.tgz
```

Then run `nitro-ui prepare` (an app made with `create-nitro-ui` runs it on `pnpm install`) and rebuild the app. The tarball carries the Rust library built for iOS 16 and later, on devices and on simulators on Apple silicon and Intel Macs, and for Android 8 and later, on arm64 phones and emulators and on x86_64 emulators, so the app itself needs no Rust.

```tsx
import { Typst, useTypstEditor, useTypstValue } from "nitro-ui-typst";

// The document, for the component's life, drawn 360 points wide.
const editor = useTypstEditor({ initialText: "= Hello", width: 360 });

<TextInput
  ref={(input) => {
    if (input !== null) {
      Typst.setUpEditor(input); // a monospaced font, and no autocorrect or smart quotes
    }
  }}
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

// { message, line } while the text has errors, and a callback for each change, for a haptic or a log.
const failure = useTypstValue(editor.failure, (next) =>
  console.log(next?.message ?? "Typesets again")
);
editor.pageIndex.set(1); // draws the second page

// A key above the keyboard, for a character it keeps a layer away: typed at the input's cursor, like a keystroke.
Typst.insertText(input, "$");

const pdf = await editor.exportPdf("Notes.pdf");
await Typst.share(pdf.path);
```

The editor's inputs, `text`, `width` and `pageIndex`, are values to set, like Reanimated's shared values: setting one typesets the document without re-rendering anything. What comes back, `page`, `failure` and `timings`, are values a component reads with `useTypstValue`, each on its own, so a new page re-renders the page view and a new error the error banner, and the screen around them doesn't render at all while someone types. Outside React, `createTypstEditor` makes the same editor, and `Typst.createDocument()` gives the document itself, whose `typeset` resolves with what Typst reported.

- **What's typeset.** One text, with nothing around it. Typst can't read other files, images or packages, so `#image`, `#include`, `#read` and `#import` fail with "failed to load file (access denied)", and `datetime.today()` with an error that there's no date.
- **Fonts.** Libertinus Serif, in four styles, Libertinus Math and Libertinus Mono, bundled with the library: 1.8 MB, under the OFL. Equations are set in Libertinus Math and raw text in Libertinus Mono, as Typst's own defaults aren't under the OFL. A font that isn't there falls back to Libertinus Serif.
- **Errors.** While the text has errors, `failure` has the first one and its line, from 0, and the page and the PDF stay as the last text that typeset left them. `failure` also says when `pageIndex` isn't a whole number from 0, or `width` isn't finite, until one that is comes.
- **Pages.** One page is drawn at a time, the one `pageIndex` asks for, or the last if the document has fewer. A page is drawn at the width asked for, at the screen's scale, so the image is never scaled. A page so big that it would take more than 16 million pixels, 64 MB, is drawn with fewer.
- **The editor.** `Typst.setUpEditor` gives a multiline `TextInput` a monospaced font and turns off autocorrect, capital letters, smart quotes and smart dashes, each of which would change Typst's syntax. Its text takes the colour of the phone's light or dark appearance, which NitroUI 0.3 leaves black on Android. `Typst.insertText` types into it as the keyboard would, at the cursor and in place of what's selected, so `onTextChanged` reports it like a keystroke: it's what a bar of Typst's symbols needs, as NitroUI's input can set its text but not where its cursor goes.
- **The PDF** is written to a `typst` folder in the app's temporary folder (the cache on Android), and `Typst.share` opens the share sheet for it. It's the last layout that typeset, written after the typesets already asked for.
- **Android** shares the PDF through a FileProvider, and NitroUI doesn't merge a module's manifest, so the app declares it in `android/app/src/main/AndroidManifest.xml`, inside `<application>`:

  ```xml
  <provider android:name="androidx.core.content.FileProvider" android:authorities="${applicationId}.typst" android:exported="false" android:grantUriPermissions="true">
    <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/typst_files" />
  </provider>
  ```

  with the folder it shares in `android/app/src/main/res/xml/typst_files.xml`:

  ```xml
  <paths>
    <cache-path name="typst" path="typst/" />
  </paths>
  ```

## How it works

- **A thread for each document.** Typst never runs on the main thread or JavaScript's. Each document has a thread of its own with an 8 MB stack, as Typst's command line gets on a desktop, since Typst recurses deeply through nested markup. Typesets and exports run on it one at a time, in the order they're asked for, and resolve on the main thread.
- **Dropping instead of debouncing.** Each keystroke asks for a typeset at once. A typeset still waiting when a newer one comes is dropped and resolves as `SUPERSEDED`, so typing faster than Typst never builds a queue, and a pause in typing is never added on top of Typst's own time, as a timer's debounce would. A keystroke takes about 1 ms on an iPhone 17 and 17 ms on a Galaxy A14, a low-end phone, so most never wait at all.
- **Incremental compiles.** The document keeps one Typst `Source`. Each typeset replaces its text, Typst parses again only the part that changed, and its memoization reuses the layout of everything an edit didn't touch. Its cache keeps what the last ten compiles used, as Typst's own watcher does, so it stops growing while someone types.
- **Drawing the page.** Typst draws a page with tiny-skia into premultiplied RGBA. On iOS that memory becomes a `CGImage` without a copy, and is freed when the image goes. A bitmap on Android can't draw from memory it doesn't own, so the pixels are copied into one once, then freed. Either way the page reaches NitroUI's `Image` as an image object, never as a file or a URL, which `ImageLoader` would need.
- **Panics.** Typst panics only on its own bugs, and someone typing shouldn't lose their text to one, so a panic becomes an error on the page instead.
- **Built for size.** The library is built at `opt-level = "s"` with link-time optimisation: 4 MB less code than for speed, and on the simulator it typesets and draws no slower. It still adds about 28 MB to an app, as [Size](#size) says.
- **Reading values.** `useTypstValue` reads a value with `useSyncExternalStore`, so React never renders a torn value, and calls `onChange` from a listener of its own, through `useEffectEvent`, so the callback is always the latest without subscribing again. A listener that throws doesn't keep the others from hearing of a change: its error is thrown again in a microtask.

## On Android

The same Rust core, built as a static library for each ABI and linked into NitroUI's runtime, under the same TypeScript spec. Kotlin does what Swift does on iOS, and where Android works differently:

- **Through JNI.** Kotlin calls the core through a small JNI bridge. Text crosses as UTF-8 bytes, because JNI's own strings are in a modified UTF-8 that would mangle emoji.
- **The thread** is an executor with one thread, which ends once it's idle for 30 seconds, so a document JavaScript lets go of leaves no thread behind.
- **Sizes.** `width` is in points on both platforms, which Android calls density-independent pixels, and the page is drawn at the screen's density.
- **Sharing** goes through the app's FileProvider and the system's chooser. It shows the PDF's name, but not the thumbnail iOS's share sheet shows.
- **No internet.** The demo's Release build has no `INTERNET` permission at all; only its debug build has it, for the dev server.

## The demo

- The editor fills the top half and the page the bottom half, both shrinking above the keyboard.
- Four samples are a tap away: a paper, with numbered headings, justified text, the quadratic formula and a table of planets; maths, from Euler's identity to Maxwell's equations; a bar chart of coffees, drawn from a list of numbers; and an invoice that adds itself up. Change a number in the chart or the invoice and the page follows, as Typst is a programming language too. Each sample keeps what's typed in it while another is shown.
- While the keyboard is up, a bar above it has the characters Typst's markup leans on most, `# $ _ ^ * = ( ) [ ] /`, which a phone's keyboard keeps a layer or two away. Each types where the cursor is.
- The pages' colours are flat: Typst takes about ten times as long to draw a gradient, and a page is drawn after every keystroke.
- A tap on the page hides the keyboard, so the page gets its room back. On iOS, so does dragging the editor's text down into the keyboard.
- It follows the phone's light or dark appearance: the desk, the editor and the chips go dark, and the page stays white paper, as it prints.
- While the text has errors, a banner over the page says what's wrong and on which line, and the page stays as it was.
- A document with more than one page gets a switcher over the page.
- The chip in the top bar shows how long the last typeset took: Typst's compile, then drawing the page. Tapping it runs the benchmark below, and **Export PDF** writes the PDF and opens the share sheet.
- The demo stays in portrait, as the editor and the page share the screen, one above the other.

## Numbers

Measured in Release builds on 2026-12-07, with nothing else building or running. Tapping the timing chip runs the benchmark: the paper sample typeset once in a new document, then 73 keystrokes typed into it, each typeset and drawn before the next, then 10 PDF exports. On the Galaxy, three runs from fresh launches agreed to within 0.1 ms, and the first compile at launch is the median of ten cold launches. On the iPhone, five runs from fresh launches gave the same medians, and the first compile at launch is the median of those five; a timer started each 3 seconds after launch, in a build that differed only in that, as nothing on the Mac can tap an iPhone.

|                                                           |    iPhone 17 |  Galaxy A14 |
| --------------------------------------------------------- | -----------: | ----------: |
| First compile, at launch                                  |       7.9 ms |       28 ms |
| A keystroke: compile + draw, median                       | 0.3 + 0.8 ms | 4.2 + 11 ms |
| A keystroke, until the page is back in JavaScript, median |       1.1 ms |       17 ms |
| PDF export, median                                        |       0.3 ms |      2.7 ms |

On both phones drawing takes most of a keystroke, about 2.6 times Typst's compile: the page is drawn at the screen's density, 1,080 pixels wide on the Galaxy, and tiny-skia draws it on the CPU. The iPhone is about 14 times faster at both. On the Galaxy the first launch after installing took 55 ms to compile, with nothing in the file cache yet. The first PDF export after a launch takes about 7 ms on the Galaxy and 1.7 ms on the iPhone.

### Size

Typst adds 27.7 MB to the iPhone app and 29.4 MB to the Android one, which stores its native libraries uncompressed. Compressed, as the stores send them, that's about 12.6 MB and 13 MB to download. Measured against the same demo in Release, for arm64, with the module taken out and a blank screen in place of the editor.

Nearly all of it is Typst itself: in the iOS library, 13 MB of code and 10 MB of data it carries. The fonts are 1.8 MB of that data, and most of the rest is Unicode's data for breaking lines in every script, syntax highlighting for raw text, hyphenation patterns and bibliography styles. The demo's JavaScript, with the module's and zod, is 180 kB of Hermes bytecode, and the module's Kotlin 15 kB of the Android app's code.

## What's here

| Path             |                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/`, `tests/` | The Rust crate: a document as it's typed (`document.rs`) and its C functions (`abi.rs`), tested through those functions.                                                             |
| `include/`       | The C header and module map that Swift imports as `TypstCore`.                                                                                                                       |
| `fonts/`         | The Libertinus fonts the library bundles, and their licence.                                                                                                                         |
| `package/`       | The Nitro module: its TypeScript spec and editor (`src/`), the Swift (`ios/`) and the Kotlin and JNI (`android/`) that implement it, and `Package.swift`.                            |
| `example/`       | The demo app, with its iOS and Android projects, and the module's tests, which run inside it (`__tests__/`).                                                                         |
| `scripts/`       | `build-ios.sh` builds the crate into `package/Frameworks/TypstCore.xcframework`, `build-android.sh` into `package/android/libs`, and `third-party-notices.mjs` lists what they link. |

## Build and test

Rust from [rustup](https://rustup.rs), Node 24, pnpm 10, [Bun](https://bun.sh) 1.4 (NitroUI's CLI runs on it), and Xcode for iOS, or JDK 17 and the Android SDK with its NDK, as Android Studio installs them, for Android.

```sh
rustup target add aarch64-apple-ios aarch64-apple-ios-sim x86_64-apple-ios
cargo test                     # the typesetter, through its C functions
cargo clippy --all-targets -- -D warnings
scripts/build-ios.sh           # the xcframework the module links
pnpm install                   # also generates the module's bindings, with nitro-ui prepare
pnpm typecheck && pnpm lint && pnpm format:check
cd example
pnpm start                     # serves the demo's JavaScript, in a terminal of its own
pnpm ios --device <UDID>       # builds the demo and opens it on that simulator
pnpm test --device <UDID>      # the module's tests, inside the demo on that simulator
pnpm device <team ID>          # a Release build on the iPhone connected by cable
```

And for Android:

```sh
rustup target add aarch64-linux-android x86_64-linux-android
scripts/build-android.sh       # the static libraries the module links
cd example
pnpm android --device <serial> --release   # builds the demo and opens it on that phone or emulator
pnpm test:android --device <serial>        # the module's tests, inside the demo
```

`xcrun simctl list devices` lists simulators with their UDIDs, `adb devices` phones and emulators with their serials, and the team ID is in Xcode under Settings, Accounts. `npm pack` in `package/` builds the xcframework and the Android libraries first, then packs what an app installs. After changing Cargo.lock, `node scripts/third-party-notices.mjs` writes the package's notices again.

## License

MIT. Typst is Apache-2.0, the Libertinus fonts are under the SIL Open Font License, and NitroUI is MIT. The package's `THIRD-PARTY-NOTICES.md` has every crate the library links, and its licence.
