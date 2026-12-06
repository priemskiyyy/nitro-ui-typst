internal import CoreGraphics
internal import Foundation
internal import NitroModules
internal import TypstCore

/// A TypstCore document, destroyed with this object. Only the document's thread uses it, one call at a time.
final class TypstEngine {
  private let document = typst_document_create()

  deinit {
    typst_document_destroy(document)
  }

  /// Typesets `text`, and returns whether it worked. On errors, the last good layout stays.
  func compile(_ text: String) -> Bool {
    var text = text
    return text.withUTF8 { bytes in
      typst_document_compile(document, bytes.baseAddress, bytes.count)
    }
  }

  /// What went wrong in the last compile or PDF export, and the line of the text it's on, from 0, if it's on one.
  var failure: (message: String, line: Int?)? {
    let failure = UnsafeMutablePointer<TypstFailure>.allocate(capacity: 1)
    defer { failure.deallocate() }
    guard typst_document_failure(document, failure) else {
      return nil
    }
    let found = failure.pointee
    let message = String(decoding: UnsafeBufferPointer(start: found.message, count: found.message_length), as: UTF8.self)
    return (message, found.has_line ? found.line : nil)
  }

  /// How many pages the last good layout has: 0 before the first.
  var pageCount: Int {
    typst_document_page_count(document)
  }

  /// The size of the page at `index` of the last good layout, in points.
  func pageSize(at index: Int) -> CGSize {
    let size = typst_document_page_size(document, index)
    return CGSize(width: size.width, height: size.height)
  }

  /// The page at `index` of the last good layout, `pixelsPerPoint` pixels to a point, or fewer for a page too big for
  /// that. The image draws from the pixels Rust rendered, without a copy, and frees them once it's gone.
  func render(pageAt index: Int, pixelsPerPoint: Float) -> CGImage? {
    let pixels = typst_document_render(document, index, pixelsPerPoint)
    guard let data = pixels.data else {
      return nil
    }
    let owned = UnsafeMutablePointer<TypstPixels>.allocate(capacity: 1)
    owned.initialize(to: pixels)
    let provider = CGDataProvider(dataInfo: owned, data: data, size: pixels.length) { info, _, _ in
      guard let owned = info?.assumingMemoryBound(to: TypstPixels.self) else {
        return
      }
      typst_pixels_free(owned.pointee)
      owned.deallocate()
    }
    guard let provider else {
      typst_pixels_free(pixels)
      owned.deallocate()
      return nil
    }
    return CGImage(
      width: Int(pixels.width),
      height: Int(pixels.height),
      bitsPerComponent: 8,
      bitsPerPixel: 32,
      bytesPerRow: Int(pixels.width) * 4,
      space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
      provider: provider,
      decode: nil,
      shouldInterpolate: true,
      intent: .defaultIntent
    )
  }

  /// The last good layout as a PDF.
  ///
  /// - Throws: If nothing has typeset yet, or the export fails.
  func pdf() throws -> Data {
    guard pageCount > 0 else {
      throw RuntimeError("Nothing has typeset yet, so there's no PDF to export.")
    }
    let bytes = typst_document_pdf(document)
    guard let data = bytes.data else {
      throw RuntimeError(failure?.message ?? "Typst couldn't export the PDF.")
    }
    defer { typst_bytes_free(bytes) }
    return Data(bytes: data, count: bytes.length)
  }
}
