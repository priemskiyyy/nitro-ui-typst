//! Typst on the phone: a document typeset as it's typed, rendered to pixels, and exported as a PDF.
//!
//! A [`TypstDocument`] holds the text being typed and its last good layout. The Swift and Kotlin modules create one
//! per editor, compile it on a worker thread each time the text changes, render the page on screen, and export a PDF
//! when asked, all through the C functions in [`abi`].

mod abi;
mod document;

pub use abi::*;
