internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

/// Typst documents, and what an app needs around them. NitroUI calls it on the main thread, where UIKit lives.
final class HybridTypst: HybridTypstSpec {
  /// The size of the editor's monospaced text: smaller than TextInput's 17, so a line of markup fits on a phone.
  private static let editorFontSize: CGFloat = 15

  static func createDocument() throws -> any HybridTypstDocumentSpec {
    dispatchPrecondition(condition: .onQueue(.main))
    return try HybridTypstDocument()
  }

  static func setUpEditor(input: any HybridTextInputSpec) throws {
    dispatchPrecondition(condition: .onQueue(.main))
    guard input.multiline, let editor = input.view as? UITextView else {
      throw RuntimeError("Only a multiline TextInput can be set up for typing Typst.")
    }
    editor.autocorrectionType = .no
    editor.spellCheckingType = .no
    editor.autocapitalizationType = .none
    editor.smartQuotesType = .no
    editor.smartDashesType = .no
    editor.smartInsertDeleteType = .no
    if #available(iOS 17, *) {
      editor.inlinePredictionType = .no
    }
    editor.font = .monospacedSystemFont(ofSize: editorFontSize, weight: .regular)
    // Dragging the text down past the top of the keyboard pulls the keyboard away, as in Notes.
    editor.keyboardDismissMode = .interactive
  }

  static func insertText(input: any HybridTextInputSpec, text: String) throws {
    dispatchPrecondition(condition: .onQueue(.main))
    guard let editor = input.view as? UIResponder & UITextInput else {
      throw RuntimeError("Only a TextInput can be typed into.")
    }
    // An input that isn't being typed in shows no cursor to type at, so the text goes at the end.
    if !editor.isFirstResponder {
      editor.selectedTextRange = editor.textRange(from: editor.endOfDocument, to: editor.endOfDocument)
    }
    // The keyboard's own way in, so NitroUI hears of it as it does of a keystroke.
    editor.insertText(text)
  }

  static func share(path: String) throws -> any Promise<Void> {
    dispatchPrecondition(condition: .onQueue(.main))
    guard FileManager.default.fileExists(atPath: path) else {
      throw RuntimeError("There's no file at \(path) to share.")
    }
    guard let root = try keyWindow().rootViewController else {
      throw RuntimeError("The app's window shows nothing to share from.")
    }
    let presenter = topmost(above: root)
    let sheet = UIActivityViewController(activityItems: [URL(fileURLWithPath: path)], applicationActivities: nil)
    // An iPad shows the sheet as a popover, which needs somewhere to point.
    sheet.popoverPresentationController?.sourceView = presenter.view
    sheet.popoverPresentationController?.sourceRect = CGRect(
      x: presenter.view.bounds.midX,
      y: presenter.view.bounds.maxY,
      width: 0,
      height: 0
    )
    let promise = Promise_void.pending()
    presenter.present(sheet, animated: true) { promise.resolve() }
    return promise
  }

  /// The view controller presented last above `controller`, which a sheet is presented from.
  private static func topmost(above controller: UIViewController) -> UIViewController {
    guard let presented = controller.presentedViewController else {
      return controller
    }
    return topmost(above: presented)
  }
}
