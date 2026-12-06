package com.margelo.nitro.typst

/** A typeset that a newer one came in before Typst got to. */
internal val SUPERSEDED_TYPESET =
  NativeTypeset(TypesetOutcome.SUPERSEDED, null, 0.0, 0.0, 0.0, 0.0, null, null, 0.0, 0.0)

/** A typeset whose text has errors: the first one's message, and the line it's on, from 0, if it's on one. */
internal fun failedTypeset(message: String, line: Int?, compileMilliseconds: Double) =
  NativeTypeset(TypesetOutcome.FAILED, null, 0.0, 0.0, 0.0, 0.0, message, line?.toDouble(), compileMilliseconds, 0.0)
