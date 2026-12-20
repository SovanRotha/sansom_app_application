import * as ImagePicker from "expo-image-picker";
import type { UploadFile } from "./api/client";

const options: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  quality: 0.9,
  // Photos in Apple's own format arrive as JPG, which the server can read.
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
};

export class PermissionError extends Error {}

/** A photo from the library or the camera, or null when the user changes their mind. */
export async function pickImage(source: "library" | "camera", square = false): Promise<UploadFile | null> {
  if (source === "camera") {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new PermissionError("Sansom may not use the camera. Allow it in your phone’s settings, or choose a photo.");
  }
  const chosen = { ...options, ...(square ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}) };
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(chosen) : await ImagePicker.launchImageLibraryAsync(chosen);
  if (result.canceled) return null;
  const [asset] = result.assets;
  const type = asset.mimeType ?? "image/jpeg";
  const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  const name = asset.fileName?.replace(/\.[^.]+$/, "") || "photo";
  return { uri: asset.uri, name: `${name}.${extension}`, type };
}
