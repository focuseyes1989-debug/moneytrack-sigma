"use client";
import type { FieldError } from "react-hook-form";
import { useTransactionLanguage } from "./messages";
export const inputClass =
  "mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
export const filterInputClass =
  "mt-1.5 h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:text-sm";
export const buttonClass =
  "rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium disabled:opacity-50 dark:border-slate-700";
export function FieldErrorText({ error, id }: { error?: FieldError; id: string }) {
  const { t } = useTransactionLanguage();
  return error ? (
    <p id={id} className="mt-2 text-xs leading-loose text-red-600 dark:text-red-400">
      {t(error.message ?? "invalidInput")}
    </p>
  ) : null;
}
export const categoryEmoji: Record<string, string> = {
  pizza: "🍕",
  sandwich: "🥪",
  soup: "🍜",
  fish: "🐟",
  beef: "🥩",
  apple: "🍎",
  "cake-slice": "🍰",
  "ice-cream-bowl": "🍨",
  wine: "🥤",
  bike: "🚲",
  fuel: "⛽",
  "train-front": "🚆",
  truck: "🚚",
  ship: "🚢",
  "circle-parking": "🅿️",
  lightbulb: "💡",
  droplets: "💧",
  flame: "🔥",
  plug: "🔌",
  "washing-machine": "🧺",
  sofa: "🛋️",
  "bed-double": "🛏️",
  hammer: "🔨",
  wrench: "🔧",
  paintbrush: "🖌️",
  pill: "💊",
  stethoscope: "🩺",
  hospital: "🏥",
  ambulance: "🚑",
  syringe: "💉",
  glasses: "👓",
  printer: "🖨️",
  "notebook-pen": "📝",
  scissors: "✂️",
  camera: "📷",
  "building-2": "🏢",
  package: "📦",
  boxes: "📦",
  "shopping-cart": "🛒",
  "clipboard-list": "📋",
  banknote: "💵",
  coins: "🪙",
  "credit-card": "💳",
  "piggy-bank": "🐷",
  "hand-coins": "🤲",
  "badge-dollar-sign": "💰",
  percent: "％",
  "receipt-text": "🧾",
  "scan-line": "📱",
  "chart-pie": "📈",
  shirt: "👕",
  "book-open": "📖",
  "flower-2": "🌸",
  church: "🛕",
  tent: "⛺",
  volleyball: "⚽",

  utensils: "🍽",
  bus: "🚌",
  house: "🏠",
  zap: "⚡",
  "shopping-bag": "🛍",
  "heart-pulse": "♡",
  "graduation-cap": "🎓",
  film: "🎬",
  briefcase: "💼",
  laptop: "💻",
  store: "🏪",
  gift: "🎁",
};
