package com.margelo.nitro.typst

import android.os.Looper

/** Stops a call made off the main thread, where NitroUI calls modules and where views live. */
internal fun checkMainThread() {
  check(Looper.myLooper() == Looper.getMainLooper()) { "Typst is used only on the main thread." }
}
