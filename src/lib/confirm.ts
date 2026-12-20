import { Alert, Platform } from "react-native";

/** Asks before something that cannot be undone. */
export function confirm(title: string, message: string, action: string, onConfirm: () => void): void {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: action, style: "destructive", onPress: onConfirm },
  ]);
}
