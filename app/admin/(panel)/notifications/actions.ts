"use server";

import { createSupabaseAdmin, getAdminUserId } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";

type Target = "me" | "all";
type ExpoTicket = {
  status?: "ok" | "error";
  details?: { error?: string };
};

// Lit les jetons (par pages de 1000, car Supabase limite chaque lecture)
async function loadTokens(target: Target, adminId: string): Promise<string[]> {
  const sb = createSupabaseAdmin();
  const PAGE = 1000;
  const all: string[] = [];

  for (let from = 0; ; from += PAGE) {
    let q = sb
      .from("PushToken")
      .select("token")
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (target === "me") q = q.eq("userId", adminId);

    const { data, error } = await q;
    if (error) throw new Error("Lecture des jetons impossible");
    (data ?? []).forEach((r: { token: string }) => all.push(r.token));
    if (!data || data.length < PAGE) break;
  }

  return Array.from(new Set(all)).filter((t) =>
    /^Expo(nent)?PushToken\[.+\]$/.test(t),
  );
}

export async function countRecipients(target: Target) {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");
  return (await loadTokens(target === "all" ? "all" : "me", adminId)).length;
}

export async function sendPromo(input: {
  target: Target;
  title: string;
  body: string;
  productId?: string;
}): Promise<
  | { error: string }
  | { total: number; ok: number; failed: number; removed: number; hasImage: boolean }
> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const title = input.title.trim();
  const body = input.body.trim();
  const productId = input.productId?.trim() || undefined;
  const target: Target = input.target === "all" ? "all" : "me";

  if (!title || !body) return { error: "Le titre et le message sont obligatoires." };
  if (title.length > 60) return { error: "Titre trop long (60 caractères maximum)." };
  if (body.length > 180) return { error: "Message trop long (180 caractères maximum)." };

  const tokens = await loadTokens(target, adminId);
  if (tokens.length === 0)
    return { total: 0, ok: 0, failed: 0, removed: 0, hasImage: false };

  const sb = createSupabaseAdmin();

  // Photo du produit : sa première image, si on a un identifiant
  let image: string | undefined;
  if (productId) {
    const { data: prod } = await sb
      .from("Product")
      .select("images")
      .eq("id", productId)
      .maybeSingle();
    if (!prod) return { error: "Produit introuvable : vérifie l'identifiant." };
    const first = prod.images?.[0];
    if (typeof first === "string" && first.startsWith("https://")) image = first;
  }

  // Une ligne "campagne" par envoi : sert à compter les clics
  const { data: campaign, error: campErr } = await sb
    .from("NotificationCampaign")
    .insert({ title, body, productId: productId ?? null, target, sentCount: 0 })
    .select("id")
    .single();
  if (campErr || !campaign) return { error: "Impossible de créer la campagne." };
  const campaignId: string = campaign.id;

  let ok = 0;
  let failed = 0;
  const dead: string[] = [];

  // Expo accepte 100 messages par envoi
  for (let i = 0; i < tokens.length; i += 100) {
    const chunk = tokens.slice(i, i + 100);
    const messages = chunk.map((to) => ({
      to,
      title,
      body,
      channelId: "promos",
      ...(image ? { richContent: { image } } : {}),
      data: { type: "promo", campaignId, ...(productId ? { productId } : {}) },
    }));

    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(messages),
      });
      const json = await res.json();
      const tickets: ExpoTicket[] = Array.isArray(json?.data)
        ? (json.data as ExpoTicket[])
        : [];
      if (tickets.length === 0) {
        failed += chunk.length;
        continue;
      }
      tickets.forEach((t, idx) => {
        if (t?.status === "ok") ok++;
        else {
          failed++;
          // Téléphone désinstallé ou jeton périmé : on le retire de la base
          if (t?.details?.error === "DeviceNotRegistered") dead.push(chunk[idx]);
        }
      });
    } catch {
      failed += chunk.length;
    }
  }

  await sb.from("NotificationCampaign").update({ sentCount: ok }).eq("id", campaignId);
  revalidatePath("/admin/notifications");

  let removed = 0;
  if (dead.length > 0) {
    const { error } = await sb.from("PushToken").delete().in("token", dead);
    if (!error) removed = dead.length;
  }

  return { total: tokens.length, ok, failed, removed, hasImage: !!image };
}