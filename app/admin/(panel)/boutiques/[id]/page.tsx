import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseAdmin } from "@/lib/supabase-server";
import VerifyButton from "../VerifyButton";
import OpenButton from "../OpenButton";

type Row = Record<string, unknown>;

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown) => (typeof v === "number" ? v : null);
const strs = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
const yesNo = (v: unknown) => (v === true ? "Oui" : v === false ? "Non" : null);
const F = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} F`;
const date = (v: unknown) =>
  typeof v === "string"
    ? new Date(v).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : null;

async function nameOf(table: string, id: unknown) {
  if (typeof id !== "string") return null;
  const { data } = await createSupabaseAdmin().from(table).select("name").eq("id", id).maybeSingle();
  return text((data as Row | null)?.name);
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h2 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-gray-500">{title}</h2>
      <dl>{children}</dl>
    </section>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex justify-between gap-4 border-t border-gray-100 py-2 text-sm first:border-t-0">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

export default async function StoreDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = createSupabaseAdmin();

  const { data: storeData } = await admin.from("Store").select("*").eq("id", id).maybeSingle();
  if (!storeData) notFound();
  const s = storeData as Row;
  const userId = text(s.userId);

  const [ownerRes, market, zone, hood, category, productsRes, walletRes, purchasesRes] =
    await Promise.all([
      userId
        ? admin.from("User").select("*").eq("id", userId).maybeSingle()
        : Promise.resolve({ data: null }),
      nameOf("Market", s.marketId),
      nameOf("MarketZone", s.zoneId),
      nameOf("Neighborhood", s.neighborhoodId),
      nameOf("Category", s.storeCategoryId),
      admin
        .from("Product")
        .select(
          "id, title, priceFCFA, promoPriceFCFA, isOnPromotion, images, isAvailable, allowTranche, maxTranches, stockQuantity, createdAt",
        )
        .eq("storeId", id)
        .order("createdAt", { ascending: false }),
      admin.from("Wallet").select("*").eq("storeId", id).maybeSingle(),
      userId
        ? admin.from("Purchase").select("id, paidAmount, status").eq("sellerId", userId)
        : Promise.resolve({ data: [] }),
    ]);

  const owner = (ownerRes.data ?? null) as unknown as Row | null;
  const products = (productsRes.data ?? []) as unknown as Row[];
  const wallet = (walletRes.data ?? null) as unknown as Row | null;
  const purchases = (purchasesRes.data ?? []) as unknown as Row[];

  const name = text(s.name) ?? "Boutique";
  const verified = s.isVerified === true;
  const lat = num(s.latitude);
  const lng = num(s.longitude);
  const gallery = strs(s.galleryImages);
  const picture = text(s.shopPicture);
  const video = text(s.presentationVideoUrl);
  const available = products.filter((p) => p.isAvailable === true).length;
  const encaisse = purchases.reduce((sum, p) => sum + (num(p.paidAmount) ?? 0), 0);
  const enCours = purchases.filter((p) => p.status === "active").length;
  const rating = num(s.rating);
  const reviews = num(s.reviewsCount);

  return (
    <div className="space-y-4">
      <Link href="/admin/boutiques" className="text-sm font-bold text-brand">
        ← Retour aux boutiques
      </Link>

      {/* En-tête */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-4">
        {picture && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={picture} alt={name} className="h-20 w-20 rounded-2xl object-cover" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold">{name}</h1>
          <div className="mt-1 flex flex-wrap gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                verified ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
              }`}
            >
              {verified ? "Vérifiée" : "À vérifier"}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                s.isOpen === false ? "bg-gray-200 text-gray-600" : "bg-blue-100 text-blue-700"
              }`}
            >
              {s.isOpen === false ? "Fermée" : "Ouverte"}
            </span>
          </div>
        </div>
                <div className="flex flex-wrap gap-2">
          <VerifyButton storeId={id} verified={verified} name={name} />
          <OpenButton storeId={id} open={s.isOpen !== false} name={name} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Propriétaire">
          <Info label="Nom" value={text(owner?.name)} />
          <Info
            label="Téléphone"
            value={
              text(owner?.phoneNumber) && (
                <a href={`tel:${owner?.phoneNumber}`} className="text-brand">
                  {String(owner?.phoneNumber)}
                </a>
              )
            }
          />
          <Info label="Rôle" value={text(owner?.role)} />
          <Info label="Inscrit le" value={date(owner?.createdAt)} />
        </Card>

        <Card title="Activité">
          <Info label="Produits" value={`${products.length} (${available} disponibles)`} />
          <Info label="Cagnottes" value={`${purchases.length} (${enCours} en cours)`} />
          <Info label="Déjà encaissé (cagnottes)" value={F(encaisse)} />
          <Info label="Solde retirable" value={num(wallet?.soldeRetirable) !== null ? F(num(wallet?.soldeRetirable)!) : null} />
          <Info label="Solde bloqué" value={num(wallet?.soldeBloque) !== null ? F(num(wallet?.soldeBloque)!) : null} />
        </Card>

        <Card title="Boutique">
          <Info label="Description" value={text(s.description)} />
          <Info label="Spécialité" value={text(s.specialty)} />
          <Info label="Catégorie" value={category} />
          <Info label="Généraliste" value={yesNo(s.isGeneralist)} />
          <Info
            label="Note"
            value={rating !== null ? `${rating} / 5${reviews !== null ? ` (${reviews} avis)` : ""}` : null}
          />
          <Info label="Livraison" value={yesNo(s.hasDelivery)} />
          <Info label="Rayon de livraison" value={num(s.deliveryRadiusKm) !== null ? `${num(s.deliveryRadiusKm)} km` : null} />
          <Info label="Créée le" value={date(s.createdAt)} />
          <Info label="Modifiée le" value={date(s.updatedAt)} />
        </Card>

        <Card title="Localisation et contact">
          <Info label="Marché" value={market} />
          <Info label="Zone du marché" value={zone} />
          <Info label="Quartier" value={hood} />
          <Info label="Adresse" value={text(s.address)} />
          <Info label="Téléphone de la boutique" value={text(s.contactPhone)} />
          <Info
            label="Position GPS"
            value={
              lat !== null && lng !== null ? (
                <a
                  href={`https://www.google.com/maps?q=${lat},${lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-brand"
                >
                  Voir sur la carte
                </a>
              ) : null
            }
          />
        </Card>
      </div>

      {(text(s.shopTerms) || text(s.tontineRules)) && (
        <Card title="Règles de la boutique">
          <Info label="Conditions" value={text(s.shopTerms)} />
          <Info label="Règles de tranche" value={text(s.tontineRules)} />
        </Card>
      )}

      {(gallery.length > 0 || video) && (
        <Card title="Photos et vidéo">
          {video && (
            <Info
              label="Vidéo de présentation"
              value={
                <a href={video} target="_blank" rel="noreferrer" className="text-brand">
                  Ouvrir
                </a>
              }
            />
          )}
          {gallery.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {gallery.map((u) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={u} src={u} alt="" className="h-24 w-24 rounded-xl object-cover" />
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Produits */}
      <section className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
        <h2 className="px-4 pt-4 text-sm font-extrabold uppercase tracking-wide text-gray-500">
          Produits ({products.length})
        </h2>
        <table className="mt-2 w-full min-w-[640px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-2">Produit</th>
              <th className="px-4 py-2">Prix</th>
              <th className="px-4 py-2">Tranche</th>
              <th className="px-4 py-2">Stock</th>
              <th className="px-4 py-2">Statut</th>
              <th className="px-4 py-2">Publié le</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                  Aucun produit.
                </td>
              </tr>
            )}
            {products.map((p) => {
              const img = strs(p.images)[0];
              const promo = p.isOnPromotion === true && num(p.promoPriceFCFA) !== null;
              return (
                <tr key={String(p.id)} className="border-t border-gray-100">
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-3">
                      {img && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={img} alt="" className="h-10 w-10 rounded-lg object-cover" />
                      )}
                      <span className="font-bold">{text(p.title) ?? "—"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {promo ? F(num(p.promoPriceFCFA)!) : num(p.priceFCFA) !== null ? F(num(p.priceFCFA)!) : "—"}
                    {promo && (
                      <span className="ml-1 text-xs text-gray-400 line-through">
                        {F(num(p.priceFCFA) ?? 0)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {p.allowTranche === true ? `Oui · ${num(p.maxTranches) ?? "?"} j` : "Non"}
                  </td>
                  <td className="px-4 py-2">{num(p.stockQuantity) ?? "—"}</td>
                  <td className="px-4 py-2">{p.isAvailable === true ? "Disponible" : "Masqué"}</td>
                  <td className="px-4 py-2">{date(p.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}