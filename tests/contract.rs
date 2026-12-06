//! The C ABI's contract, tested only through the functions Swift and the JNI bridge call.

use std::slice;

use typst_core::{
    TypstBytes, TypstDocument, TypstFailure, TypstPixels, typst_bytes_free, typst_document_compile,
    typst_document_create, typst_document_destroy, typst_document_failure, typst_document_page_count,
    typst_document_page_size, typst_document_pdf, typst_document_render, typst_pixels_free,
};

/// A5, in points, as Typst has it: 148 by 210 millimetres.
const A5: (f64, f64) = (419.527_56, 595.275_6);

/// A4, in points: the page Typst sets a document on unless it asks for another.
const A4: (f64, f64) = (595.275_6, 841.889_76);

/// A document that destroys itself, so a failing assertion doesn't leak it.
struct Document(*mut TypstDocument);

/// What a failed compile reported.
#[derive(Debug, PartialEq)]
struct Failure {
    message: String,
    line: Option<usize>,
}

/// A page rendered to pixels, freed when it's dropped.
struct Pixels(TypstPixels);

impl Document {
    fn new() -> Self {
        Self(typst_document_create())
    }

    fn compile(&mut self, text: &str) -> bool {
        self.compile_bytes(text.as_bytes())
    }

    fn compile_bytes(&mut self, bytes: &[u8]) -> bool {
        // SAFETY: the document is live and only this call uses it, and the pointer and length describe `bytes`.
        unsafe { typst_document_compile(self.0, bytes.as_ptr(), bytes.len()) }
    }

    fn failure(&self) -> Option<Failure> {
        let mut failure = TypstFailure {
            message: [].as_ptr(),
            message_length: 0,
            line: 0,
            has_line: false,
        };
        // SAFETY: the document is live and nothing changes it during the call, and `failure` can be written.
        let has_failed = unsafe { typst_document_failure(self.0, &raw mut failure) };
        if !has_failed {
            return None;
        }
        // SAFETY: the message lasts until the next compile, and the pointer and length describe it.
        let message = unsafe { slice::from_raw_parts(failure.message, failure.message_length) };
        Some(Failure {
            message: String::from_utf8(message.to_vec()).expect("the message is UTF-8"),
            line: failure.has_line.then_some(failure.line),
        })
    }

    fn page_count(&self) -> usize {
        // SAFETY: the document is live and nothing changes it during the call.
        unsafe { typst_document_page_count(self.0) }
    }

    fn page_size(&self, index: usize) -> (f64, f64) {
        // SAFETY: the document is live and nothing changes it during the call.
        let size = unsafe { typst_document_page_size(self.0, index) };
        (size.width, size.height)
    }

    fn render(&self, index: usize, pixels_per_point: f32) -> Pixels {
        // SAFETY: the document is live and nothing changes it during the call.
        Pixels(unsafe { typst_document_render(self.0, index, pixels_per_point) })
    }

    fn pdf(&mut self) -> Option<Vec<u8>> {
        // SAFETY: the document is live and only this call uses it.
        let bytes = unsafe { typst_document_pdf(self.0) };
        if bytes.data.is_null() {
            return None;
        }
        // SAFETY: the bytes are as `typst_document_pdf` returned them, until they're freed below.
        let pdf = unsafe { slice::from_raw_parts(bytes.data, bytes.length) }.to_vec();
        // SAFETY: the bytes are as `typst_document_pdf` returned them, and aren't used again.
        unsafe { typst_bytes_free(bytes) };
        Some(pdf)
    }
}

impl Drop for Document {
    fn drop(&mut self) {
        // SAFETY: the document came from `typst_document_create`, and this is its last use.
        unsafe { typst_document_destroy(self.0) };
    }
}

impl Pixels {
    fn is_empty(&self) -> bool {
        self.0.data.is_null()
    }

    fn size(&self) -> (u32, u32) {
        (self.0.width, self.0.height)
    }

    fn bytes(&self) -> &[u8] {
        // SAFETY: the pixels are as `typst_document_render` returned them, and live until this is dropped.
        unsafe { slice::from_raw_parts(self.0.data, self.0.length) }
    }

    /// The red, green, blue and alpha of the pixel at `x`, `y`.
    fn at(&self, x: u32, y: u32) -> [u8; 4] {
        let start = ((y * self.0.width + x) * 4) as usize;
        self.bytes()[start..start + 4]
            .try_into()
            .expect("a pixel is four bytes")
    }
}

impl Drop for Pixels {
    fn drop(&mut self) {
        let pixels = TypstPixels { ..self.0 };
        // SAFETY: the pixels are as `typst_document_render` returned them, and this is their last use.
        unsafe { typst_pixels_free(pixels) };
    }
}

fn assert_size(actual: (f64, f64), expected: (f64, f64)) {
    assert!(
        (actual.0 - expected.0).abs() < 0.01 && (actual.1 - expected.1).abs() < 0.01,
        "{actual:?} isn't {expected:?}"
    );
}

/// Whether `haystack` has `needle` in it, as bytes.
fn contains(haystack: &[u8], needle: &str) -> bool {
    haystack.windows(needle.len()).any(|window| window == needle.as_bytes())
}

#[test]
fn nothing_is_laid_out_before_the_first_compile() {
    let mut document = Document::new();

    assert_eq!(document.page_count(), 0);
    assert_size(document.page_size(0), (0.0, 0.0));
    assert!(document.render(0, 1.0).is_empty());
    assert_eq!(document.pdf(), None);
    assert_eq!(document.failure(), None);
}

#[test]
fn an_empty_text_typesets_one_blank_a4_page() {
    let mut document = Document::new();

    assert!(document.compile(""));

    assert_eq!(document.page_count(), 1);
    assert_size(document.page_size(0), A4);
    assert_eq!(document.failure(), None);
}

#[test]
fn an_empty_text_can_come_as_a_null_pointer() {
    let document = Document::new();

    // SAFETY: the document is live and only this call uses it, and with a length of 0 the text may be null, as Swift
    // passes an empty string.
    let has_typeset = unsafe { typst_document_compile(document.0, std::ptr::null(), 0) };

    assert!(has_typeset);
    assert_eq!(document.page_count(), 1);
}

#[test]
fn a_document_gets_the_paper_it_asks_for() {
    let mut document = Document::new();

    assert!(document.compile("#set page(paper: \"a5\")\nHello"));

    assert_size(document.page_size(0), A5);
}

#[test]
fn each_page_break_starts_another_page() {
    let mut document = Document::new();

    assert!(document.compile("One #pagebreak() Two #pagebreak() Three"));

    assert_eq!(document.page_count(), 3);
    assert_size(document.page_size(2), A4);
    assert_size(document.page_size(3), (0.0, 0.0));
}

#[test]
fn an_error_says_what_went_wrong_and_on_which_line() {
    let mut document = Document::new();

    assert!(!document.compile("= A title\n\nSome text, then #nowhere."));

    assert_eq!(
        document.failure(),
        Some(Failure {
            message: "unknown variable: nowhere".into(),
            line: Some(2),
        })
    );
}

#[test]
fn an_error_keeps_the_last_good_layout() {
    let mut document = Document::new();
    assert!(document.compile("#set page(paper: \"a5\")\nOne #pagebreak() Two"));

    assert!(!document.compile("#set page(paper: \"a5\")\nOne #pagebreak() Two $"));

    assert_eq!(document.page_count(), 2);
    assert_size(document.page_size(1), A5);
    assert!(!document.render(1, 1.0).is_empty());
}

#[test]
fn a_compile_that_works_clears_the_last_error() {
    let mut document = Document::new();
    assert!(!document.compile("#nowhere"));

    assert!(document.compile("#here"));

    assert_eq!(document.failure(), None);
}

#[test]
fn the_date_is_an_error_that_says_so() {
    let mut document = Document::new();

    assert!(!document.compile("#datetime.today()"));

    let failure = document.failure().expect("asking for the date fails");
    assert!(failure.message.contains("date"), "{}", failure.message);
    assert_eq!(failure.line, Some(0));
}

#[test]
fn text_that_isnt_utf8_still_typesets() {
    let mut document = Document::new();

    assert!(!document.compile_bytes(b"#nowhere\xff"));

    let failure = document.failure().expect("the text around the stray byte is typeset");
    assert_eq!(failure.message, "unknown variable: nowhere");
}

#[test]
fn a_page_renders_at_the_scale_asked_for() {
    let mut document = Document::new();
    assert!(document.compile("#set page(paper: \"a5\")\nHello"));

    let pixels = document.render(0, 2.0);

    assert_eq!(pixels.size(), (839, 1191));
    assert_eq!(pixels.bytes().len(), 839 * 1191 * 4);
}

#[test]
fn a_rendered_page_is_white_with_its_text_in_black() {
    let mut document = Document::new();
    assert!(document.compile("#set page(margin: 0pt)\n#text(size: 40pt)[Typst]"));

    let pixels = document.render(0, 1.0);

    let (width, height) = pixels.size();
    assert_eq!(pixels.at(width - 1, height - 1), [255, 255, 255, 255]);
    let darkest = (0..40)
        .flat_map(|y| (0..120).map(move |x| (x, y)))
        .map(|(x, y)| pixels.at(x, y)[0])
        .min()
        .expect("the corner has pixels");
    // Antialiasing leaves even a stem's middle a shade off black.
    assert!(darkest < 8, "the darkest red is {darkest}");
}

#[test]
fn a_page_metres_across_renders_with_about_sixteen_million_pixels_at_most() {
    let mut document = Document::new();
    assert!(document.compile("#set page(width: 200cm, height: 100cm)\nBig"));

    let pixels = document.render(0, 3.0);

    let (width, height) = pixels.size();
    // Each side rounds to a whole pixel, which can take it a pixel past the limit.
    assert!(
        u64::from(width) * u64::from(height) <= 16_010_000,
        "{width} by {height}"
    );
    assert!(width.abs_diff(2 * height) <= 1, "{width} by {height}");
}

#[test]
fn a_page_with_no_width_or_no_height_renders_within_the_limit_at_any_scale() {
    // An empty page with no margins has no height, and one as wide as content with no width has no width. Swift and
    // Kotlin fit a page to the view's width, so for a page with no width they ask for an endless scale.
    for (text, size) in [
        ("#set page(width: 10pt, height: auto, margin: 0pt)", (10.0, 0.0)),
        (
            "#set page(width: auto, height: auto, margin: 0pt)\n#v(10pt)",
            (0.0, 10.0),
        ),
    ] {
        let mut document = Document::new();
        assert!(document.compile(text));
        assert_eq!(document.page_size(0), size);

        let pixels = document.render(0, f32::INFINITY);

        assert!(!pixels.is_empty(), "{text}");
        let (width, height) = pixels.size();
        assert!(
            u64::from(width) * u64::from(height) <= 16_010_000,
            "{text}: {width} by {height}"
        );
    }
}

#[test]
fn nothing_renders_past_the_last_page() {
    let mut document = Document::new();
    assert!(document.compile("Hello"));

    assert!(document.render(1, 1.0).is_empty());
}

#[test]
fn the_pdf_has_every_page_of_the_last_good_layout() {
    let mut document = Document::new();
    assert!(document.compile("One #pagebreak() Two #pagebreak() Three"));
    assert!(!document.compile("One #pagebreak() Two $"));

    let pdf = document.pdf().expect("a laid-out document exports");

    assert!(pdf.starts_with(b"%PDF-"));
    assert!(contains(&pdf, "/Type/Pages/Count 3"));
    assert!(contains(&pdf, "%%EOF"));
}

#[test]
fn a_pdf_export_that_works_clears_the_last_error() {
    let mut document = Document::new();
    assert!(document.compile("Hello"));
    assert!(!document.compile("#nowhere"));

    assert!(document.pdf().is_some());

    assert_eq!(document.failure(), None);
}

#[test]
fn text_is_set_in_libertinus_serif() {
    let mut document = Document::new();
    assert!(document.compile("Hello"));

    let pdf = document.pdf().expect("a laid-out document exports");

    assert!(contains(&pdf, "+LibertinusSerif-Regular"));
}

#[test]
fn equations_are_set_in_libertinus_math_alone() {
    let mut document = Document::new();
    assert!(document.compile("$ x^2 + y^2 = r^2 $"));

    let pdf = document.pdf().expect("a laid-out document exports");

    assert!(contains(&pdf, "+LibertinusMath-Regular"));
    assert!(!contains(&pdf, "+LibertinusSerif"));
}

#[test]
fn raw_text_is_set_in_libertinus_mono_alone() {
    let mut document = Document::new();
    assert!(document.compile("`let x = 1;`"));

    let pdf = document.pdf().expect("a laid-out document exports");

    assert!(contains(&pdf, "+LibertinusMono-Regular"));
    assert!(!contains(&pdf, "+LibertinusSerif"));
}

#[test]
fn freeing_null_pixels_and_bytes_does_nothing() {
    let pixels = TypstPixels {
        data: std::ptr::null_mut(),
        length: 0,
        width: 0,
        height: 0,
    };
    let bytes = TypstBytes {
        data: std::ptr::null_mut(),
        length: 0,
    };

    // SAFETY: null pixels and bytes are what render and pdf return when there's nothing.
    unsafe {
        typst_pixels_free(pixels);
        typst_bytes_free(bytes);
    }
}
