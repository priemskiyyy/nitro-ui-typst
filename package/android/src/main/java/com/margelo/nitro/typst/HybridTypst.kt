package com.margelo.nitro.typst

import android.content.ClipData
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Typeface
import android.text.InputType
import android.util.TypedValue
import android.view.View
import android.webkit.MimeTypeMap
import android.widget.EditText
import androidx.core.content.FileProvider
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridTextInputSpec
import com.margelo.nitro.renderer.NativeView
import java.io.File

/** Typst documents, and what an app needs around them. NitroUI calls it on the main thread, where views live. */
class HybridTypst : HybridTypstSpec() {
  companion object : HybridTypstSpec.Companion {
    /** The size of the editor's monospaced text, as on iOS: small enough that a line of markup fits on a phone. */
    private const val EDITOR_FONT_SIZE = 15f

    /** What a keyboard would do to the text as it's typed, each of which would change Typst's syntax. */
    private const val CHANGES_TO_TYPING =
      InputType.TYPE_TEXT_FLAG_AUTO_CORRECT or
        InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or
        InputType.TYPE_TEXT_FLAG_CAP_WORDS or
        InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS

    override fun createDocument(): HybridTypstDocumentSpec {
      checkMainThread()
      return HybridTypstDocument()
    }

    override fun setUpEditor(input: HybridTextInputSpec) {
      checkMainThread()
      val editor = (input as NativeView).nativeState.view
      require(input.multiline && editor is EditText) { "Only a multiline TextInput can be set up for typing Typst." }
      editor.inputType = (editor.inputType or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS) and CHANGES_TO_TYPING.inv()
      editor.typeface = Typeface.MONOSPACE
      editor.setTextSize(TypedValue.COMPLEX_UNIT_SP, EDITOR_FONT_SIZE)
      // NitroUI's input is black in every appearance. It keeps its views when the activity restarts for another
      // appearance, and moves them into the new one once its context has the new theme, so the editor takes the
      // theme's colour each time it joins a window.
      editor.setTextColor(themeTextColor(editor))
      editor.addOnAttachStateChangeListener(
        object : View.OnAttachStateChangeListener {
          override fun onViewAttachedToWindow(view: View) = editor.setTextColor(themeTextColor(editor))

          override fun onViewDetachedFromWindow(view: View) = Unit
        }
      )
    }

    private fun themeTextColor(view: View): ColorStateList {
      val attributes = view.context.obtainStyledAttributes(intArrayOf(android.R.attr.textColorPrimary))
      try {
        return checkNotNull(attributes.getColorStateList(0)) { "The theme has no primary text colour." }
      } finally {
        attributes.recycle()
      }
    }

    override fun insertText(input: HybridTextInputSpec, text: String) {
      checkMainThread()
      val editor = (input as NativeView).nativeState.view
      require(editor is EditText) { "Only a TextInput can be typed into." }
      // Edited in place, as the keyboard edits it, so NitroUI hears of it as it does of a keystroke, and the cursor
      // moves past what's typed.
      val typed = editor.text
      val start = editor.selectionStart
      val end = editor.selectionEnd
      // An input that isn't being typed in shows no cursor to type at, so the text goes at the end.
      if (!editor.hasFocus() || start < 0 || end < 0) {
        typed.append(text)
        return
      }
      typed.replace(minOf(start, end), maxOf(start, end), text)
    }

    override fun share(path: String): Promise<Unit> {
      checkMainThread()
      val file = File(path)
      require(file.isFile) { "There's no file at $path to share." }
      val activity = AndroidHost.activity
      // Another app reads the file through the app's FileProvider, which shares only the folder PDFs are written to.
      val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.typst", file)
      val type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(file.extension) ?: "application/octet-stream"
      val intent =
        Intent(Intent.ACTION_SEND)
          .setType(type)
          .putExtra(Intent.EXTRA_STREAM, uri)
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      // The chooser shows a preview of the file only when the clip data has it too.
      intent.clipData = ClipData.newRawUri(file.name, uri)
      activity.startActivity(Intent.createChooser(intent, null))
      return Promise.resolved(Unit)
    }
  }
}
