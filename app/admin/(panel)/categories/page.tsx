// + copie ici l'import de createSupabaseAdmin
import { createSupabaseAdmin } from "@/lib/supabase-server";
import CategoryForm from "./CategoryForm";
import CategoryRow from "./CategoryRow";

export default async function CategoriesPage() {
  const { data } = await createSupabaseAdmin()
    .from("Category")
    .select("id, name, emoji, isGeneralistCategory")
        .order("createdAt", { ascending: false })
    .order("name", { ascending: true });

    // La catégorie générale (« Divers ») toujours en dernier
  const cats = [...(data ?? [])].sort(
    (a, b) => Number(a.isGeneralistCategory) - Number(b.isGeneralistCategory)
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-gray-900">Catégories</h1>
      <CategoryForm />
      <div className="rounded-xl border border-gray-200 bg-white">
        {cats.map((c) => (
        <CategoryRow
            key={c.id}
            id={c.id}
            name={c.name}
            emoji={c.emoji}
            general={c.isGeneralistCategory}
        />
        ))}
      </div>
    </div>
  );
}