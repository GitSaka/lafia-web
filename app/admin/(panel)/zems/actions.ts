"use server";

import { createSupabaseAdmin, getAdminUserId } from "@/lib/supabase-server";
import { revalidatePath } from "next/cache";

export type ZemInput = {
  name: string;
  phone: string;
  neighborhood: string;
  latitude: number | null;
  longitude: number | null;
};

export type ZemResult = { ok: true } | { error: string };

type Clean = {
  name: string;
  phone: string;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
};

// Limites approximatives du Bénin : sert à repérer une latitude/longitude inversée
const BENIN = { latMin: 6.1, latMax: 12.5, lngMin: 0.7, lngMax: 3.9 };

function clean(input: ZemInput): Clean | { error: string } {
  const name = (input.name ?? "").trim();
  if (name.length < 2) return { error: "Écris le nom du zem." };
  if (name.length > 60) return { error: "Le nom est trop long (60 lettres maximum)." };

  let phone = String(input.phone ?? "").replace(/\D/g, "");
  if (phone.length === 13 && phone.startsWith("229")) phone = phone.slice(3);
  if (phone.length !== 10) {
    return { error: "Le numéro doit avoir 10 chiffres (ex : 01 40 03 33 44)." };
  }

  const neighborhood = (input.neighborhood ?? "").trim().slice(0, 80) || null;

  const { latitude, longitude } = input;
  const hasLat = typeof latitude === "number" && Number.isFinite(latitude);
  const hasLng = typeof longitude === "number" && Number.isFinite(longitude);
  if (hasLat !== hasLng) {
    return { error: "Donne la latitude et la longitude ensemble, ou aucune des deux." };
  }
  if (hasLat && hasLng) {
    const lat = latitude as number;
    const lng = longitude as number;
    if (
      lat < BENIN.latMin ||
      lat > BENIN.latMax ||
      lng < BENIN.lngMin ||
      lng > BENIN.lngMax
    ) {
      return {
        error:
          "Cette position n'est pas au Bénin. Vérifie l'ordre : latitude d'abord (environ 6.5), puis longitude (environ 2.6).",
      };
    }
    return { name, phone, neighborhood, latitude: lat, longitude: lng };
  }

  return { name, phone, neighborhood, latitude: null, longitude: null };
}

function isCleanOk(c: Clean | { error: string }): c is Clean {
  return !("error" in c);
}

export async function createZem(input: ZemInput): Promise<ZemResult> {
  if (!(await getAdminUserId())) return { error: "Non autorisé." };

  const c = clean(input);
  if (!isCleanOk(c)) return c;

  const now = new Date().toISOString();
  const sb = createSupabaseAdmin();
  const { error } = await sb.from("Zem").insert({
    name: c.name,
    phone: c.phone,
    neighborhood: c.neighborhood,
    latitude: c.latitude,
    longitude: c.longitude,
    positionUpdatedAt: c.latitude !== null ? now : null,
    isActive: true,
    updatedAt: now,
  });
  if (error) return { error: "Ajout impossible. Réessaie." };

  revalidatePath("/admin/zems");
  return { ok: true };
}

export async function updateZem(id: string, input: ZemInput): Promise<ZemResult> {
  if (!(await getAdminUserId())) return { error: "Non autorisé." };
  if (typeof id !== "string" || !id) return { error: "Zem introuvable." };

  const c = clean(input);
  if (!isCleanOk(c)) return c;

  const now = new Date().toISOString();
  const sb = createSupabaseAdmin();
  const { error } = await sb
    .from("Zem")
    .update({
      name: c.name,
      phone: c.phone,
      neighborhood: c.neighborhood,
      latitude: c.latitude,
      longitude: c.longitude,
      positionUpdatedAt: c.latitude !== null ? now : null,
      updatedAt: now,
    })
    .eq("id", id);
  if (error) return { error: "Modification impossible. Réessaie." };

  revalidatePath("/admin/zems");
  return { ok: true };
}

export async function setZemActive(id: string, active: boolean): Promise<ZemResult> {
  if (!(await getAdminUserId())) return { error: "Non autorisé." };
  if (typeof id !== "string" || !id) return { error: "Zem introuvable." };

  const sb = createSupabaseAdmin();
  const { error } = await sb
    .from("Zem")
    .update({ isActive: !!active, updatedAt: new Date().toISOString() })
    .eq("id", id);
  if (error) return { error: "Changement impossible. Réessaie." };

  revalidatePath("/admin/zems");
  return { ok: true };
}

export async function deleteZem(id: string): Promise<ZemResult> {
  if (!(await getAdminUserId())) return { error: "Non autorisé." };
  if (typeof id !== "string" || !id) return { error: "Zem introuvable." };

  const sb = createSupabaseAdmin();
  const { error } = await sb.from("Zem").delete().eq("id", id);
  if (error) return { error: "Suppression impossible. Réessaie." };

  revalidatePath("/admin/zems");
  return { ok: true };
}