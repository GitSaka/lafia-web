"use server";

import { createSupabaseAdmin, getAdminUserId } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";
// + copie ici les imports de getAdminUserId et createSupabaseAdmin

export type Kind = "city" | "market" | "neighborhood" | "zone";
type R = { error?: string };
type Db = ReturnType<typeof createSupabaseAdmin>;

const TABLE: Record<Kind, string> = {
  city: "City",
  market: "Market",
  neighborhood: "Neighborhood",
  zone: "MarketZone",
};

async function getDb(): Promise<Db> {
  const adminId = await getAdminUserId();
  if (!adminId) throw new Error("Non autorisé");
  return createSupabaseAdmin();
}

function clean(s: string | undefined) {
  return (s ?? "").trim().replace(/\s+/g, " ").replace(/[%_]/g, "");
}

function coords(lat?: string, lng?: string) {
  const a = (lat ?? "").trim().replace(",", ".");
  const b = (lng ?? "").trim().replace(",", ".");
  if (!a && !b) return { latitude: null, longitude: null };
  const x = Number(a);
  const y = Number(b);
  if (!a || !b || Number.isNaN(x) || Number.isNaN(y)) return null;
  if (x < -90 || x > 90 || y < -180 || y > 180) return null;
  return { latitude: x, longitude: y };
}

async function exists(
  db: Db,
  table: string,
  name: string,
  extra?: { col: string; val: string },
  excludeId?: string
) {
  let q = db.from(table).select("id").ilike("name", name).limit(1);
  if (extra) q = q.eq(extra.col, extra.val);
  if (excludeId) q = q.neq("id", excludeId);
  const { data } = await q;
  return !!data && data.length > 0;
}

export async function addPlace(
  kind: Kind,
  f: { name: string; parentId?: string; department?: string; lat?: string; lng?: string }
): Promise<R> {
  const db = await getDb();
  const name = clean(f.name);
  if (name.length < 2 || name.length > 60) return { error: "Nom trop court ou trop long" };

  const gps = coords(f.lat, f.lng);
  if (!gps) return { error: "Coordonnées invalides (mets les deux nombres, ex : 6.49 et 2.62)" };

  const id = crypto.randomUUID();

  if (kind === "city") {
    if (await exists(db, "City", name)) return { error: "Cette ville existe déjà" };
    const dep = clean(f.department);
    const { error } = await db
      .from("City")
      .insert({ id, name, department: dep || null });
    if (error) return { error: "Échec de l'ajout" };
  } else if (kind === "market") {
    if (!f.parentId) return { error: "Choisis la ville" };
    const { data: city } = await db
      .from("City")
      .select("department")
      .eq("id", f.parentId)
      .maybeSingle();
    if (!city) return { error: "Ville introuvable" };
    if (await exists(db, "Market", name)) return { error: "Ce marché existe déjà" };
    const row: Record<string, unknown> = { id, name, cityId: f.parentId, ...gps };
    if (city.department) row.department = city.department;
    const { error } = await db.from("Market").insert(row);
    if (error) return { error: "Échec de l'ajout" };
  } else if (kind === "neighborhood") {
    if (!f.parentId) return { error: "Choisis la ville" };
    if (await exists(db, "Neighborhood", name)) return { error: "Ce quartier existe déjà" };
    const { error } = await db
      .from("Neighborhood")
      .insert({ id, name, cityId: f.parentId, ...gps });
    if (error) return { error: "Échec de l'ajout" };
  } else {
    if (!f.parentId) return { error: "Choisis le marché" };
    if (await exists(db, "MarketZone", name, { col: "marketId", val: f.parentId }))
      return { error: "Cette zone existe déjà dans ce marché" };
    const { error } = await db
      .from("MarketZone")
      .insert({ id, name, marketId: f.parentId, ...gps });
    if (error) return { error: "Échec de l'ajout" };
  }

  revalidatePath("/admin/lieux");
  return {};
}

export async function renamePlace(kind: Kind, id: string, newName: string): Promise<R> {
  const db = await getDb();
  const name = clean(newName);
  if (name.length < 2 || name.length > 60) return { error: "Nom trop court ou trop long" };

  const table = TABLE[kind];
  let extra: { col: string; val: string } | undefined;
  if (kind === "zone") {
    const { data: z } = await db.from("MarketZone").select("marketId").eq("id", id).maybeSingle();
    if (!z) return { error: "Zone introuvable" };
    extra = { col: "marketId", val: z.marketId };
  }
  if (await exists(db, table, name, extra, id)) return { error: "Ce nom existe déjà" };

  const { error } = await db.from(table).update({ name }).eq("id", id);
  if (error) return { error: "Échec de la modification" };

  revalidatePath("/admin/lieux");
  return {};
}