import { useState } from "react";
import { Button } from "./ui";

export const PAGE_SIZE = 10;

/** Ten at a time. Give a new `key` to the list to begin again. */
export function useShowMore<T>(items: T[]) {
  const [count, setCount] = useState(PAGE_SIZE);
  const left = items.length - count;
  return {
    shown: items.slice(0, count),
    reset: () => setCount(PAGE_SIZE),
    more: left > 0 ? <Button kind="secondary" label={left > PAGE_SIZE ? `Show ${PAGE_SIZE} more of ${left}` : `Show ${left} more`} onPress={() => setCount(count + PAGE_SIZE)} /> : null,
  };
}
