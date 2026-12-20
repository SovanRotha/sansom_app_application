import { Image } from "expo-image";
import { View } from "react-native";
import { getStorageUrl, type User } from "@/lib/api";
import { Txt } from "./ui";

export function Avatar({ user, size = 42, uri }: { user: User; size?: number; uri?: string }) {
  const source = uri ?? getStorageUrl(user.profile?.avatar);
  const frame = { width: size, height: size, borderRadius: size * 0.36 };
  if (source) return <Image accessibilityLabel="Your photo" source={source} contentFit="cover" style={[frame, { backgroundColor: "rgba(148,163,184,0.3)" }]} />;
  return (
    <View style={[frame, { backgroundColor: "#fed7aa", alignItems: "center", justifyContent: "center" }]}>
      <Txt size={size * 0.4} weight="bold" color="#7c2d12">{user.name.trim().charAt(0).toUpperCase() || "S"}</Txt>
    </View>
  );
}
