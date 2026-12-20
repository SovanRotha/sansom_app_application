import type { Href } from "expo-router";
import type { IconName } from "@/components/ui";
import type { AppControl } from "./app-status";

export type Feature = { label: string; icon: IconName; href: Href; tone: "orange" | "green" | "sky" | "violet" | "red" | "amber"; /** Hidden while an admin has this switched off. */ control?: AppControl };

const record = (resource: string) => ({ pathname: "/records/[resource]", params: { resource } }) as const;

/** Everything the app can do, by group. Home shows the most used ones. */
export const features = {
  transactions: { label: "Transactions", icon: "swap-horizontal", href: "/transactions", tone: "orange" },
  accounts: { label: "Accounts", icon: "wallet", href: "/accounts", tone: "green" },
  reports: { label: "Reports", icon: "pie-chart", href: "/reports", tone: "violet" },
  budgets: { label: "Budgets", icon: "speedometer", href: record("budgets"), tone: "amber" },
  goals: { label: "Savings", icon: "flag", href: record("goals"), tone: "green" },
  bills: { label: "Bills", icon: "receipt", href: record("bills"), tone: "red" },
  scan: { label: "Upload", icon: "cloud-upload", href: "/scan", tone: "sky", control: "import_enabled" },
  rates: { label: "Exchange", icon: "cash", href: "/rates", tone: "sky" },
  assistant: { label: "AI assistant", icon: "chatbubbles", href: "/ai", tone: "orange", control: "ai_enabled" },
  insights: { label: "AI insights", icon: "bulb", href: "/insights", tone: "violet", control: "ai_enabled" },
  recurring: { label: "Recurring", icon: "repeat", href: record("recurring"), tone: "violet" },
  attachments: { label: "Attachments", icon: "attach", href: record("attachments"), tone: "sky" },
  budgetCategories: { label: "Budget parts", icon: "layers", href: record("budget-categories"), tone: "amber" },
  contributions: { label: "Deposits", icon: "trending-up", href: record("contributions"), tone: "green" },
  currencies: { label: "Currencies", icon: "logo-usd", href: record("currencies"), tone: "green" },
  institutions: { label: "Banks", icon: "business", href: record("institutions"), tone: "sky" },
  categories: { label: "Categories", icon: "pricetags", href: record("categories"), tone: "orange" },
  tags: { label: "Tags", icon: "pricetag", href: record("tags"), tone: "red" },
  tagAssignments: { label: "Tagged", icon: "link", href: record("tag-assignments"), tone: "violet" },
  imports: { label: "Imports", icon: "cloud-upload", href: record("imports"), tone: "sky" },
  importedRows: { label: "Import rows", icon: "list", href: record("imported-rows"), tone: "amber" },
  notifications: { label: "Notifications", icon: "notifications", href: "/notifications", tone: "red" },
} satisfies Record<string, Feature>;

export const homeFeatures: Feature[] = [
  features.transactions,
  features.reports,
  features.budgets,
  features.goals,
  features.bills,
  features.insights,
  features.rates,
  features.recurring,
];

export const featureGroups: { title: string; items: Feature[] }[] = [
  { title: "Money", items: [features.accounts, features.transactions, features.recurring, features.scan] },
  { title: "Plan", items: [features.budgets, features.budgetCategories, features.goals, features.contributions, features.bills] },
  { title: "AI and reports", items: [features.assistant, features.insights, features.reports, features.rates] },
  {
    title: "Organize",
    items: [features.categories, features.tags, features.tagAssignments, features.attachments, features.imports, features.importedRows, features.currencies, features.institutions],
  },
];
