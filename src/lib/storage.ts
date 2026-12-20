import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/** Small values kept on the phone: the sign-in token and how the app looks. */
export async function readStored(key: string): Promise<string | null> {
  try {
    return Platform.OS === "web" ? localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

export async function writeStored(key: string, value: string | null): Promise<void> {
  try {
    if (Platform.OS === "web") {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } else if (value === null) {
      await SecureStore.deleteItemAsync(key);
    } else {
      await SecureStore.setItemAsync(key, value);
    }
  } catch {
    // It still applies until the app is closed.
  }
}
