import type { Image } from "nitro-ui-renderer/hybrids";
import { z } from "zod";

import type { Typeset } from "./Typeset";
import type { NativeTypeset } from "./TypstDocument.nitro";

// A Nitro image is a host object, so its methods aren't own properties: what's checked is that one is there.
const IMAGE_SCHEMA = z.custom<Image>(
  (value) => typeof value === "object" && value !== null
);

const MILLISECONDS_SCHEMA = z.number().nonnegative();

const TYPESET_SCHEMA = z.discriminatedUnion("outcome", [
  z
    .object({
      outcome: z.literal("TYPESET"),
      image: IMAGE_SCHEMA,
      pageIndex: z.int().nonnegative(),
      pageCount: z.int().positive(),
      pageWidth: z.number().nonnegative(),
      pageHeight: z.number().nonnegative(),
      compileMilliseconds: MILLISECONDS_SCHEMA,
      renderMilliseconds: MILLISECONDS_SCHEMA,
    })
    .transform((typeset): Typeset => ({
      outcome: typeset.outcome,
      page: {
        image: typeset.image,
        index: typeset.pageIndex,
        count: typeset.pageCount,
        width: typeset.pageWidth,
        height: typeset.pageHeight,
      },
      timing: {
        compileMilliseconds: typeset.compileMilliseconds,
        renderMilliseconds: typeset.renderMilliseconds,
      },
    })),
  z
    .object({
      outcome: z.literal("FAILED"),
      message: z.string().min(1),
      line: z.int().nonnegative().optional(),
      compileMilliseconds: MILLISECONDS_SCHEMA,
    })
    .transform((typeset): Typeset => ({
      outcome: typeset.outcome,
      failure: { message: typeset.message, line: typeset.line },
      timing: {
        compileMilliseconds: typeset.compileMilliseconds,
        renderMilliseconds: undefined,
      },
    })),
  z
    .object({ outcome: z.literal("SUPERSEDED") })
    .transform((typeset): Typeset => ({ outcome: typeset.outcome })),
]);

/**
 * Checks what the native side reported, and gives it the shape of its outcome. A typeset that worked always has its
 * page, and one that failed its message.
 *
 * @throws If the report doesn't fit its outcome, which would be a bug in the module.
 */
export const parseTypeset = (native: NativeTypeset): Typeset =>
  TYPESET_SCHEMA.parse(native);
