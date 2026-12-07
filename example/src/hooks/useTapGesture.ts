import { useEffect, useState } from "react";
import { TapGestureRecognizer } from "nitro-ui-renderer";
import type { View as NativeView } from "nitro-ui-renderer/hybrids";

/** A recognizer for a view's `gestureRecognizers` that calls `onTap` with the view on each tap. */
export const useTapGesture = (
  onTap: (view: NativeView) => void
): TapGestureRecognizer[] => {
  // One recognizer, in one array, for the component's life: NitroUI attaches the recognizers again for a new array,
  // which would drop a tap in progress each time the view re-renders, as the page view does for each new page.
  const [tap] = useState(() => {
    const recognizer = new TapGestureRecognizer();
    return { recognizer, recognizers: [recognizer] };
  });

  useEffect(() => {
    tap.recognizer.onTap = (_recognizer, view) => {
      onTap(view);
    };
  });

  return tap.recognizers;
};
