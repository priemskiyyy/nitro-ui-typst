package com.margelo.nitro.typst

import android.os.Handler
import android.os.Looper
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridImage
import java.io.File
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.floor

/**
 * A document typeset on a thread of its own as it's typed. NitroUI calls it on the main thread, and it resolves there.
 */
class HybridTypstDocument : HybridTypstDocumentSpec() {
  private val engine = TypstEngine()
  private val main = Handler(Looper.getMainLooper())
  // The thread ends once it's idle, so a document JavaScript lets go of leaves no thread behind.
  private val thread =
    ThreadPoolExecutor(1, 1, IDLE_SECONDS, TimeUnit.SECONDS, LinkedBlockingQueue()) { job ->
        Thread(null, job, "Typst", STACK_SIZE)
      }
      .apply { allowCoreThreadTimeOut(true) }

  /**
   * The number of the latest typeset asked for: the main thread counts up, and the document's thread drops a typeset
   * whose number isn't the latest any more.
   */
  private val latestTypeset = AtomicLong()

  override val memorySize: Long
    get() = APPROXIMATE_BYTES

  override fun typeset(text: String, page: Double, width: Double): Promise<NativeTypeset> {
    checkMainThread()
    require(page >= 0 && page <= Int.MAX_VALUE && page == floor(page)) { "A page is a whole number from 0, not $page." }
    require(width.isFinite() && width > 0) { "A page is drawn more than 0 points wide, not $width." }
    val density = AndroidHost.context.resources.displayMetrics.density
    val number = latestTypeset.incrementAndGet()
    val promise = Promise<NativeTypeset>()
    thread.execute {
      if (latestTypeset.get() != number) {
        main.post { promise.resolve(SUPERSEDED_TYPESET) }
        return@execute
      }
      val typeset = runCatching { typeset(text, page.toInt(), width, density) }
      main.post { promise.settle(typeset) }
    }
    return promise
  }

  override fun exportPdf(fileName: String): Promise<PdfFile> {
    checkMainThread()
    require(!fileName.contains('/') && !fileName.startsWith('.') && fileName.endsWith(".pdf")) {
      "A PDF is named with a plain file name ending in .pdf, not \"$fileName\"."
    }
    val file = File(File(AndroidHost.context.cacheDir, FOLDER), fileName)
    val promise = Promise<PdfFile>()
    thread.execute {
      val written = runCatching { writePdf(file) }
      main.post { promise.settle(written) }
    }
    return promise
  }

  /**
   * Typesets `text`, and draws the page at `index`, or the last if there are fewer, `pointsWide` density-independent
   * pixels wide at `density` pixels each.
   */
  private fun typeset(text: String, index: Int, pointsWide: Double, density: Float): NativeTypeset {
    val (didCompile, compileMilliseconds) = measure { engine.compile(text) }
    if (!didCompile) {
      return failedTypeset(
        engine.failureMessage ?: "Typst couldn't typeset the text, and didn't say why.",
        engine.failureLine,
        compileMilliseconds,
      )
    }
    val pageIndex = minOf(index, engine.pageCount - 1)
    val pageWidth = engine.pageWidth(pageIndex)
    val pixelsPerPoint = (pointsWide * density / pageWidth).toFloat()
    val (rendered, renderMilliseconds) = measure { engine.render(pageIndex, pixelsPerPoint) }
    checkNotNull(rendered) { "Typst typeset the text, but couldn't draw page ${pageIndex + 1}." }
    return NativeTypeset(
      TypesetOutcome.TYPESET,
      HybridImage(rendered),
      pageIndex.toDouble(),
      engine.pageCount.toDouble(),
      pageWidth,
      engine.pageHeight(pageIndex),
      null,
      null,
      compileMilliseconds,
      renderMilliseconds,
    )
  }

  /** Writes the last good layout to `file` as a PDF. */
  private fun writePdf(file: File): PdfFile {
    val (pdf, milliseconds) = measure { engine.pdf() }
    file.parentFile?.mkdirs()
    file.writeBytes(pdf)
    return PdfFile(file.path, pdf.size.toDouble(), milliseconds)
  }

  companion object : HybridTypstDocumentSpec.Companion {
    /** Roughly what a document keeps, its layout and Typst's cache of the last compiles, for `memorySize`. */
    private const val APPROXIMATE_BYTES = 4L * 1024 * 1024

    /**
     * The 8 MB stack Typst's command line gets on a desktop: Typst recurses deeply through nested markup, and
     * Android's threads get one megabyte.
     */
    private const val STACK_SIZE = 8L * 1024 * 1024

    private const val IDLE_SECONDS = 30L

    /** The folder in the app's cache that PDFs go in, which the app's FileProvider shares. */
    private const val FOLDER = "typst"
  }
}
