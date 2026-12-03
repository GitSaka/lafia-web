"use server";

import { createSupabaseAdmin, getAdminUserId } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";
// + copie ici les imports de getAdminUserId et createSupabaseAdmin

export async function addCategory(
  name: string,
  emoji: string
): Promise<{ error?: string }> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const n = name.trim().replace(/\s+/g, " ").replace(/[%_]/g, "");
  const e = emoji.trim();
  if (n.length < 2 || n.length > 40) return { error: "Nom trop court ou trop long" };
  if (!e || e.length > 8) return { error: "Mets un emoji" };

  const db = createSupabaseAdmin();
  const { data: exist } = await db
    .from("Category")
    .select("id")
    .ilike("name", n)
    .limit(1);
  if (exist && exist.length > 0) return { error: "Cette catégorie existe déjà" };

  const { error } = await db.from("Category").insert({
    id: crypto.randomUUID(),
    name: n,
    emoji: e,
    isGeneralistCategory: false,
  });
  if (error) return { error: "Échec de l'ajout" };

  revalidatePath("/admin/categories");
  return {};
}

export async function renameCategory(
  id: string,
  name: string,
  emoji: string
): Promise<{ error?: string }> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const n = name.trim().replace(/\s+/g, " ").replace(/[%_]/g, "");
  const e = emoji.trim();
  if (n.length < 2 || n.length > 40) return { error: "Nom trop court ou trop long" };
  if (!e || e.length > 8) return { error: "Mets un emoji" };

  const db = createSupabaseAdmin();
  const { data: exist } = await db
    .from("Category")
    .select("id")
    .ilike("name", n)
    .neq("id", id)
    .limit(1);
  if (exist && exist.length > 0) return { error: "Ce nom existe déjà" };

  const { error } = await db.from("Category").update({ name: n, emoji: e }).eq("id", id);
  if (error) return { error: "Échec de la modification" };

  revalidatePath("/admin/categories");
  return {};
}

export async function deleteCategory(id: string): Promise<{ error?: string }> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const db = createSupabaseAdmin();

  const { data: cat } = await db
    .from("Category")
    .select("isGeneralistCategory")
    .eq("id", id)
    .maybeSingle();
  if (!cat) return { error: "Catégorie introuvable" };
  if (cat.isGeneralistCategory) return { error: "La catégorie générale ne peut pas être supprimée" };

  const { count, error: cErr } = await db
    .from("Product")
    .select("id", { count: "exact", head: true })
    .eq("categoryId", id);
  if (cErr) return { error: "Impossible de vérifier les produits, suppression annulée" };
  if ((count ?? 0) > 0) return { error: `Utilisée par ${count} produit(s), impossible de supprimer` };

  const { error } = await db.from("Category").delete().eq("id", id);
  if (error) return { error: "Échec de la suppression" };

  revalidatePath("/admin/categories");
  return {};
}