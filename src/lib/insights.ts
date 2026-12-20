/** Splits an insight into what was seen and what to do about it. */
export function insightParts(content: string): { observation: string; recommendation: string } {
  const match = content.match(/Recommended next step:\s*/i);
  if (!match || match.index === undefined) {
    return { observation: content.trim(), recommendation: "Review this insight and choose a next step that fits your plans." };
  }
  return {
    observation: content.slice(0, match.index).replace(/^What I noticed:\s*/i, "").trim(),
    recommendation: content.slice(match.index + match[0].length).trim(),
  };
}
