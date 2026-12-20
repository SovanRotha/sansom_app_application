import { File } from "expo-file-system";
import { Platform } from "react-native";
import type { UploadFile } from "./client";

/**
 * A form with a file from the phone. Expo sends an object that can read its own
 * bytes; a plain `{ uri }` is refused.
 */
export async function formWithFile(field: string, file: UploadFile): Promise<FormData> {
  const form = new FormData();
  if (Platform.OS === "web") {
    form.append(field, await (await fetch(file.uri)).blob(), file.name);
    return form;
  }
  const part = {
    // Other letters would arrive as %E1%9E…, and the server shows this name.
    name: file.name.replace(/[^\w.-]+/g, "-"),
    type: file.type,
    bytes: () => new File(file.uri).bytes(),
  };
  form.append(field, part as unknown as Blob);
  return form;
}
