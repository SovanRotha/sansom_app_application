import { router } from "expo-router";

/** Goes back, or to Home when this screen was opened by a link. */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}
