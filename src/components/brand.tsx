import Svg, { Circle, Path, Rect } from "react-native-svg";

/** The Sansom logo: a stack of coins with a sprout. */
export function Logo({ size = 48, color = "#ffffff", background = "rgba(255,255,255,0.16)" }: { size?: number; color?: string; background?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="Sansom">
      <Rect width="120" height="120" rx="30" fill={background} />
      <Rect x="29" y="86" width="60" height="16" rx="8" fill={color} />
      <Rect x="33" y="68" width="60" height="16" rx="8" fill={color} />
      <Rect x="28" y="50" width="60" height="16" rx="8" fill={color} />
      <Path d="M58 39C47 40 40 34 39 23c11-1 18 5 19 16Z" fill={color} />
      <Path d="M58 35c1-10 8-17 20-17 0 11-8 18-20 17Z" fill={color} />
      <Path d="M58 50V36" stroke={color} strokeWidth="5" strokeLinecap="round" />
    </Svg>
  );
}

/** The same robot as on the web. */
export function Robot({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      <Path d="M32 7v8" stroke="#fdba74" strokeWidth="4" strokeLinecap="round" />
      <Circle cx="32" cy="7" r="4" fill="#fb923c" />
      <Rect x="5" y="27" width="10" height="17" rx="5" fill="#fb923c" />
      <Rect x="49" y="27" width="10" height="17" rx="5" fill="#fb923c" />
      <Rect x="12" y="15" width="40" height="39" rx="14" fill="#fff7ed" stroke="#fdba74" strokeWidth="2" />
      <Rect x="18" y="22" width="28" height="24" rx="9" fill="#263449" />
      <Circle cx="26" cy="32" r="3.5" fill="#fb923c" />
      <Circle cx="38" cy="32" r="3.5" fill="#fb923c" />
      <Path d="M26 39c1.7 2 3.7 3 6 3s4.3-1 6-3" stroke="#fff7ed" strokeWidth="2.5" strokeLinecap="round" />
    </Svg>
  );
}
