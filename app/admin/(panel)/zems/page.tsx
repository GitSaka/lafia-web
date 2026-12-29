import { connection } from "next/server";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import ZemForm, { ZemRow, type ZemItem } from "./ZemForm";

type Row = {
  id: string;
  name: string;
  phone: string;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
  positionUpdatedAt: string | null;
  isActive: boolean;
};

// Date lisible, à l'heure du Bénin
function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Africa/Porto-Novo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function ZemsPage() {
  await connection();

  const sb = createSupabaseAdmin();
  const { data } = await sb
    .from("Zem")
    .select("id, name, phone, neighborhood, latitude, longitude, positionUpdatedAt, isActive")
    .order("createdAt", { ascending: false });

  const zems: ZemItem[] = ((data ?? []) as Row[]).map((z) => ({
    id: z.id,
    name: z.name,
    phone: z.phone,
    neighborhood: z.neighborhood,
    latitude: z.latitude,
    longitude: z.longitude,
    positionAt: formatDate(z.positionUpdatedAt),
    isActive: z.isActive,
  }));

  const actifs = zems.filter((z) => z.isActive).length;

  return (
    <div className="max-w-5xl">
      <h1 className="mb-1 text-2xl font-extrabold">Zems</h1>
      <p className="mb-5 text-sm text-gray-600">
        Les zems que les acheteurs verront dans l&apos;app, triés par distance.
        Un zem désactivé n&apos;est plus visible.
      </p>

      <h2 className="mb-3 text-lg font-extrabold">Ajouter un zem</h2>
      <ZemForm />

      <h2 className="mb-3 mt-8 text-lg font-extrabold">
        Liste ({zems.length}, dont {actifs} actif{actifs > 1 ? "s" : ""})
      </h2>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Nom</th>
              <th className="px-4 py-3">Téléphone</th>
              <th className="px-4 py-3">Quartier</th>
              <th className="px-4 py-3">Position</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {zems.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  Aucun zem pour l&apos;instant.
                </td>
              </tr>
            )}
            {zems.map((z) => (
              <ZemRow key={z.id} zem={z} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}