import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

// Client "personne connectée" : lit la session dans les cookies
export async function createSupabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(list) {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // appelé depuis un composant serveur : on ignore
          }
        },
      },
    },
  );
}

// Client "administrateur" : clé service_role. SERVEUR UNIQUEMENT, jamais dans un composant "use client"
export function createSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// Retourne l'id de la personne connectée SI elle est ADMIN dans la base, sinon null
export async function getAdminUserId(): Promise<string | null> {
  const sb = await createSupabaseServer();
  const { data } = await sb.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const { data: row } = await createSupabaseAdmin()
    .from("User")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  return row?.role === "ADMIN" ? user.id : null;
}