import { normalizedCategoryName } from "./validation";
import type { CategorySuggestion } from "./types";
const ideas = [
  [
    "Coffee & Tea",
    "ကော်ဖီနှင့်လက်ဖက်ရည်",
    "EXPENSE",
    "coffee",
    "#B45309",
    ["coffee", "cafe", "latte", "ကော်ဖီ", "လက်ဖက်ရည်"],
  ],
  [
    "Subscriptions",
    "စာရင်းသွင်းဝန်ဆောင်မှု",
    "EXPENSE",
    "music",
    "#8B5CF6",
    ["netflix", "spotify", "subscription", "စာရင်းသွင်း"],
  ],
  [
    "Pets",
    "အိမ်မွေးတိရစ္ဆာန်",
    "EXPENSE",
    "paw-print",
    "#F97316",
    ["pet", "vet", "cat food", "dog food", "ကြောင်", "ခွေး"],
  ],
  [
    "Travel",
    "ခရီးသွား",
    "EXPENSE",
    "plane",
    "#3B82F6",
    ["flight", "hotel", "airfare", "ခရီး", "ဟိုတယ်"],
  ],
  [
    "Fitness",
    "အားကစား",
    "EXPENSE",
    "dumbbell",
    "#14B8A6",
    ["gym", "fitness", "yoga", "အားကစား", "ယောဂ"],
  ],
  [
    "Donations",
    "လှူဒါန်းငွေ",
    "EXPENSE",
    "hand-heart",
    "#EC4899",
    ["donation", "charity", "လှူ", "ကုသိုလ်"],
  ],
  ["Insurance", "အာမခံ", "EXPENSE", "shield-check", "#6366F1", ["insurance", "premium", "အာမခံ"]],
  [
    "Internet",
    "အင်တာနက်",
    "EXPENSE",
    "wifi",
    "#06B6D4",
    ["internet", "wifi", "broadband", "အင်တာနက်"],
  ],
  [
    "Investments",
    "ရင်းနှီးမြှုပ်နှံအမြတ်",
    "INCOME",
    "chart-no-axes-combined",
    "#059669",
    ["dividend", "investment", "interest", "အတိုး", "အမြတ်ဝေစု"],
  ],
  ["Bonus", "ဆုကြေး", "INCOME", "gift", "#22C55E", ["bonus", "ဆုကြေး"]],
] as const;
export function suggestCategories(
  notes: { note: string | null; type: "INCOME" | "EXPENSE" }[],
  existing: { name: string; nameMy: string; type: "INCOME" | "EXPENSE" }[],
): CategorySuggestion[] {
  return ideas
    .flatMap(([name, nameMy, type, icon, color, keywords]) => {
      if (
        existing.some(
          (row) =>
            row.type === type &&
            (normalizedCategoryName(row.name) === normalizedCategoryName(name) ||
              normalizedCategoryName(row.nameMy) === normalizedCategoryName(nameMy)),
        )
      )
        return [];
      const matches = notes.filter(
        (row) =>
          row.type === type &&
          keywords.some((keyword) => {
            const text = (row.note ?? "").normalize("NFKC").toLowerCase();
            return /^[a-z ]+$/.test(keyword)
              ? new RegExp(`\\b${keyword}\\b`, "i").test(text)
              : text.includes(keyword);
          }),
      ).length;
      return matches >= 2 ? [{ name, nameMy, type, icon, color, matches }] : [];
    })
    .sort((a, b) => b.matches - a.matches || a.name.localeCompare(b.name, "en"))
    .slice(0, 4);
}
