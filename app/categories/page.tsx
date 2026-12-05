import { transactionUser } from "@/lib/transactions/access";
import { getCategories } from "@/lib/queries/categories";
import { CategoryManager } from "@/components/categories/category-manager";
export default async function CategoriesPage() {
  const user = await transactionUser();
  return <CategoryManager data={await getCategories(user)} />;
}
