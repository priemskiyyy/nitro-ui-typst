internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import os
internal import UIKit

/// A document typeset on a thread of its own as it's typed. NitroUI calls it on the main thread, and it resolves there.
final class HybridTypstDocument: HybridTypstDocumentSpec {
  /// Roughly what a document keeps, its layout and Typst's cache of the last compiles, for `memorySize`.
  private static let approximateBytes = 4 * 1024 * 1024

  private let engine = TypstEngine()
  private let thread = TypstThread(name: "Typst")
  /// The number of the latest typeset asked for: the main thread counts up, and the document's thread drops a typeset
  /// whose number isn't the latest any more.
  private let latestTypeset = OSAllocatedUnfairLock(initialState: 0)

  deinit {
    thread.stop()
  }

  var memorySize: Int {
    Self.approximateBytes
  }

  func typeset(text: String, page: Double, width: Double) throws -> any Promise<NativeTypeset> {
    dispatchPrecondition(condition: .onQueue(.main))
    guard let pageIndex = Int(exactly: page), pageIndex >= 0 else {
      throw RuntimeError("A page is a whole number from 0, not \(page).")
    }
    guard width.isFinite, width > 0 else {
      throw RuntimeError("A page is drawn more than 0 points wide, not \(width).")
    }
    let scale = try keyWindow().screen.scale
    let number = latestTypeset.withLock { latest in
      latest += 1
      return latest
    }
    let promise = Promise___Typst__NativeTypeset.pending()
    thread.run { [engine, latestTypeset] in
      guard latestTypeset.withLock({ $0 == number }) else {
        return DispatchQueue.main.async { promise.resolve(result: .superseded) }
      }
      let typeset = Result {
        try Self.typeset(text, pageAt: pageIndex, pointsWide: width, scale: scale, in: engine)
      }
      DispatchQueue.main.async { promise.settle(with: typeset) }
    }
    return promise
  }

  func exportPdf(fileName: String) throws -> any Promise<PdfFile> {
    dispatchPrecondition(condition: .onQueue(.main))
    guard !fileName.contains("/"), !fileName.hasPrefix("."), fileName.hasSuffix(".pdf") else {
      throw RuntimeError("A PDF is named with a plain file name ending in .pdf, not \"\(fileName)\".")
    }
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent("typst", isDirectory: true)
      .appendingPathComponent(fileName, isDirectory: false)
    let promise = Promise___Typst__PdfFile.pending()
    thread.run { [engine] in
      let written = Result { try Self.writePdf(of: engine, to: file) }
      DispatchQueue.main.async { promise.settle(with: written) }
    }
    return promise
  }

  /// Typesets `text` in `engine`, and draws the page at `index`, or the last if there are fewer, `pointsWide` points
  /// wide at `scale` pixels a point.
  private static func typeset(
    _ text: String,
    pageAt index: Int,
    pointsWide: Double,
    scale: CGFloat,
    in engine: TypstEngine
  ) throws -> NativeTypeset {
    let (didCompile, compileMilliseconds) = measure { engine.compile(text) }
    guard didCompile else {
      let failure = engine.failure
      return .failed(
        message: failure?.message ?? "Typst couldn't typeset the text, and didn't say why.",
        line: failure?.line,
        compileMilliseconds: compileMilliseconds
      )
    }
    let pageIndex = min(index, engine.pageCount - 1)
    let size = engine.pageSize(at: pageIndex)
    let pixelsPerPoint = Float(pointsWide * scale / size.width)
    let (rendered, renderMilliseconds) = measure { engine.render(pageAt: pageIndex, pixelsPerPoint: pixelsPerPoint) }
    guard let rendered else {
      throw RuntimeError("Typst typeset the text, but couldn't draw page \(pageIndex + 1).")
    }
    return NativeTypeset(
      outcome: .typeset,
      image: try HybridImage(uiImage: UIImage(cgImage: rendered, scale: scale, orientation: .up)),
      pageIndex: Double(pageIndex),
      pageCount: Double(engine.pageCount),
      pageWidth: size.width,
      pageHeight: size.height,
      message: nil,
      line: nil,
      compileMilliseconds: compileMilliseconds,
      renderMilliseconds: renderMilliseconds
    )
  }

  /// Writes `engine`'s last good layout to `file` as a PDF.
  private static func writePdf(of engine: TypstEngine, to file: URL) throws -> PdfFile {
    let (pdf, milliseconds) = try measure { try engine.pdf() }
    try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
    try pdf.write(to: file, options: .atomic)
    return PdfFile(path: file.path, byteCount: Double(pdf.count), milliseconds: milliseconds)
  }
}
