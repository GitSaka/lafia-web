"use server";

import { redirect } from "next/navigation";
import { createSupabaseServer, getAdminUserId } from "@/lib/supabase-server";

export async function loginAction(
  _prev: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  const phone = String(formData.get("phone") || "").replace(/[^\d+]/g, "");
  const password = String(formData.get("password") || "");
  const message = "Numéro ou mot de passe incorrect.";

  if (phone.length < 8 || !password) return { error: message };

  const sb = await createSupabaseServer();
  const { error } = await sb.auth.signInWithPassword({
    email: `${phone}@lafia.com`,
    password,
  });
  if (error) return { error: message };

  // Connecté, mais est-ce un administrateur ?
  const adminId = await getAdminUserId();
  if (!adminId) {
    await sb.auth.signOut();
    return { error: message }; // même message : on ne révèle rien
  }

  redirect("/admin/boutiques");
}