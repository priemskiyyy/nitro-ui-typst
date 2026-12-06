import { useSyncExternalStore } from "react";
import { useRootContext } from "nitro-ui-renderer";

/** The width of the app's window, in points, kept up to date as it changes, such as when the phone turns. */
export const useWindowWidth = (): number => {
  const controller = useRootContext();

  return useSyncExternalStore(
    (onChange) => controller.addOnSizeChangedListener(onChange).remove,
    () => controller.view.getFrame().width
  );
};
