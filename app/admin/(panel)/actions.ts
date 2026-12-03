"use server";

import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";

export async function logoutAction() {
  const sb = await createSupabaseServer();
  await sb.auth.signOut();
  redirect("/admin/login");
}