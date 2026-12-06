#!/usr/bin/env node
// Writes package/THIRD-PARTY-NOTICES.md: every crate the iOS and Android libraries link, with its licence and the
// licence texts it ships, and the fonts they embed. The libraries carry their code, so the npm package has to carry
// their notices. Macros run only while building, so `cargo tree` leaves them and the crates only they use out. Each
// target the package has a library for is asked, as some crates are linked only for some. Run it after changing
// Cargo.lock or the fonts.

import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "package", "THIRD-PARTY-NOTICES.md");

const FONTS_VERSION = "7.051";
const FONTS = readdirSync(join(root, "fonts"))
  .filter((name) => name.endsWith(".otf"))
  .toSorted();

// Never coloured: CI asks cargo for colour, which wraps `cargo tree`'s (*) marks in escape codes, and the lines with
// them would no longer name a crate.
const cargo = (args) =>
  execFileSync("cargo", [...args, "--locked", "--color", "never"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 1 << 26,
  });

const targets = [
  "aarch64-apple-ios",
  "aarch64-apple-ios-sim",
  "x86_64-apple-ios",
  "aarch64-linux-android",
  "x86_64-linux-android",
];

const linked = new Set(
  targets.flatMap((target) =>
    cargo([
      "tree",
      "-e",
      "normal,no-proc-macro",
      "--target",
      target,
      "--prefix",
      "none",
      "--format",
      "{p}",
    ])
      .split("\n")
      .map((line) => line.replace(" (*)", "").trim())
      .filter((line) => line.length > 0 && !line.startsWith("typst_core "))
  )
);

const metadata = JSON.parse(cargo(["metadata", "--format-version", "1"]));

const isLicenceFile = (name) => /^(licen[cs]e|copying|notice)/i.test(name);

const crates = metadata.packages
  .filter((item) => linked.has(`${item.name} v${item.version}`))
  .toSorted(
    (first, second) =>
      first.name.localeCompare(second.name) ||
      first.version.localeCompare(second.version)
  )
  .map((item) => {
    const directory = dirname(item.manifest_path);
    return {
      name: item.name,
      version: item.version,
      licence: item.license ?? "see its repository",
      repository: item.repository ?? `https://crates.io/crates/${item.name}`,
      texts: readdirSync(directory)
        .filter(isLicenceFile)
        .toSorted()
        .map((file) => readFileSync(join(directory, file), "utf8").trim()),
    };
  });

if (crates.length !== linked.size) {
  throw new Error(
    `cargo tree lists ${String(linked.size)} crates, but cargo metadata has ${String(crates.length)}.`
  );
}

// A few crates ship no licence file. The Apache License's text is the same for every project,
// so theirs is the copy another crate ships.
const apache = crates
  .flatMap((crate) => crate.texts)
  .find((text) => text.includes("Version 2.0, January 2004"));
// 0BSD and CC0 ask for no notice, so a crate under either may ship no text and needs none here.
const needsNoNotice = (licence) => /\b(0BSD|CC0-1\.0)\b/.test(licence);
for (const crate of crates.filter(
  (item) => item.texts.length === 0 && !needsNoNotice(item.licence)
)) {
  if (apache === undefined || !crate.licence.includes("Apache-2.0")) {
    throw new Error(
      `No licence file in ${crate.name}. Add its text by hand before publishing.`
    );
  }
  crate.texts = [apache];
}

// Many crates ship the very same text, so each text is written once, with the crates it comes with.
const texts = new Map();
for (const crate of crates) {
  for (const text of crate.texts) {
    const users = texts.get(text) ?? [];
    users.push(`${crate.name} ${crate.version}`);
    texts.set(text, users);
  }
}
const numbers = new Map(
  [...texts.keys()].map((text, index) => [text, index + 1])
);

const rows = crates.map((crate) => {
  const references = crate.texts.map(
    (text) =>
      `[${String(numbers.get(text))}](#text-${String(numbers.get(text))})`
  );
  const text = references.length === 0 ? "none needed" : references.join(", ");
  return `| [${crate.name}](${crate.repository}) | ${crate.version} | ${crate.licence} | ${text} |`;
});

const sections = [...texts].map(([text, users]) =>
  [
    `### Text ${String(numbers.get(text))}`,
    "",
    `For ${users.join(", ")}.`,
    "",
    "```",
    text,
    "```",
  ].join("\n")
);

writeFileSync(
  output,
  [
    "# Third-party notices",
    "",
    "`Frameworks/TypstCore.xcframework` and the libraries in `android/libs` are built from this package's Rust code, link the crates below, and embed the fonts after them.",
    "`scripts/third-party-notices.mjs` writes this file from Cargo.lock.",
    "",
    "| Crate | Version | Licence | Text |",
    "| ----- | ------- | ------- | ---- |",
    ...rows,
    "",
    "## Fonts",
    "",
    `Libertinus ${FONTS_VERSION}, from https://github.com/alerque/libertinus, under the SIL Open Font License 1.1: ${FONTS.join(", ")}.`,
    "",
    "```",
    readFileSync(join(root, "fonts", "OFL.txt"), "utf8").trim(),
    "```",
    "",
    "## Licence texts",
    "",
    sections.join("\n\n"),
    "",
  ].join("\n")
);
console.log(
  `${String(crates.length)} crates and ${String(texts.size)} texts in ${output}`
);
