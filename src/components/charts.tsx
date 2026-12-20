import { useState, type ReactNode } from "react";
import { Pressable, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from "react-native-svg";
import { shortNumber } from "@/lib/format";
import { fonts, useTheme } from "@/lib/theme";
import { Txt } from "./ui";

const AXIS = 44;
const BOTTOM = 22;

function useWidth(): [number, (event: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  return [width, (event) => setWidth(event.nativeEvent.layout.width)];
}

/** Round numbers for the lines behind a chart, with zero among them. */
function scale(values: number[]): { min: number; max: number; ticks: number[] } {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  if (low === high) return { min: 0, max: 1, ticks: [0] };
  const rough = (high - low) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((size) => size * power >= rough) ?? 10) * power;
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  return { min, max, ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, index) => min + index * step) };
}

/** Names along the bottom: the first, the last, and a few that fit between. The last one is drawn to the left of its point, so it needs more room. */
function shownLabels(count: number): Set<number> {
  if (count <= 7) return new Set(Array.from({ length: count }, (_, index) => index));
  const step = Math.ceil((count - 1) / 5);
  const shown = Array.from({ length: count }, (_, index) => index).filter((index) => index % step === 0 && count - 1 - index >= step * 1.5);
  return new Set([...shown, count - 1]);
}

type Series = { key: string; label: string; color: string; values: number[]; area?: boolean };

/** Touch or drag along the chart to read the values of one day. */
export function LineChart({ labels, series, format, height = 190, label }: { labels: string[]; series: Series[]; format: (value: number) => string; height?: number; label: string }) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const [touched, setTouched] = useState<number | null>(null);
  const { min, max, ticks } = scale(series.flatMap((item) => item.values));
  const count = Math.max(1, labels.length - 1);
  const plot = Math.max(1, width - AXIS - 8);
  const plotHeight = height - BOTTOM - 8;
  const x = (index: number) => AXIS + (index / count) * plot;
  const y = (value: number) => 8 + plotHeight - ((value - min) / (max - min)) * plotHeight;
  const names = shownLabels(labels.length);
  const lastKnown = Math.max(0, ...series.map((item) => item.values.length - 1));
  const selected = Math.min(touched ?? lastKnown, labels.length - 1);
  const touch = (event: GestureResponderEvent) => setTouched(Math.max(0, Math.min(lastKnown, Math.round(((event.nativeEvent.locationX - AXIS) / plot) * count))));

  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 4 }}>
        <Txt size={13} color="muted">{labels[selected]}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 4 }}>
          {series.map((item) => (
            <View key={item.key} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 14, height: 4, borderRadius: 2, backgroundColor: item.color }} />
              <Txt size={14} color="secondary">{item.label}</Txt>
              <Txt size={14} weight="semibold" numeric>{item.values[selected] === undefined ? "—" : format(item.values[selected])}</Txt>
            </View>
          ))}
        </View>
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        onLayout={onLayout}
        style={{ height }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={touch}
        onResponderMove={touch}
      >
        {width > 0 && (
          <Svg width={width} height={height} pointerEvents="none">
            <Defs>
              {series.map((item) => (
                <LinearGradient key={item.key} id={`fill-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={item.color} stopOpacity="0.22" />
                  <Stop offset="1" stopColor={item.color} stopOpacity="0" />
                </LinearGradient>
              ))}
            </Defs>
            {ticks.map((tick) => (
              <G key={tick}>
                <Line x1={AXIS} x2={width} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? colors.strongBorder : colors.sunken} strokeWidth={1} />
                <SvgText x={AXIS - 8} y={y(tick) + 4} fill={colors.muted} fontSize={11} fontFamily={fonts.regular} textAnchor="end">{shortNumber(tick)}</SvgText>
              </G>
            ))}
            {labels.map((item, index) => names.has(index) && (
              <SvgText key={index} x={x(index)} y={height - 4} fill={colors.muted} fontSize={11} fontFamily={fonts.regular} textAnchor={index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle"}>{item}</SvgText>
            ))}
            {series.map((item) => {
              const line = item.values.map((value, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`).join("");
              return (
                <G key={item.key}>
                  {item.area && item.values.length > 1 && <Path d={`${line}L${x(item.values.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={`url(#fill-${item.key})`} />}
                  <Path d={line} stroke={item.color} strokeWidth={2.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                </G>
              );
            })}
            <Line x1={x(selected)} x2={x(selected)} y1={8} y2={8 + plotHeight} stroke={colors.strongBorder} strokeWidth={1} strokeDasharray="3 3" />
            {series.map((item) => item.values[selected] !== undefined && <Circle key={item.key} cx={x(selected)} cy={y(item.values[selected])} r={5} fill={item.color} stroke={colors.surface} strokeWidth={2} />)}
          </Svg>
        )}
      </View>
    </View>
  );
}

export type Bar = { label: string; fullLabel: string; total: number; segments: { key: string; label: string; color: string; value: number }[] };

/** Stacked bars. Touch one to see what it is made of. */
export function BarChart({ bars, format, height = 190, label, empty }: { bars: Bar[]; format: (value: number) => string; height?: number; label: string; empty: string }) {
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const highest = bars.reduce((best, bar, index) => (bar.total > bars[best].total ? index : best), 0);
  const [touched, setTouched] = useState<number | null>(null);
  const { max, ticks } = scale(bars.map((bar) => bar.total));
  const slot = Math.max(1, width - AXIS) / Math.max(1, bars.length);
  const barWidth = Math.min(26, Math.max(3, slot * 0.66));
  const plotHeight = height - BOTTOM - 8;
  const names = shownLabels(bars.length);
  const selected = bars[Math.min(touched ?? highest, bars.length - 1)];
  const touch = (event: GestureResponderEvent) => setTouched(Math.max(0, Math.min(bars.length - 1, Math.floor((event.nativeEvent.locationX - AXIS) / slot))));

  if (bars.every((bar) => bar.total === 0)) return <Txt size={14} color="muted" center style={{ paddingVertical: 28 }}>{empty}</Txt>;
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 4 }}>
        <Txt size={13} color="muted">{selected.fullLabel}</Txt>
        <Txt size={20} weight="semibold" numeric>{format(selected.total)}</Txt>
      </View>
      <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={onLayout} style={{ height }} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={touch} onResponderMove={touch}>
        {width > 0 && (
          <Svg width={width} height={height} pointerEvents="none">
            {ticks.map((tick) => {
              const top = 8 + plotHeight - (tick / max) * plotHeight;
              return (
                <G key={tick}>
                  <Line x1={AXIS} x2={width} y1={top} y2={top} stroke={tick === 0 ? colors.strongBorder : colors.sunken} strokeWidth={1} />
                  <SvgText x={AXIS - 8} y={top + 4} fill={colors.muted} fontSize={11} fontFamily={fonts.regular} textAnchor="end">{shortNumber(tick)}</SvgText>
                </G>
              );
            })}
            {bars.map((bar, index) => {
              const left = AXIS + slot * index + (slot - barWidth) / 2;
              let bottom = 8 + plotHeight;
              return (
                <G key={index} opacity={bar === selected ? 1 : 0.5}>
                  {bar.segments.map((segment, part) => {
                    const size = (segment.value / max) * plotHeight;
                    bottom -= size;
                    // A thin gap keeps the parts of one bar apart.
                    const drawn = Math.max(1, size - (part ? 1.5 : 0));
                    return <Rect key={segment.key} x={left} y={bottom} width={barWidth} height={drawn} rx={part === bar.segments.length - 1 ? Math.min(4, drawn / 2) : 0} fill={segment.color} />;
                  })}
                  {names.has(index) && <SvgText x={left + barWidth / 2} y={height - 4} fill={colors.muted} fontSize={11} fontFamily={fonts.regular} textAnchor="middle">{bar.label}</SvgText>}
                </G>
              );
            })}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 14, rowGap: 6 }}>
        {selected.segments.map((segment) => (
          <View key={segment.key} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: segment.color }} />
            <Txt size={13} color="secondary">{segment.label}</Txt>
            <Txt size={13} weight="semibold" numeric>{format(segment.value)}</Txt>
          </View>
        ))}
        {selected.segments.length === 0 && <Txt size={13} color="muted">Nothing spent.</Txt>}
      </View>
    </View>
  );
}

export function Donut({ slices, size = 176, children, label }: { slices: { key: string; color: string; value: number }[]; size?: number; children: ReactNode; label: string }) {
  const { colors } = useTheme();
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 3 : 0;
  const parts = slices.map((slice) => (total > 0 ? (slice.value / total) * length : 0));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size, alignSelf: "center", alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.sunken} strokeWidth={stroke} fill="none" />
        {slices.map((slice, index) => {
          const offset = parts.slice(0, index).reduce((sum, part) => sum + part, 0);
          const drawn = Math.max(1, parts[index] - gap);
          return <Circle key={slice.key} cx={size / 2} cy={size / 2} r={radius} stroke={slice.color} strokeWidth={stroke} fill="none" strokeDasharray={`${drawn} ${length - drawn}`} strokeDashoffset={-offset} />;
        })}
      </Svg>
      {children}
    </View>
  );
}

/** The days of a month, darker where more was spent. */
export function SpendingCalendar({ year, month, values, format, onSelect, selected }: { year: number; month: number; values: number[]; format: (value: number) => string; selected: number | null; onSelect: (day: number) => void }) {
  const { colors } = useTheme();
  const ordered = values.filter((value) => value > 0).sort((left, right) => left - right);
  // Ranking keeps ordinary days apart even when one day is far larger than the rest.
  const level = (value: number) => Math.ceil((ordered.filter((item) => item <= value).length / ordered.length) * 4) - 1;
  // Weeks begin on Monday, as in the rest of the report.
  const before = (new Date(year, month, 1).getDay() + 6) % 7;
  const today = new Date();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
        <View key={day} style={{ width: "14.28%", paddingBottom: 6 }}>
          <Txt size={11} color="muted" center>{day}</Txt>
        </View>
      ))}
      {Array.from({ length: before }, (_, index) => (
        <View key={`before-${index}`} style={{ width: "14.28%" }} />
      ))}
      {values.map((value, index) => {
        const day = index + 1;
        const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
        const background = value > 0 ? colors.heat[level(value)] : colors.sunken;
        const ink = value > 0 ? colors.heatInk[level(value)] : colors.muted;
        return (
          <View key={day} style={{ width: "14.28%", padding: 2 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Day ${day}: ${format(value)}`} accessibilityState={{ selected: selected === day }} onPress={() => onSelect(day)} style={{ height: 46, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: background, borderWidth: 2, borderColor: selected === day ? colors.text : isToday ? colors.primary : "transparent" }}>
              <Txt size={13} weight="medium" color={ink} maxFontSizeMultiplier={1}>{day}</Txt>
              {value > 0 && <Txt size={9} color={ink} numberOfLines={1} maxFontSizeMultiplier={1} style={{ lineHeight: 12 }}>{shortNumber(value)}</Txt>}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
