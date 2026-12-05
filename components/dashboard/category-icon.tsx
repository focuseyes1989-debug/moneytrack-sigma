"use client";
import { CategoryGlyph } from "@/components/categories/category-glyph";
export function CategoryIcon({
  icon,
  transfer = false,
}: {
  icon: string | null;
  transfer?: boolean;
}) {
  return <CategoryGlyph value={transfer ? "arrow-left-right" : icon} size={18} />;
}
