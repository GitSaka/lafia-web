import type { ReactNode } from "react";
// + copie ici l'import de createSupabaseAdmin
import AddForm from "./AddForm";
import Item from "./Item";
import { createSupabaseAdmin } from "@/lib/supabase-server";

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-xl border border-gray-200 bg-gray-50">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="text-base font-extrabold text-gray-900">
          {title} ({count})
        </span>
        <span className="text-gray-500 transition-transform group-open:rotate-90">▸</span>
      </summary>
      <div className="space-y-3 p-3 pt-0">{children}</div>
    </details>
  );
}

export default async function LieuxPage() {
  const db = createSupabaseAdmin();
  const [c, m, n, z] = await Promise.all([
    db.from("City").select("id, name, department").order("name"),
    db.from("Market").select("id, name, cityId").order("name"),
    db.from("Neighborhood").select("id, name, cityId").order("name"),
    db.from("MarketZone").select("id, name, marketId").order("name"),
  ]);

  const cities = c.data ?? [];
  const markets = m.data ?? [];
  const hoods = n.data ?? [];
  const zones = z.data ?? [];
  const cityName = new Map<string, string>(cities.map((x) => [x.id, x.name]));

  const box = "rounded-xl border border-gray-200 bg-white";

  return (
    <div className="space-y-3">
      <h1 className="mb-2 text-xl font-extrabold text-gray-900">Lieux</h1>

      <Section title="Villes" count={cities.length}>
        <AddForm kind="city" title="Ajouter une ville" placeholder="Ex : Ouidah" withDepartment />
        <div className={box}>
          {cities.map((x) => (
            <Item key={x.id} kind="city" id={x.id} name={x.name} sub={x.department ?? ""} />
          ))}
        </div>
      </Section>

      <Section title="Quartiers" count={hoods.length}>
        <AddForm
          kind="neighborhood"
          title="Ajouter un quartier"
          placeholder="Ex : Adjara"
          parents={cities}
          parentLabel="Ville"
          withCoords
        />
        <div className={box}>
          {hoods.map((x) => (
            <Item
              key={x.id}
              kind="neighborhood"
              id={x.id}
              name={x.name}
              sub={cityName.get(x.cityId) ?? ""}
            />
          ))}
        </div>
      </Section>

      <Section title="Marchés" count={markets.length}>
        <AddForm
          kind="market"
          title="Ajouter un marché"
          placeholder="Ex : Marché Ouando"
          parents={cities}
          parentLabel="Ville"
          withCoords
        />
        <div className={box}>
          {markets.map((x) => (
            <Item
              key={x.id}
              kind="market"
              id={x.id}
              name={x.name}
              sub={cityName.get(x.cityId) ?? ""}
            />
          ))}
        </div>
      </Section>

      <Section title="Zones de marché" count={zones.length}>
        <AddForm
          kind="zone"
          title="Ajouter une zone dans un marché"
          placeholder="Ex : Allée 3"
          parents={markets}
          parentLabel="Marché"
        />
        {markets.map((mk) => {
          const list = zones.filter((zz) => zz.marketId === mk.id);
          return (
            <details key={mk.id} className={`group ${box}`}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-bold text-gray-900">
                  {mk.name} <span className="font-normal text-gray-500">({list.length})</span>
                </span>
                <span className="text-gray-500 transition-transform group-open:rotate-90">▸</span>
              </summary>
              <div className="border-t border-gray-100">
                {list.length === 0 ? (
                  <p className="px-4 py-2.5 text-xs text-gray-400">Aucune zone</p>
                ) : (
                  list.map((zz) => <Item key={zz.id} kind="zone" id={zz.id} name={zz.name} />)
                )}
              </div>
            </details>
          );
        })}
      </Section>
    </div>
  );
}