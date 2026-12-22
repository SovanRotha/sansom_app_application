import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";
import { clearQueries } from "../query";
import { readStored, writeStored } from "../storage";
import { ApiError } from "./errors";
import type { ApiValidationErrors } from "./types";

export { ApiError, errorMessage } from "./errors";

const TOKEN_KEY = "sansom_auth_token";
const API_PORT = 8000;

/** A file on the phone, in the shape that React Native uploads. */
export type UploadFile = { uri: string; name: string; type: string };

/**
 * Where the Laravel server is. Set EXPO_PUBLIC_API_URL for a published app.
 * During development it is the computer that also serves the app.
 */
function findApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured) return configured.replace(/\/$/, "");
  const computer = Constants.expoConfig?.hostUri?.split(":")[0];
  const host =
    Platform.OS === "web" || (!Device.isDevice && Platform.OS === "ios")
      ? "127.0.0.1"
      : !Device.isDevice && Platform.OS === "android"
        ? "10.0.2.2"
        : (computer ?? "127.0.0.1");
  return `http://${host}:${API_PORT}/api`;
}

const API_BASE_URL = findApiUrl();
const STORAGE_BASE_URL = API_BASE_URL.replace(/\/api$/, "");

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  auth?: boolean;
};

let authToken: string | null = null;
let sessionExpired: (() => void) | null = null;

export function onSessionExpired(listener: (() => void) | null): void {
  sessionExpired = listener;
}

export function getAuthToken(): string | null {
  return authToken;
}

/** Reads the kept token once, when the app starts. */
export async function loadAuthToken(): Promise<string | null> {
  authToken = await readStored(TOKEN_KEY);
  return authToken;
}

export async function setAuthToken(token: string | null): Promise<void> {
  // Signing in or out: the next person must not see these records.
  clearQueries();
  authToken = token;
  await writeStored(TOKEN_KEY, token);
}

export function getStorageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const storagePath = path.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  return `${STORAGE_BASE_URL}/storage/${storagePath}`;
}

/** Tells the server which phone or tablet this is, for the sign-in history admins see. Names only, no identifiers. */
const DEVICE_HEADER = (() => {
  const type =
    Device.deviceType === Device.DeviceType.PHONE
      ? "phone"
      : Device.deviceType === Device.DeviceType.TABLET
        ? "tablet"
        : Device.deviceType === Device.DeviceType.DESKTOP
          ? "computer"
          : "other";
  const clean = (value: string | null | undefined) => (value ?? "").replace(/[;=\r\n]/g, " ").trim();
  const os = clean([Device.osName, Device.osVersion].filter(Boolean).join(" "));
  const version = clean(Constants.expoConfig?.version);

  return [
    `type=${type}`,
    clean(Device.modelName) && `model=${clean(Device.modelName)}`,
    os && `os=${os}`,
    `app=Sansom app${version ? ` ${version}` : ""}`,
  ]
    .filter(Boolean)
    .join("; ");
})();

export async function apiRequest<T>(
  path: string,
  { body, auth = true, headers, ...options }: RequestOptions = {},
): Promise<T> {
  const isFormData = body instanceof FormData;
  const token = auth ? authToken : null;
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(Platform.OS === "web" ? {} : { "X-Sansom-Device": DEVICE_HEADER }),
        ...(body !== undefined && !isFormData ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string> | undefined),
      },
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(`Can’t reach the Sansom server at ${STORAGE_BASE_URL}. Check that it is running and that your phone is on the same Wi-Fi.`, 0);
  }

  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => null)) as { message?: string; errors?: ApiValidationErrors } | null;

  if (!response.ok) {
    if (response.status === 401 && token && token === authToken) sessionExpired?.();
    throw new ApiError(payload?.message ?? "The server could not answer this request.", response.status, payload?.errors);
  }
  return payload as T;
}
