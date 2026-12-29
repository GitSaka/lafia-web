import { createSupabaseAdmin } from "@/lib/supabase-server";
import { connection } from "next/server";

type SeenUser = {
  id: string;
  name: string | null;
  phoneNumber: string | null;
  lastSeenAt: string;
};

type Stats = {
  now: number;
  total: number;
  online: number;
  day: number;
  week: number;
  month: number;
  never: number;
  recent: SeenUser[];
};

// Tout ce qui lit l'heure est ici, hors de l'affichage de la page
async function loadStats(): Promise<Stats> {
  const sb = createSupabaseAdmin();
  const now = Date.now();
  const since = (minutes: number) =>
    new Date(now - minutes * 60 * 1000).toISOString();

  const countSince = async (minutes: number) => {
    const { count } = await sb
      .from("User")
      .select("id", { count: "exact", head: true })
      .gte("lastSeenAt", since(minutes));
    return count ?? 0;
  };

  const [online, day, week, month, totalRes, neverRes, recentRes] =
    await Promise.all([
      countSince(10),
      countSince(24 * 60),
      countSince(7 * 24 * 60),
      countSince(30 * 24 * 60),
      sb.from("User").select("id", { count: "exact", head: true }),
      sb
        .from("User")
        .select("id", { count: "exact", head: true })
        .is("lastSeenAt", null),
      sb
        .from("User")
        .select("id, name, phoneNumber, lastSeenAt")
        .not("lastSeenAt", "is", null)
        .order("lastSeenAt", { ascending: false })
        .limit(30),
    ]);

  return {
    now,
    total: totalRes.count ?? 0,
    online,
    day,
    week,
    month,
    never: neverRes.count ?? 0,
    recent: (recentRes.data ?? []) as SeenUser[],
  };
}

function ago(iso: string, now: number) {
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (min < 2) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
}

function Card({
  label,
  value,
  hint,
  green,
}: {
  label: string;
  value: number;
  hint: string;
  green?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex items-center gap-2 text-xs font-bold uppercase text-gray-500">
        {green && <span className="h-2 w-2 rounded-full bg-green-500" />}
        {label}
      </div>
      <div className="mt-1 text-3xl font-extrabold">{value}</div>
      <div className="mt-1 text-xs text-gray-500">{hint}</div>
    </div>
  );
}

export default async function ActiveUsersPage() {
  await connection();
  const s = await loadStats();

  return (
    <div className="max-w-5xl">
      <h1 className="mb-1 text-2xl font-extrabold">Utilisateurs actifs</h1>
      <p className="mb-5 text-sm text-gray-600">
        Basé sur la dernière ouverture de l&apos;app. « En ligne » veut dire vu
        il y a moins de 10 minutes.
      </p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Card label="En ligne" value={s.online} hint="moins de 10 min" green />
        <Card label="24 heures" value={s.day} hint="dernières 24 h" />
        <Card label="7 jours" value={s.week} hint="dernière semaine" />
        <Card label="30 jours" value={s.month} hint="dernier mois" />
      </div>

      <p className="mt-3 text-xs text-gray-500">
        {s.total} inscrits au total. {s.never} n&apos;ont pas encore ouvert la
        version qui enregistre l&apos;activité.
      </p>

      <h2 className="mb-3 mt-8 text-lg font-extrabold">Vus récemment</h2>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Nom</th>
              <th className="px-4 py-3">Téléphone</th>
              <th className="px-4 py-3">Dernière activité</th>
            </tr>
          </thead>
          <tbody>
            {s.recent.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-gray-500">
                  Personne pour l&apos;instant.
                </td>
              </tr>
            )}
            {s.recent.map((u) => {
              const isOnline = s.now - new Date(u.lastSeenAt).getTime() < 10 * 60 * 1000;
              return (
                <tr key={u.id} className="border-t border-gray-100">
                  <td className="px-4 py-3 font-bold">
                    <span className="inline-flex items-center gap-2">
                      {isOnline && (
                        <span className="h-2 w-2 rounded-full bg-green-500" />
                      )}
                      {u.name || "Sans nom"}
                    </span>
                  </td>
                  <td className="px-4 py-3">{u.phoneNumber || "—"}</td>
                  <td className="px-4 py-3">{ago(u.lastSeenAt, s.now)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}