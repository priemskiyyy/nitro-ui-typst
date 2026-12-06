package com.margelo.nitro.typst

import java.nio.ByteBuffer

/**
 * typst_core's C functions, through the JNI bridge in android/jni. A document is a handle that only these functions
 * read. Text and messages cross as UTF-8 bytes, since JNI's own strings are a modified UTF-8 that mangles emoji.
 */
internal object TypstCore {
  @JvmStatic external fun create(): Long

  @JvmStatic external fun destroy(document: Long)

  @JvmStatic external fun compile(document: Long, text: ByteArray): Boolean

  /** The last compile's or PDF export's first error as UTF-8, or null if it worked. */
  @JvmStatic external fun failureMessage(document: Long): ByteArray?

  /** The line of the text the last error is on, from 0, or -1 if it isn't on one or there's none. */
  @JvmStatic external fun failureLine(document: Long): Long

  @JvmStatic external fun pageCount(document: Long): Int

  @JvmStatic external fun pageWidth(document: Long, index: Int): Double

  @JvmStatic external fun pageHeight(document: Long, index: Int): Double

  /**
   * The page's pixels, premultiplied RGBA as a bitmap holds them, in a buffer over Rust's memory that `freePixels`
   * frees, or null if nothing was rendered. The pixels' width and height go in `size`.
   */
  @JvmStatic external fun render(document: Long, index: Int, pixelsPerPoint: Float, size: IntArray): ByteBuffer?

  @JvmStatic external fun freePixels(pixels: ByteBuffer, width: Int, height: Int)

  /** The last good layout as a PDF, or null if nothing has typeset or the export failed. */
  @JvmStatic external fun pdf(document: Long): ByteArray?
}
