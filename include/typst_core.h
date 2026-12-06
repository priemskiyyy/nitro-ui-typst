// The C ABI of typst_core, the Rust crate at the root of this repository. src/abi.rs documents each function, and its
// doc comments are the contract: keep the two in step.

#ifndef TYPST_CORE_H
#define TYPST_CORE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

// The Swift module that imports this header builds with C++ interoperability, and the JNI bridge is C++, both of which
// would otherwise expect C++-mangled names that Rust doesn't export.
#ifdef __cplusplus
extern "C" {
#endif

/// A document being typed, with its last good layout, opaque to C.
typedef struct TypstDocument TypstDocument;

/// A page rendered to pixels, which the caller frees with typst_pixels_free: premultiplied RGBA, row after row from
/// the top, `width` times 4 bytes a row, `length` bytes in all. `data` is null when nothing was rendered.
typedef struct TypstPixels {
  uint8_t *_Nullable data;
  size_t length;
  uint32_t width;
  uint32_t height;
} TypstPixels;

/// Bytes the caller frees with typst_bytes_free. `data` is null when there are none.
typedef struct TypstBytes {
  uint8_t *_Nullable data;
  size_t length;
} TypstBytes;

/// A page's size, in points.
typedef struct TypstSize {
  double width;
  double height;
} TypstSize;

/// What went wrong in the last compile or PDF export: the first error's message, `message_length` bytes of UTF-8
/// without a terminating NUL, which lasts until the next compile or PDF export or until the document is destroyed, and
/// the line of the text it's on, from 0, when `has_line` is true.
typedef struct TypstFailure {
  const uint8_t *_Nonnull message;
  size_t message_length;
  size_t line;
  bool has_line;
} TypstFailure;

/// Creates a document with no text and no layout. Destroy it with typst_document_destroy.
TypstDocument *_Nonnull typst_document_create(void);

/// Destroys a document. Don't use it afterwards.
void typst_document_destroy(TypstDocument *_Nonnull document);

/// Typesets the `length` bytes of UTF-8 at `text`, and returns whether it worked. On errors, the last good layout
/// stays, and typst_document_failure says what went wrong. Bytes that aren't UTF-8 become replacement characters.
/// Nothing else may use the document during the call.
bool typst_document_compile(TypstDocument *_Nonnull document, const uint8_t *_Nullable text, size_t length);

/// Writes what went wrong in the last compile or PDF export to `failure`, and returns true, or returns false and
/// leaves `failure` alone if it worked, or if there's been neither.
bool typst_document_failure(const TypstDocument *_Nonnull document, TypstFailure *_Nonnull failure);

/// How many pages the last good layout has: 0 before the first compile that works.
size_t typst_document_page_count(const TypstDocument *_Nonnull document);

/// The size of the page at `index`, from 0, of the last good layout, in points, or 0 by 0 past the last page.
TypstSize typst_document_page_size(const TypstDocument *_Nonnull document, size_t index);

/// Renders the page at `index`, from 0, of the last good layout, `pixels_per_point` pixels to a point. A page too big
/// to render at that scale with about 16 million pixels is rendered at the scale that fits. Past the last page, or before
/// the first compile that works, nothing is rendered and the pixels are null.
TypstPixels typst_document_render(const TypstDocument *_Nonnull document, size_t index, float pixels_per_point);

/// Frees pixels from typst_document_render, as it returned them. Null pixels are left alone.
void typst_pixels_free(TypstPixels pixels);

/// The last good layout as a PDF. Before the first compile that works, or if the export fails, the bytes are null,
/// and after a failure typst_document_failure says what went wrong. Nothing else may use the document during the call.
TypstBytes typst_document_pdf(TypstDocument *_Nonnull document);

/// Frees bytes from typst_document_pdf, as it returned them. Null bytes are left alone.
void typst_bytes_free(TypstBytes bytes);

#ifdef __cplusplus
}
#endif

#endif
