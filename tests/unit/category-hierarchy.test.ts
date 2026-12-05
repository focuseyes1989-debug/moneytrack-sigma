import { describe, it, expect } from "vitest";
import { categoryPath, categoryTreeOrder } from "@/lib/categories/hierarchy";

describe("category hierarchy", () => {
  it("retains old category labels and distinguishes subcategories using their group", () => {
    expect(categoryPath({ name: "Food", nameMy: "အစားအသောက်" }).name).toBe("Food");
    const child = categoryPath({
      id: "car",
      name: "Car",
      nameMy: "ကား",
      parent: { name: "Fuel", nameMy: "ဓာတ်ဆီဖိုး" },
    });
    expect(child.name).toBe("Fuel → Car");
    expect(child.nameMy).toBe("ဓာတ်ဆီဖိုး → ကား");
    expect(child.id).toBe("car");
  });
  it("keeps child order within groups and retains archived orphan rows", () => {
    const rows = [
      { id: "car", parentId: "fuel", position: 0 },
      { id: "food", parentId: null, position: 1 },
      { id: "fuel", parentId: null, position: 3 },
      { id: "bike", parentId: "fuel", position: 4 },
      { id: "archived-child", parentId: "hidden-parent", position: 5 },
    ];
    expect(categoryTreeOrder(rows).map((row) => row.id)).toEqual([
      "food",
      "fuel",
      "car",
      "bike",
      "archived-child",
    ]);
    expect(rows[0].id).toBe("car");
  });
});
