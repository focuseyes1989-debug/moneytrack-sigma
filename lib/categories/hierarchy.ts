export const categoryParentSelect = { name: true, nameMy: true } as const;
type Names = { name: string; nameMy: string };
export function categoryPath<T extends Names & { parent?: Names | null }>(category: T): T {
  return category.parent
    ? {
        ...category,
        name: `${category.parent.name} → ${category.name}`,
        nameMy: `${category.parent.nameMy || category.parent.name} → ${category.nameMy || category.name}`,
      }
    : category;
}

export function categoryTreeOrder<
  T extends { id: string; parentId?: string | null; position: number },
>(rows: T[]): T[] {
  const sorted = [...rows].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const roots = sorted.filter(
    (row) => !row.parentId || !rows.some((parent) => parent.id === row.parentId),
  );
  return roots.flatMap((root) => [root, ...sorted.filter((row) => row.parentId === root.id)]);
}
