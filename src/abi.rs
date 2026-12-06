//! The C functions Swift and the JNI bridge call.
//!
//! A document lives as long as the editor it's typed in. Swift and Kotlin use each one from a single worker thread,
//! so nothing here locks: each function says what else may use the document during the call.

use std::ptr;
use std::slice;

use crate::document::Document;

/// A document being typed, with its last good layout. C sees it only through a pointer.
pub struct TypstDocument(Document);

/// A page rendered to pixels, which the caller frees with `typst_pixels_free`.
#[repr(C)]
pub struct TypstPixels {
    /// Premultiplied RGBA, row after row from the top, `width` times 4 bytes a row. Null when nothing was rendered.
    pub data: *mut u8,
    /// How many bytes `data` has: `width` times `height` times 4.
    pub length: usize,
    /// How many pixels wide the page is.
    pub width: u32,
    /// How many pixels high the page is.
    pub height: u32,
}

/// Bytes the caller frees with `typst_bytes_free`.
#[repr(C)]
pub struct TypstBytes {
    /// The bytes, or null when there are none.
    pub data: *mut u8,
    /// How many bytes `data` has.
    pub length: usize,
}

/// A page's size, in points.
#[repr(C)]
pub struct TypstSize {
    /// How wide the page is, in points.
    pub width: f64,
    /// How high the page is, in points.
    pub height: f64,
}

/// What went wrong in the last compile or PDF export.
#[repr(C)]
pub struct TypstFailure {
    /// The first error's message, in UTF-8, without a terminating NUL. It belongs to the document, and lasts until the
    /// next compile or PDF export, or until the document is destroyed.
    pub message: *const u8,
    /// How many bytes `message` has.
    pub message_length: usize,
    /// The line of the text the error is on, from 0, when `has_line` is true.
    pub line: usize,
    /// Whether the error points into the text. Some don't, such as one about the document as a whole.
    pub has_line: bool,
}

/// Creates a document with no text and no layout. Destroy it with `typst_document_destroy`.
#[unsafe(no_mangle)]
pub extern "C" fn typst_document_create() -> *mut TypstDocument {
    Box::into_raw(Box::new(TypstDocument(Document::new())))
}

/// Destroys a document.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and not be used again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_destroy(document: *mut TypstDocument) {
    // SAFETY: the caller promises the document came from `typst_document_create` and gives up its pointer.
    drop(unsafe { Box::from_raw(document) });
}

/// Typesets the `length` bytes of UTF-8 at `text`, and returns whether it worked. Typst parses again only what changed
/// since the last compile, and reuses what an edit leaves untouched. On errors, the last good layout stays, and
/// `typst_document_failure` says what went wrong. Bytes that aren't UTF-8 become replacement characters.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and nothing else may use it during the call. `text` must point
/// to `length` bytes, unless `length` is 0.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_compile(document: *mut TypstDocument, text: *const u8, length: usize) -> bool {
    // SAFETY: the caller promises a live document that only this call uses.
    let TypstDocument(document) = unsafe { &mut *document };
    // SAFETY: the caller promises `text` points to `length` bytes.
    let bytes = unsafe { slice_or_empty(text, length) };
    document.compile(&String::from_utf8_lossy(bytes))
}

/// Writes what went wrong in the last compile or PDF export to `failure`, and returns true, or returns false and leaves
/// `failure` alone if it worked, or if there's been neither.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and nothing may change it during the call. `failure` must point
/// to a `TypstFailure` this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_failure(document: *const TypstDocument, failure: *mut TypstFailure) -> bool {
    // SAFETY: the caller promises a live document that nothing changes during the call.
    let TypstDocument(document) = unsafe { &*document };
    let Some(found) = document.failure() else {
        return false;
    };
    let written = TypstFailure {
        message: found.message.as_ptr(),
        message_length: found.message.len(),
        line: found.line.unwrap_or(0),
        has_line: found.line.is_some(),
    };
    // SAFETY: the caller promises `failure` can be written.
    unsafe { failure.write(written) };
    true
}

/// How many pages the last good layout has: 0 before the first compile that works.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and nothing may change it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_page_count(document: *const TypstDocument) -> usize {
    // SAFETY: the caller promises a live document that nothing changes during the call.
    let TypstDocument(document) = unsafe { &*document };
    document.page_count()
}

/// The size of the page at `index`, from 0, of the last good layout, in points, or 0 by 0 past the last page.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and nothing may change it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_page_size(document: *const TypstDocument, index: usize) -> TypstSize {
    // SAFETY: the caller promises a live document that nothing changes during the call.
    let TypstDocument(document) = unsafe { &*document };
    let (width, height) = document.page_size(index).unwrap_or((0.0, 0.0));
    TypstSize { width, height }
}

/// Renders the page at `index`, from 0, of the last good layout, `pixels_per_point` pixels to a point. A page too big
/// to render at that scale with about 16 million pixels is rendered at the scale that fits. Past the last page, or before
/// the first compile that works, nothing is rendered and the pixels are null.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and nothing may change it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_render(
    document: *const TypstDocument,
    index: usize,
    pixels_per_point: f32,
) -> TypstPixels {
    // SAFETY: the caller promises a live document that nothing changes during the call.
    let TypstDocument(document) = unsafe { &*document };
    let Some(pixmap) = document.render(index, pixels_per_point) else {
        return TypstPixels {
            data: ptr::null_mut(),
            length: 0,
            width: 0,
            height: 0,
        };
    };
    let (width, height) = (pixmap.width(), pixmap.height());
    let (data, length) = leak(pixmap.take());
    TypstPixels {
        data,
        length,
        width,
        height,
    }
}

/// Frees pixels from `typst_document_render`. Null pixels are left alone.
///
/// # Safety
///
/// `pixels` must come from `typst_document_render`, as it returned them, and not be used again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_pixels_free(pixels: TypstPixels) {
    // SAFETY: the caller promises the pixels are as `typst_document_render` returned them, and gives them up.
    unsafe { free(pixels.data, pixels.length) };
}

/// The last good layout as a PDF. Before the first compile that works, or if the export fails, the bytes are null,
/// and after a failure `typst_document_failure` says what went wrong.
///
/// # Safety
///
/// `document` must come from `typst_document_create`, and nothing else may use it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_document_pdf(document: *mut TypstDocument) -> TypstBytes {
    // SAFETY: the caller promises a live document that only this call uses.
    let TypstDocument(document) = unsafe { &mut *document };
    let Some(pdf) = document.pdf() else {
        return TypstBytes {
            data: ptr::null_mut(),
            length: 0,
        };
    };
    let (data, length) = leak(pdf);
    TypstBytes { data, length }
}

/// Frees bytes from `typst_document_pdf`. Null bytes are left alone.
///
/// # Safety
///
/// `bytes` must come from `typst_document_pdf`, as it returned them, and not be used again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn typst_bytes_free(bytes: TypstBytes) {
    // SAFETY: the caller promises the bytes are as `typst_document_pdf` returned them, and gives them up.
    unsafe { free(bytes.data, bytes.length) };
}

/// Hands `bytes` over to C, as a pointer and a length that `free` takes back.
fn leak(bytes: Vec<u8>) -> (*mut u8, usize) {
    let length = bytes.len();
    (Box::into_raw(bytes.into_boxed_slice()).cast::<u8>(), length)
}

/// Takes back bytes `leak` handed over, and frees them.
///
/// # Safety
///
/// `data` and `length` must be as `leak` returned them, or `data` null.
unsafe fn free(data: *mut u8, length: usize) {
    if data.is_null() {
        return;
    }
    // SAFETY: the caller promises `leak` boxed these `length` bytes at `data`.
    drop(unsafe { Box::from_raw(ptr::slice_from_raw_parts_mut(data, length)) });
}

/// `length` bytes at `data`, or none when `length` is 0, in which case `data` may be null.
///
/// # Safety
///
/// `data` must point to `length` bytes, unless `length` is 0.
unsafe fn slice_or_empty<'a>(data: *const u8, length: usize) -> &'a [u8] {
    if length == 0 {
        return &[];
    }
    // SAFETY: the caller promises `length` bytes at `data`, which isn't null since `length` isn't 0.
    unsafe { slice::from_raw_parts(data, length) }
}
