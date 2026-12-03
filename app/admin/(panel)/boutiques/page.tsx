import Link from "next/link";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import VerifyButton from "./VerifyButton";
import OpenButton from "./OpenButton";


type StoreRow = {
  id: string;
  name: string;
  isVerified: boolean;
  isOpen: boolean;
  createdAt: string;
  contactPhone: string | null;
  owner: { name: string | null; phoneNumber: string } | null;
  market: { name: string } | null;
  products: { count: number }[] | null;
    neighborhoodId: string | null;
};


export default async function BoutiquesPage({
  searchParams,
}: {
  searchParams: Promise<{ filtre?: string; q?: string }>;
}) {
  const { filtre, q } = await searchParams;

  let query = createSupabaseAdmin()
    .from("Store")
    .select(
      "id, name, isVerified, isOpen, createdAt, contactPhone, neighborhoodId, owner:User!Store_userId_fkey(name, phoneNumber), market:Market(name), products:Product(count)",
    )
    .order("createdAt", { ascending: false });

  if (filtre === "a-verifier") query = query.eq("isVerified", false);

  const { data, error } = await query;
  if (error) return <p className="font-bold text-red-600">Erreur : {error.message}</p>;

    const nbIds = Array.from(
    new Set(
      ((data ?? []) as unknown as StoreRow[])
        .map((s) => s.neighborhoodId)
        .filter((v): v is string => !!v),
    ),
  );
  const nbName = new Map<string, string>();
  if (nbIds.length > 0) {
    const { data: nbs } = await createSupabaseAdmin()
      .from("Neighborhood")
      .select("id, name")
      .in("id", nbIds);
    ((nbs ?? []) as { id: string; name: string }[]).forEach((n) => nbName.set(n.id, n.name));
  }

  const term = (q || "").trim().toLowerCase();
  const rows = ((data ?? []) as unknown as StoreRow[]).filter((s) => {
    if (!term) return true;
    return [s.name, s.owner?.name, s.owner?.phoneNumber, s.contactPhone]
      .filter((v): v is string => !!v)
      .some((v) => v.toLowerCase().includes(term));
  });

  const tab = (active: boolean) =>
    `rounded-full px-4 py-1.5 text-sm font-bold ${active ? "bg-brand text-white" : "border border-gray-300 text-gray-700"}`;

  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">Boutiques ({rows.length})</h1>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/admin/boutiques" className={tab(filtre !== "a-verifier")}>
          Toutes
        </Link>
        <Link href="/admin/boutiques?filtre=a-verifier" className={tab(filtre === "a-verifier")}>
          À vérifier
        </Link>
        <form className="ml-auto flex gap-2">
          {filtre && <input type="hidden" name="filtre" value={filtre} />}
          <input
            name="q"
            defaultValue={q || ""}
            placeholder="Nom, propriétaire, téléphone"
            className="rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <button type="submit" className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-bold">
            Chercher
          </button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Boutique</th>
              <th className="px-4 py-3">Propriétaire</th>
              <th className="px-4 py-3">Lieu</th>
              <th className="px-4 py-3">Produits</th>
              <th className="px-4 py-3">Créée le</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  Aucune boutique.
                </td>
              </tr>
            )}
            {rows.map((s) => (
              <tr key={s.id} className="border-t border-gray-100">
                <td className="px-4 py-3 font-bold">
                  <Link href={`/admin/boutiques/${s.id}`} className="text-brand hover:underline">
                    {s.name}
                  </Link>
                  {!s.isOpen && <span className="ml-2 text-xs font-normal text-gray-500">(fermée)</span>}
                </td>
                <td className="px-4 py-3">
                  {s.owner?.name || "—"}
                  <div className="text-xs text-gray-500">{s.owner?.phoneNumber || s.contactPhone || ""}</div>
                </td>
                                <td className="px-4 py-3">
                  {s.market?.name ? (
                    s.market.name
                  ) : s.neighborhoodId && nbName.get(s.neighborhoodId) ? (
                    <>
                      {nbName.get(s.neighborhoodId)}
                      <div className="text-xs text-gray-500">quartier</div>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">{s.products?.[0]?.count ?? 0}</td>
                <td className="px-4 py-3">{new Date(s.createdAt).toLocaleDateString("fr-FR")}</td>
                <td className="px-4 py-3">
                  {s.isVerified ? (
                    <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-700">
                      Vérifiée
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">
                      À vérifier
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap gap-2">

                  <VerifyButton storeId={s.id} verified={s.isVerified} name={s.name} />
                   <OpenButton storeId={s.id} open={s.isOpen !== false} name={s.name} />
                    </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}