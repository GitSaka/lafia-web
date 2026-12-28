"use server";

import { createSupabaseAdmin, getAdminUserId } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";

// Qui reçoit la notification
export type Audience =
  | { kind: "me" }
  | { kind: "all" }
  | { kind: "radius"; km: number }
  | { kind: "city"; cityId: string };

type ExpoTicket = {
  status?: "ok" | "error";
  details?: { error?: string };
};

type UserPos = { id: string; latitude: number; longitude: number };
type CityPos = { id: string; name: string; latitude: number; longitude: number };
type Resolved = { tokens: string[]; label: string } | { error: string };

// Un client appartient à la ville la plus proche, mais pas au-delà de cette distance
const MAX_CITY_KM = 30;

// Distance en km entre deux points GPS (formule de Haversine)
function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Tous les clients qui ont une position (par pages de 1000)
async function loadUsersWithPosition(): Promise<UserPos[]> {
  const sb = createSupabaseAdmin();
  const PAGE = 1000;
  const all: UserPos[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("User")
      .select("id, latitude, longitude")
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Lecture des clients impossible");
    (data ?? []).forEach((u: UserPos) => all.push(u));
    if (!data || data.length < PAGE) break;
  }
  return all;
}

// Jetons, éventuellement limités à un groupe de clients
async function loadTokens(userIds: Set<string> | null): Promise<string[]> {
  const sb = createSupabaseAdmin();
  const PAGE = 1000;
  const all: string[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("PushToken")
      .select("token, userId")
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Lecture des jetons impossible");
    (data ?? []).forEach((r: { token: string; userId: string }) => {
      if (!userIds || userIds.has(r.userId)) all.push(r.token);
    });
    if (!data || data.length < PAGE) break;
  }

  return Array.from(new Set(all)).filter((t) =>
    /^Expo(nent)?PushToken\[.+\]$/.test(t),
  );
}

// Transforme "pour qui" en liste de jetons + un texte pour l'historique
async function resolveAudience(
  audience: Audience,
  adminId: string,
  productId?: string,
): Promise<Resolved> {
  const sb = createSupabaseAdmin();

  if (audience.kind === "me") {
    return { tokens: await loadTokens(new Set([adminId])), label: "me" };
  }

  if (audience.kind === "all") {
    return { tokens: await loadTokens(null), label: "all" };
  }

  if (audience.kind === "radius") {
    const km = Math.round(audience.km);
    if (!(km >= 1 && km <= 100))
      return { error: "Rayon invalide (entre 1 et 100 km)." };
    if (!productId)
      return {
        error: "Pour « près de la boutique », colle l'identifiant d'un produit.",
      };

    const { data: prod } = await sb
      .from("Product")
      .select("storeId")
      .eq("id", productId)
      .maybeSingle();
    if (!prod) return { error: "Produit introuvable : vérifie l'identifiant." };

    const { data: store } = await sb
      .from("Store")
      .select("latitude, longitude")
      .eq("id", prod.storeId)
      .maybeSingle();
    if (!store || store.latitude == null || store.longitude == null)
      return { error: "Cette boutique n'a pas de position enregistrée." };

    const users = await loadUsersWithPosition();
    const ids = new Set(
      users
        .filter(
          (u) =>
            distanceKm(store.latitude, store.longitude, u.latitude, u.longitude) <= km,
        )
        .map((u) => u.id),
    );
    return { tokens: await loadTokens(ids), label: `radius:${km}km` };
  }

  // Toute une ville
  const { data: cities, error: cityErr } = await sb
    .from("City")
    .select("id, name, latitude, longitude")
    .not("latitude", "is", null)
    .not("longitude", "is", null);
  if (cityErr) return { error: "Lecture des villes impossible." };

  const list = (cities ?? []) as CityPos[];
  const wanted = list.find((c) => c.id === audience.cityId);
  if (!wanted) return { error: "Ville introuvable ou sans position." };

  const users = await loadUsersWithPosition();
  const ids = new Set<string>();
  for (const u of users) {
    let best: CityPos | null = null;
    let bestKm = Infinity;
    for (const c of list) {
      const d = distanceKm(c.latitude, c.longitude, u.latitude, u.longitude);
      if (d < bestKm) {
        bestKm = d;
        best = c;
      }
    }
    if (best && best.id === wanted.id && bestKm <= MAX_CITY_KM) ids.add(u.id);
  }
  return { tokens: await loadTokens(ids), label: `city:${wanted.name}` };
}

export async function countRecipients(input: {
  audience: Audience;
  productId?: string;
}): Promise<{ count: number } | { error: string }> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const r = await resolveAudience(
    input.audience,
    adminId,
    input.productId?.trim() || undefined,
  );
  if ("error" in r) return { error: r.error };
  return { count: r.tokens.length };
}

export async function sendPromo(input: {
  audience: Audience;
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

  if (!title || !body) return { error: "Le titre et le message sont obligatoires." };
  if (title.length > 60) return { error: "Titre trop long (60 caractères maximum)." };
  if (body.length > 180) return { error: "Message trop long (180 caractères maximum)." };

  const resolved = await resolveAudience(input.audience, adminId, productId);
  if ("error" in resolved) return { error: resolved.error };

  const { tokens, label } = resolved;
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
    .insert({ title, body, productId: productId ?? null, target: label, sentCount: 0 })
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
      priority: "high",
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

/* ------------------------------------------------------------------ */
/* Recherche : d'abord la boutique, ensuite son produit                */
/* ------------------------------------------------------------------ */

export type StoreHit = {
  id: string;
  name: string;
  phone: string | null;
  picture: string | null;
};

export type ProductHit = {
  id: string;
  title: string;
  price: number;
  image: string | null;
  createdAt: string;
};

// Enlève les caractères qui ont un sens spécial dans une recherche
function cleanText(t: string) {
  return t.replace(/[%_\\,()*]/g, " ").replace(/\s+/g, " ").trim();
}

// Boutiques par nom, ou par numéro de téléphone si on tape surtout des chiffres
export async function searchStores(q: string): Promise<StoreHit[]> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");

  const raw = q.trim();
  if (raw.length < 2) return [];

  const sb = createSupabaseAdmin();
  let query = sb
    .from("Store")
    .select("id, name, contactPhone, shopPicture")
    .or("isDeleted.is.null,isDeleted.eq.false")
    .order("name", { ascending: true })
    .limit(8);

  const digits = raw.replace(/\D/g, "");
  const looksLikePhone = /^[\d\s+().-]+$/.test(raw) && digits.length >= 3;

  if (looksLikePhone) {
    // +229 devant un numéro à 10 chiffres : on l'enlève
    const d = digits.startsWith("229") && digits.length > 10 ? digits.slice(3) : digits;
    query = query.ilike("contactPhone", `%${d}%`);
  } else {
    const name = cleanText(raw);
    if (name.length < 2) return [];
    query = query.ilike("name", `%${name}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error("Recherche impossible");

  return (data ?? []).map(
    (s: { id: string; name: string; contactPhone: string | null; shopPicture: string | null }) => ({
      id: s.id,
      name: s.name,
      phone: s.contactPhone ?? null,
      picture:
        typeof s.shopPicture === "string" && s.shopPicture.startsWith("https://")
          ? s.shopPicture
          : null,
    }),
  );
}

// Produits disponibles d'une boutique : les plus récents d'abord, filtre par nom possible
export async function listStoreProducts(
  storeId: string,
  q?: string,
): Promise<{ items: ProductHit[]; more: boolean }> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");
  if (!storeId) return { items: [], more: false };

  const sb = createSupabaseAdmin();
  let query = sb
    .from("Product")
    .select("id, title, priceFCFA, images, createdAt")
    .eq("storeId", storeId)
    .eq("isAvailable", true)
    .order("createdAt", { ascending: false })
    .limit(9); // 9 demandés pour savoir s'il y en a plus que 8

  const name = cleanText(q ?? "");
  if (name.length >= 1) query = query.ilike("title", `%${name}%`);

  const { data, error } = await query;
  if (error) throw new Error("Lecture des produits impossible");

  const rows = (data ?? []) as {
    id: string;
    title: string;
    priceFCFA: number;
    images: string[] | null;
    createdAt: string;
  }[];

  const items: ProductHit[] = rows.slice(0, 8).map((p) => {
    const first = p.images?.[0];
    return {
      id: p.id,
      title: p.title,
      price: p.priceFCFA,
      image: typeof first === "string" && first.startsWith("https://") ? first : null,
      createdAt: p.createdAt,
    };
  });

  return { items, more: rows.length > 8 };
}