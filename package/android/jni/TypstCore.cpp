// The JNI side of TypstCore.kt: each function passes its arguments to typst_core. Text and messages cross as UTF-8
// bytes, and a page's pixels as a direct buffer over Rust's memory, so they're copied only into the bitmap.

#include <jni.h>

#include <vector>

#include "typst_core.h"

namespace {

TypstDocument *document(jlong handle) {
  return reinterpret_cast<TypstDocument *>(handle);
}

jbyteArray byteArray(JNIEnv *env, const uint8_t *data, size_t length) {
  jbyteArray array = env->NewByteArray(static_cast<jsize>(length));
  if (array == nullptr) {
    return nullptr;
  }
  env->SetByteArrayRegion(array, 0, static_cast<jsize>(length), reinterpret_cast<const jbyte *>(data));
  return array;
}

} // namespace

extern "C" {

JNIEXPORT jlong JNICALL Java_com_margelo_nitro_typst_TypstCore_create(JNIEnv *, jclass) {
  return reinterpret_cast<jlong>(typst_document_create());
}

JNIEXPORT void JNICALL Java_com_margelo_nitro_typst_TypstCore_destroy(JNIEnv *, jclass, jlong handle) {
  typst_document_destroy(document(handle));
}

JNIEXPORT jboolean JNICALL Java_com_margelo_nitro_typst_TypstCore_compile(JNIEnv *env, jclass, jlong handle,
                                                                          jbyteArray text) {
  // A copy rather than a critical section, which would hold up the garbage collector for the whole compile.
  std::vector<uint8_t> bytes(static_cast<size_t>(env->GetArrayLength(text)));
  env->GetByteArrayRegion(text, 0, static_cast<jsize>(bytes.size()), reinterpret_cast<jbyte *>(bytes.data()));
  return static_cast<jboolean>(typst_document_compile(document(handle), bytes.data(), bytes.size()));
}

JNIEXPORT jbyteArray JNICALL Java_com_margelo_nitro_typst_TypstCore_failureMessage(JNIEnv *env, jclass,
                                                                                   jlong handle) {
  TypstFailure failure;
  if (!typst_document_failure(document(handle), &failure)) {
    return nullptr;
  }
  return byteArray(env, failure.message, failure.message_length);
}

JNIEXPORT jlong JNICALL Java_com_margelo_nitro_typst_TypstCore_failureLine(JNIEnv *, jclass, jlong handle) {
  TypstFailure failure;
  if (!typst_document_failure(document(handle), &failure) || !failure.has_line) {
    return -1;
  }
  return static_cast<jlong>(failure.line);
}

JNIEXPORT jint JNICALL Java_com_margelo_nitro_typst_TypstCore_pageCount(JNIEnv *, jclass, jlong handle) {
  return static_cast<jint>(typst_document_page_count(document(handle)));
}

JNIEXPORT jdouble JNICALL Java_com_margelo_nitro_typst_TypstCore_pageWidth(JNIEnv *, jclass, jlong handle,
                                                                           jint index) {
  return typst_document_page_size(document(handle), static_cast<size_t>(index)).width;
}

JNIEXPORT jdouble JNICALL Java_com_margelo_nitro_typst_TypstCore_pageHeight(JNIEnv *, jclass, jlong handle,
                                                                            jint index) {
  return typst_document_page_size(document(handle), static_cast<size_t>(index)).height;
}

JNIEXPORT jobject JNICALL Java_com_margelo_nitro_typst_TypstCore_render(JNIEnv *env, jclass, jlong handle, jint index,
                                                                        jfloat pixelsPerPoint, jintArray size) {
  TypstPixels pixels = typst_document_render(document(handle), static_cast<size_t>(index), pixelsPerPoint);
  if (pixels.data == nullptr) {
    return nullptr;
  }
  jobject buffer = env->NewDirectByteBuffer(pixels.data, static_cast<jlong>(pixels.length));
  if (buffer == nullptr) {
    typst_pixels_free(pixels);
    return nullptr;
  }
  const jint dimensions[] = {static_cast<jint>(pixels.width), static_cast<jint>(pixels.height)};
  env->SetIntArrayRegion(size, 0, 2, dimensions);
  return buffer;
}

JNIEXPORT void JNICALL Java_com_margelo_nitro_typst_TypstCore_freePixels(JNIEnv *env, jclass, jobject buffer,
                                                                         jint width, jint height) {
  TypstPixels pixels = {
      static_cast<uint8_t *>(env->GetDirectBufferAddress(buffer)),
      static_cast<size_t>(env->GetDirectBufferCapacity(buffer)),
      static_cast<uint32_t>(width),
      static_cast<uint32_t>(height),
  };
  typst_pixels_free(pixels);
}

JNIEXPORT jbyteArray JNICALL Java_com_margelo_nitro_typst_TypstCore_pdf(JNIEnv *env, jclass, jlong handle) {
  TypstBytes bytes = typst_document_pdf(document(handle));
  if (bytes.data == nullptr) {
    return nullptr;
  }
  jbyteArray array = byteArray(env, bytes.data, bytes.length);
  typst_bytes_free(bytes);
  return array;
}

} // extern "C"
