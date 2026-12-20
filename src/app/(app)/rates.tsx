import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SelectField } from "@/components/pickers";
import { useShowMore } from "@/components/show-more";
import { Banner, Button, Card, FieldLabel, Input, Loading, Screen, Segmented, tap, Txt } from "@/components/ui";
import { errorMessage, exchangeRatesApi, type CurrencyConversion, type UsdCurrencyRate } from "@/lib/api";
import { parseAmount, typedAmount } from "@/lib/amount";
import { currencyFlag } from "@/lib/currency-flag";
import { currencyNames } from "@/lib/currency-names";
import { dateAndTime, formatNumber } from "@/lib/format";
import { useQuery } from "@/lib/query";
import { useTheme } from "@/lib/theme";

function nameOf(currency: UsdCurrencyRate): string {
  return currency.name !== currency.code ? currency.name : (currencyNames[currency.code] ?? currency.code);
}

/** Enough digits to be useful for both 4,100 and 0.000244. */
function formatRate(value: number): string {
  if (value === 0) return "0";
  const size = Math.abs(value);
  return formatNumber(value, 0, size >= 100 ? 2 : Math.min(12, 4 - Math.floor(Math.log10(size))));
}

export default function RatesScreen() {
  const { colors } = useTheme();
  const { data, error, loading, reload } = useQuery("rates", exchangeRatesApi.usdRates);
  const [tab, setTab] = useState<"convert" | "compare">("convert");
  const [from, setFrom] = useState("USD");
  const [to, setTo] = useState("KHR");
  const [amount, setAmount] = useState("1");
  const [conversion, setConversion] = useState<CurrencyConversion | null>(null);
  const [converting, setConverting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [base, setBase] = useState("USD");
  const [search, setSearch] = useState("");

  const rates = data?.data ?? [];
  const choices = rates.map((rate) => ({ value: rate.code, label: `${currencyFlag(rate.code)}  ${rate.code} — ${nameOf(rate)}` }));
  const query = search.trim().toLowerCase();
  const visible = rates.filter((rate) => !query || rate.code.toLowerCase().includes(query) || nameOf(rate).toLowerCase().includes(query));
  const baseRate = rates.find((rate) => rate.code === base)?.rate ?? null;
  const { shown, more, reset } = useShowMore(visible);

  async function convert(nextFrom = from, nextTo = to) {
    const value = parseAmount(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setProblem("Enter an amount greater than zero to convert.");
      return;
    }
    setConverting(true);
    setProblem(null);
    try {
      setConversion(await exchangeRatesApi.convert({ from: nextFrom, to: nextTo, amount: value }));
    } catch (caught) {
      setProblem(errorMessage(caught, "Unable to convert this currency amount."));
    } finally {
      setConverting(false);
    }
  }

  return (
    <Screen title="Exchange" refreshing={loading} onRefresh={reload}>
      <Segmented value={tab} onChange={setTab} options={[{ value: "convert", label: "Convert" }, { value: "compare", label: "Compare rates" }]} />
      {error && <Banner text={error} action={{ label: "Try again", onPress: () => void reload() }} />}
      {!data && !error && <Loading />}
      {data && tab === "convert" && (
        <Card style={{ gap: 14 }}>
          <FieldLabel label="Amount" required>
            <Input value={amount} keyboardType="decimal-pad" accessibilityLabel="Amount" onChangeText={(next) => { setAmount(typedAmount(amount, next) ?? amount); setConversion(null); }} style={{ fontSize: 24, minHeight: 60 }} />
          </FieldLabel>
          <FieldLabel label="From" required>
            <SelectField label="From" required value={from} choices={choices} onChange={(value) => { setFrom(String(value)); setConversion(null); }} />
          </FieldLabel>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Swap the currencies"
            onPress={() => {
              tap();
              setFrom(to);
              setTo(from);
              if (conversion) void convert(to, from);
            }}
            style={{ alignSelf: "center", width: 46, height: 46, borderRadius: 23, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="swap-vertical" size={22} color={colors.tintText} />
          </Pressable>
          <FieldLabel label="To" required>
            <SelectField label="To" required value={to} choices={choices} onChange={(value) => { setTo(String(value)); setConversion(null); }} />
          </FieldLabel>
          {problem && <Banner text={problem} />}
          <Button label="Convert" busy={converting} onPress={() => void convert()} />
          {conversion && (
            <View accessibilityLiveRegion="polite" style={{ backgroundColor: colors.tint, borderRadius: 18, padding: 16 }}>
              <Txt size={14} color="secondary" numeric>{formatNumber(conversion.amount)} {conversion.from} is</Txt>
              <Txt size={30} weight="semibold" numeric numberOfLines={1} adjustsFontSizeToFit>{formatRate(conversion.result)} {conversion.to}</Txt>
              {conversion.rate !== null && <Txt size={13} color="muted" numeric>1 {conversion.from} = {formatRate(conversion.rate)} {conversion.to}</Txt>}
            </View>
          )}
        </Card>
      )}
      {data && tab === "compare" && (
        <>
          <FieldLabel label="Compare with" required>
            <SelectField label="Compare with" required value={base} choices={choices} onChange={(value) => setBase(String(value))} />
          </FieldLabel>
          <Input value={search} onChangeText={(text) => { setSearch(text); reset(); }} placeholder={`Search ${rates.length} currencies`} accessibilityLabel="Search currencies" autoCorrect={false} />
          <Card padded={false}>
            {shown.map((rate, index) => (
              <View key={rate.code} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62, paddingHorizontal: 16, borderTopWidth: index ? 1 : 0, borderTopColor: colors.sunken }}>
                <Txt size={26}>{currencyFlag(rate.code)}</Txt>
                <View style={{ flex: 1 }}>
                  <Txt weight="semibold">{rate.code}</Txt>
                  <Txt size={13} color="muted" numberOfLines={1}>{nameOf(rate)}</Txt>
                </View>
                <Txt weight="semibold" numeric>{rate.rate === null || !baseRate ? "—" : formatRate(rate.rate / baseRate)}</Txt>
              </View>
            ))}
            {visible.length === 0 && <Txt color="muted" center style={{ padding: 24 }}>No currency matches “{search.trim()}”.</Txt>}
          </Card>
          {more}
        </>
      )}
      {data?.meta.updated_at && <Txt size={13} color="muted" center>Rates updated {dateAndTime(data.meta.updated_at)} · {data.meta.source}</Txt>}
    </Screen>
  );
}
