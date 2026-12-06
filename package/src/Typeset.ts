import type { Page } from "./Page";
import type { TypesetTiming } from "./TypesetTiming";
import type { TypstFailure } from "./TypstFailure";

/** What a typeset gave, once `parseTypeset` has checked it. */
export type Typeset =
  | { outcome: "TYPESET"; page: Page; timing: TypesetTiming }
  | { outcome: "FAILED"; failure: TypstFailure; timing: TypesetTiming }
  | { outcome: "SUPERSEDED" };
