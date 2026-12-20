import type { Choice } from "@/components/pickers";
import { useQuery } from "./query";
import { recordResources } from "./records";
import { useUser } from "./session";

/** The choices for every field of a form, each list loaded once. */
export function useRecordOptions(resource: string) {
  const user = useUser();
  const query = useQuery<Record<string, Choice[]>>(`options:${resource}`, async () => {
    const loaders = new Map<(ownerId: number) => Promise<Choice[]>, string[]>();
    recordResources[resource].fields.forEach((field) => {
      if (field.optionsLoader) loaders.set(field.optionsLoader, [...(loaders.get(field.optionsLoader) ?? []), field.name]);
    });
    const groups = await Promise.all(
      Array.from(loaders, async ([loader, names]) => {
        const choices = await loader(user.id);
        return names.map((name): [string, Choice[]] => [name, choices]);
      }),
    );
    return Object.fromEntries(groups.flat());
  });
  return {
    ...query,
    label: (field: string, value: unknown) => query.data?.[field]?.find((choice) => String(choice.value) === String(value ?? ""))?.label ?? "",
  };
}
