//! One document being typed: its text, the fonts bundled with the library, and its last good layout.

use std::panic::{self, AssertUnwindSafe};
use std::sync::LazyLock;

use tiny_skia::Pixmap;
use typst::diag::{FileError, FileResult, SourceDiagnostic};
use typst::foundations::{Bytes, Datetime, Duration, Element, Recipe, Selector, Styles, Transformation};
use typst::math::EquationElem;
use typst::syntax::{FileId, Source, Span};
use typst::text::{Font, FontBook, FontFamily, FontList, RawElem, TextElem};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World, WorldExt};
use typst_layout::PagedDocument;
use typst_pdf::PdfOptions;
use typst_render::RenderOptions;

/// Libertinus, under the OFL like every font here: the serif Typst sets text in by default, its maths font and its
/// monospace. Typst asks for New Computer Modern Math and DejaVu Sans Mono by default, which aren't under the OFL, so
/// equations and raw text are told to use Libertinus's instead.
static FONTS: [&[u8]; 6] = [
    include_bytes!("../fonts/LibertinusSerif-Regular.otf"),
    include_bytes!("../fonts/LibertinusSerif-Italic.otf"),
    include_bytes!("../fonts/LibertinusSerif-Bold.otf"),
    include_bytes!("../fonts/LibertinusSerif-BoldItalic.otf"),
    include_bytes!("../fonts/LibertinusMath-Regular.otf"),
    include_bytes!("../fonts/LibertinusMono-Regular.otf"),
];

/// About the most pixels a page is rendered with: 64 MB of them. A document can ask for a page metres long, and
/// rendering it at the scale asked would take more memory than a phone has, so such a page is rendered smaller instead.
const MAX_PIXELS: f64 = 16_000_000.0;

/// The standard library and the fonts, parsed once for every document in the process.
static SHARED: LazyLock<Shared> = LazyLock::new(Shared::new);

struct Shared {
    library: LazyHash<Library>,
    book: LazyHash<FontBook>,
    fonts: Vec<Font>,
}

impl Shared {
    fn new() -> Self {
        let fonts: Vec<Font> = FONTS
            .iter()
            .filter_map(|data| Font::new(Bytes::new(*data), 0))
            .collect();
        let mut library = Library::default();
        library
            .styles
            .push(font_rule(Element::of::<EquationElem>(), "Libertinus Math"));
        library
            .styles
            .push(font_rule(Element::of::<RawElem>(), "Libertinus Mono"));
        Self {
            library: LazyHash::new(library),
            book: LazyHash::new(FontBook::from_fonts(&fonts)),
            fonts,
        }
    }
}

/// `show element: set text(font: family)`, as a document would write it, but under every document.
fn font_rule(element: Element, family: &str) -> Recipe {
    let mut styles = Styles::new();
    styles.set(TextElem::font, FontList(vec![FontFamily::new(family)]));
    Recipe::new(
        Some(Selector::Elem(element, None)),
        Transformation::Style(styles),
        Span::detached(),
    )
}

/// What went wrong in a compile or a PDF export: its first error, and the line it's on, from 0, when it points into
/// the text.
pub struct Failure {
    pub message: String,
    pub line: Option<usize>,
}

/// One document being typed, its last good layout, and what went wrong last, if anything did.
pub struct Document {
    source: Source,
    layout: Option<PagedDocument>,
    failure: Option<Failure>,
}

impl Document {
    pub fn new() -> Self {
        Self {
            source: Source::detached(String::new()),
            layout: None,
            failure: None,
        }
    }

    /// Typesets `text`, and returns whether it worked. Typst parses again only what changed, and its cache keeps the
    /// work an edit leaves untouched. On errors, the last good layout stays.
    pub fn compile(&mut self, text: &str) -> bool {
        self.source.replace(text);
        let compiled = catching(|| typst::compile::<PagedDocument>(&*self).output);
        // The cache keeps what the last ten compiles used, as Typst's own watcher does, so it stops growing while
        // someone types.
        typst::comemo::evict(10);
        match compiled {
            Ok(Ok(layout)) => {
                self.layout = Some(layout);
                self.failure = None;
                true
            }
            Ok(Err(errors)) => {
                self.failure = Some(self.failure_from(&errors));
                false
            }
            Err(message) => {
                self.failure = Some(Failure { message, line: None });
                false
            }
        }
    }

    /// What went wrong in the last compile or PDF export, if anything did.
    pub fn failure(&self) -> Option<&Failure> {
        self.failure.as_ref()
    }

    /// How many pages the last good layout has: none before the first.
    pub fn page_count(&self) -> usize {
        self.layout.as_ref().map_or(0, |layout| layout.pages().len())
    }

    /// The size of the page at `index` of the last good layout, in points.
    pub fn page_size(&self, index: usize) -> Option<(f64, f64)> {
        let page = self.layout.as_ref()?.pages().get(index)?;
        let size = page.frame.size();
        Some((size.x.to_pt(), size.y.to_pt()))
    }

    /// The page at `index` of the last good layout, `pixels_per_point` pixels to a point, or fewer for a page too big
    /// for that, as premultiplied RGBA. Nothing past the last page, or if Typst fails.
    pub fn render(&self, index: usize, pixels_per_point: f32) -> Option<Pixmap> {
        let page = self.layout.as_ref()?.pages().get(index)?;
        let size = page.frame.size();
        // A side with no length counts as a point long, as it still renders a pixel across, so even a page with no
        // width or no height gets a scale that fits.
        let area = size.x.to_pt().max(1.0) * size.y.to_pt().max(1.0);
        let largest = (MAX_PIXELS / area).sqrt();
        let options = RenderOptions {
            pixel_per_pt: f64::from(pixels_per_point).min(largest).into(),
            render_bleed: false,
        };
        catching(|| typst_render::render(page, &options)).ok()
    }

    /// The last good layout as a PDF. Nothing before the first, or if the export fails, which `failure` then says why.
    pub fn pdf(&mut self) -> Option<Vec<u8>> {
        let layout = self.layout.as_ref()?;
        let exported = catching(|| typst_pdf::pdf(layout, &PdfOptions::default()));
        match exported {
            Ok(Ok(pdf)) => {
                self.failure = None;
                Some(pdf)
            }
            Ok(Err(errors)) => {
                self.failure = Some(self.failure_from(&errors));
                None
            }
            Err(message) => {
                self.failure = Some(Failure { message, line: None });
                None
            }
        }
    }

    fn failure_from(&self, errors: &[SourceDiagnostic]) -> Failure {
        let Some(first) = errors.first() else {
            return Failure {
                message: "Typst failed without saying why.".into(),
                line: None,
            };
        };
        let line = self
            .range(first.span)
            .and_then(|range| self.source.lines().byte_to_line(range.start));
        Failure {
            message: first.message.to_string(),
            line,
        }
    }
}

/// Runs `work`, and turns a panic into its message. Typst panics only on its own bugs, and someone typing shouldn't
/// lose their text to one.
fn catching<T>(work: impl FnOnce() -> T) -> Result<T, String> {
    panic::catch_unwind(AssertUnwindSafe(work)).map_err(|payload| {
        let reason = payload
            .downcast_ref::<&str>()
            .map(|reason| (*reason).to_owned())
            .or_else(|| payload.downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "for no reason it gave".into());
        format!("Typst crashed: {reason}")
    })
}

impl World for Document {
    fn library(&self) -> &LazyHash<Library> {
        &SHARED.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        &SHARED.book
    }

    fn main(&self) -> FileId {
        self.source.id()
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.source.id() {
            return Ok(self.source.clone());
        }
        Err(FileError::AccessDenied)
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        if id == self.source.id() {
            return Ok(Bytes::from_string(self.source.clone()));
        }
        Err(FileError::AccessDenied)
    }

    fn font(&self, index: usize) -> Option<Font> {
        SHARED.fonts.get(index).cloned()
    }

    // The local date would take a time-zone crate, and a document typed here has no need for it: datetime.today() is
    // an error that says so.
    fn today(&self, _offset: Option<Duration>) -> Option<Datetime> {
        None
    }
}
