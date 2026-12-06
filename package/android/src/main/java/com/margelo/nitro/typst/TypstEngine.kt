package com.margelo.nitro.typst

import android.graphics.Bitmap

/** A TypstCore document, destroyed with this object. Only the document's thread uses it, one call at a time. */
internal class TypstEngine {
  private val document = TypstCore.create()

  /** Typesets `text`, and returns whether it worked. On errors, the last good layout stays. */
  fun compile(text: String): Boolean = TypstCore.compile(document, text.toByteArray(Charsets.UTF_8))

  /** What went wrong in the last compile or PDF export, if anything did. */
  val failureMessage: String?
    get() = TypstCore.failureMessage(document)?.toString(Charsets.UTF_8)

  /** The line of the text the last error is on, from 0, if it's on one. */
  val failureLine: Int?
    get() = TypstCore.failureLine(document).takeIf { it >= 0 }?.toInt()

  /** How many pages the last good layout has: 0 before the first. */
  val pageCount: Int
    get() = TypstCore.pageCount(document)

  /** The width of the page at `index` of the last good layout, in points. */
  fun pageWidth(index: Int): Double = TypstCore.pageWidth(document, index)

  /** The height of the page at `index` of the last good layout, in points. */
  fun pageHeight(index: Int): Double = TypstCore.pageHeight(document, index)

  /**
   * The page at `index` of the last good layout, `pixelsPerPoint` pixels to a point, or fewer for a page too big for
   * that. A bitmap can't draw from memory it doesn't own, so the pixels are copied into it once, then freed.
   */
  fun render(index: Int, pixelsPerPoint: Float): Bitmap? {
    val size = IntArray(2)
    val pixels = TypstCore.render(document, index, pixelsPerPoint, size) ?: return null
    val (width, height) = size
    try {
      val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
      bitmap.copyPixelsFromBuffer(pixels)
      return bitmap
    } finally {
      TypstCore.freePixels(pixels, width, height)
    }
  }

  /** The last good layout as a PDF. Throws if nothing has typeset yet, or the export fails. */
  fun pdf(): ByteArray {
    check(pageCount > 0) { "Nothing has typeset yet, so there's no PDF to export." }
    return TypstCore.pdf(document) ?: error(failureMessage ?: "Typst couldn't export the PDF.")
  }

  protected fun finalize() {
    TypstCore.destroy(document)
  }
}
