import { useEffect, useState } from "react";
import { Keyboard, LayoutAnimation, Platform, type KeyboardEvent } from "react-native";

/**
 * How much of the bottom of the screen the keyboard covers on an iPhone.
 * Android makes the whole app smaller by itself.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const change = (next: number) => (event: KeyboardEvent) => {
      if (event.duration > 10) LayoutAnimation.configureNext({ duration: event.duration, update: { duration: event.duration, type: "keyboard" } });
      setHeight(next || 0);
    };
    const shown = Keyboard.addListener("keyboardWillShow", (event) => change(event.endCoordinates.height)(event));
    const hidden = Keyboard.addListener("keyboardWillHide", change(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/** Android only: whether the keyboard is open. It then hides the gap kept free at the bottom of the screen. */
export function useAndroidKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const shown = Keyboard.addListener("keyboardDidShow", () => setOpen(true));
    const hidden = Keyboard.addListener("keyboardDidHide", () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}
