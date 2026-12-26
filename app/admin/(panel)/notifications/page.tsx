import { createSupabaseAdmin } from "@/lib/supabase-server";
import NotificationForm from "./NotificationForm";

type Campaign = {
  id: string;
  title: string;
  target: string;
  sentCount: number;
  createdAt: string;
  clicks: { count: number }[] | null;
};

export default async function NotificationsPage() {
  const { data } = await createSupabaseAdmin()
    .from("NotificationCampaign")
    .select("id, title, target, sentCount, createdAt, clicks:NotificationClick(count)")
    .order("createdAt", { ascending: false })
    .limit(20);
  const rows = (data ?? []) as unknown as Campaign[];

  return (
    <div className="max-w-3xl">
      <h1 className="mb-1 text-2xl font-extrabold">Notifications</h1>
      <p className="mb-5 text-sm text-gray-600">
        Envoie une promotion aux téléphones qui ont activé les notifications. Teste d abord sur « Moi seulement ».
      </p>
      <NotificationForm />

      <h2 className="mb-3 mt-8 text-lg font-extrabold">Derniers envois</h2>
      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Titre</th>
              <th className="px-4 py-3">Pour</th>
              <th className="px-4 py-3">Envoyés</th>
              <th className="px-4 py-3">Clics</th>
              <th className="px-4 py-3">Taux</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                  Aucun envoi pour l instant.
                </td>
              </tr>
            )}
            {rows.map((c) => {
              const clicks = c.clicks?.[0]?.count ?? 0;
              const rate = c.sentCount > 0 ? `${Math.round((clicks / c.sentCount) * 100)} %` : "—";
              return (
                <tr key={c.id} className="border-t border-gray-100">
                  <td className="px-4 py-3">{new Date(c.createdAt).toLocaleString("fr-FR")}</td>
                  <td className="px-4 py-3 font-bold">{c.title}</td>
                  <td className="px-4 py-3">{c.target === "all" ? "Tous" : "Moi"}</td>
                  <td className="px-4 py-3">{c.sentCount}</td>
                  <td className="px-4 py-3">{clicks}</td>
                  <td className="px-4 py-3">{rate}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}