"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseAdmin, getAdminUserId } from "@/lib/supabase-server";

export async function setVerified(storeId: string, value: boolean) {
  // On revérifie TOUJOURS ici : ne jamais faire confiance au bouton de la page
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const { error } = await createSupabaseAdmin()
    .from("Store")
    .update({ isVerified: value, updatedAt: new Date().toISOString() })
    .eq("id", storeId);

  if (error) throw new Error("Échec de la mise à jour");
  revalidatePath("/admin/boutiques");
}

export async function setOpen(storeId: string, value: boolean) {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const { error } = await createSupabaseAdmin()
    .from("Store")
    .update({ isOpen: value, updatedAt: new Date().toISOString() })
    .eq("id", storeId);

  if (error) throw new Error("Échec de la mise à jour");
  revalidatePath("/admin/boutiques");
  revalidatePath(`/admin/boutiques/${storeId}`);
}