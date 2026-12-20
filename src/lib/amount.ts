import { getLocales } from "expo-localization";

const decimalComma = getLocales()[0]?.decimalSeparator === ",";
const AMOUNT_PATTERN = /^[\d,\s]*\.?\d*$/;

/**
 * What is typed as an amount, or null when it is not a number. Phones set to
 * some languages only have a comma on the number pad, where it means a point.
 */
export function typedAmount(previous: string, next: string): string | null {
  const text = decimalComma && next === `${previous},` ? `${previous}.` : next;
  return AMOUNT_PATTERN.test(text) ? text : null;
}

/** Commas are only there to group thousands. */
export function parseAmount(text: string): number {
  return Number(text.replace(/[,\s]/g, ""));
}
