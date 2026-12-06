extension NativeTypeset {
  /// A typeset that a newer one came in before Typst got to.
  static let superseded = NativeTypeset(
    outcome: .superseded,
    image: nil,
    pageIndex: 0,
    pageCount: 0,
    pageWidth: 0,
    pageHeight: 0,
    message: nil,
    line: nil,
    compileMilliseconds: 0,
    renderMilliseconds: 0
  )

  /// A typeset whose text has errors: the first one's message, and the line it's on, from 0, if it's on one.
  static func failed(message: String, line: Int?, compileMilliseconds: Double) -> NativeTypeset {
    NativeTypeset(
      outcome: .failed,
      image: nil,
      pageIndex: 0,
      pageCount: 0,
      pageWidth: 0,
      pageHeight: 0,
      message: message,
      line: line.map(Double.init),
      compileMilliseconds: compileMilliseconds,
      renderMilliseconds: 0
    )
  }
}
