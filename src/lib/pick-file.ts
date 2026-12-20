import * as DocumentPicker from "expo-document-picker";
import type { UploadFile } from "./api/client";

const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** The files that the server can read, by the end of their name. */
const TYPES: Record<string, string> = {
  csv: "text/csv",
  txt: "text/plain",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

const FILE_RULE = "CSV, TXT, PNG, JPG or WebP, up to 10 MB";

export class FileError extends Error {}

/** A bank file from the phone, iCloud or Drive, or null when the user changes their mind. */
export async function pickFile(): Promise<UploadFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    // Some Android apps give CSV files one of the last three names.
    type: [...new Set(Object.values(TYPES)), "text/comma-separated-values", "application/csv", "application/vnd.ms-excel"],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const [asset] = result.assets;
  if ((asset.size ?? 0) > MAX_FILE_BYTES) throw new FileError("This file is larger than 10 MB.");
  const ending = asset.name.split(".").pop()?.toLowerCase() ?? "";
  if (TYPES[ending]) return { uri: asset.uri, name: asset.name, type: TYPES[ending] };
  // The server goes by the name, so a file without a known ending gets one.
  const known = Object.keys(TYPES).find((key) => TYPES[key] === asset.mimeType);
  if (!known || asset.name.includes(".")) throw new FileError(`This kind of file can’t be read. Choose ${FILE_RULE}.`);
  return { uri: asset.uri, name: `${asset.name}.${known}`, type: TYPES[known] };
}
