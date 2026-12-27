"use client";

import { useState, useTransition } from "react";
import { countRecipients, sendPromo, type Audience } from "./actions";

type City = { id: string; name: string };
type Kind = "me" | "all" | "radius" | "city";

const KMS = [2, 5, 10, 20];

const OPTIONS: { kind: Kind; icon: string; title: string; desc: string }[] = [
  { kind: "me", icon: "🧪", title: "Moi seulement", desc: "Pour tester sur ton téléphone" },
  { kind: "radius", icon: "📍", title: "Près d'une boutique", desc: "Les clients autour de la boutique du produit" },
  { kind: "city", icon: "🏙️", title: "Toute une ville", desc: "Les clients qui habitent dans cette ville" },
  { kind: "all", icon: "🇧🇯", title: "Tout le Bénin", desc: "Tous les téléphones inscrits" },
];

export default function NotificationForm({ cities }: { cities: City[] }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [productId, setProductId] = useState("");
  const [kind, setKind] = useState<Kind>("me");
  const [km, setKm] = useState(5);
  const [cityId, setCityId] = useState("");
  const [pending, start] = useTransition();
  const [confirmCount, setConfirmCount] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Toute modification annule la confirmation en cours
  const edit = () => {
    setConfirmCount(null);
    setMsg(null);
  };

  const audience = (): Audience => {
    if (kind === "radius") return { kind: "radius", km };
    if (kind === "city") return { kind: "city", cityId };
    return { kind };
  };

  const cityName = cities.find((c) => c.id === cityId)?.name ?? "";

  const who = () => {
    if (kind === "me") return "ton téléphone";
    if (kind === "all") return "tout le Bénin";
    if (kind === "radius") return `les clients à moins de ${km} km de la boutique`;
    return `les clients de ${cityName}`;
  };

  const missing =
    !title.trim() || !body.trim()
      ? "Écris un titre et un message."
      : kind === "radius" && !productId.trim()
        ? "Colle l'identifiant d'un produit : on s'en sert pour trouver la boutique."
        : kind === "city" && !cityId
          ? "Choisis une ville."
          : null;

  const onCheck = () => {
    setMsg(null);
    start(async () => {
      try {
        const r = await countRecipients({ audience: audience(), productId });
        if ("error" in r) {
          setMsg({ ok: false, text: r.error });
          return;
        }
        if (r.count === 0) {
          setMsg({ ok: false, text: "Aucun téléphone ne correspond à ce choix." });
          return;
        }
        setConfirmCount(r.count);
      } catch {
        setMsg({ ok: false, text: "Une erreur est survenue. Réessaie." });
      }
    });
  };

  const onSend = () => {
    start(async () => {
      try {
        const r = await sendPromo({ audience: audience(), title, body, productId });
        setConfirmCount(null);
        if ("error" in r) {
          setMsg({ ok: false, text: r.error });
          return;
        }
        const photo = productId.trim() ? (r.hasImage ? " Photo : trouvée." : " Photo : non trouvée.") : "";
        setMsg({
          ok: r.ok > 0,
          text: `Terminé : ${r.ok} envoyé(s), ${r.failed} échec(s), ${r.removed} ancien(s) jeton(s) retiré(s).${photo}`,
        });
      } catch {
        setConfirmCount(null);
        setMsg({ ok: false, text: "Une erreur est survenue. Réessaie." });
      }
    });
  };

  const label = "mb-1.5 block text-sm font-bold text-gray-900";
  const field =
    "w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-brand";
  const step =
    "mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-extrabold text-white";

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
      <div className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        {/* 1. Message */}
        <section className="space-y-4">
          <h2 className="flex items-center text-base font-extrabold">
            <span className={step}>1</span> Le message
          </h2>

          <div>
            <label className={label}>
              Titre <span className="font-normal text-gray-400">({title.length}/60)</span>
            </label>
            <input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                edit();
              }}
              maxLength={60}
              className={field}
              placeholder="Bonne affaire près de chez toi"
            />
          </div>

          <div>
            <label className={label}>
              Message <span className="font-normal text-gray-400">({body.length}/180)</span>
            </label>
            <textarea
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                edit();
              }}
              maxLength={180}
              rows={3}
              className={field}
              placeholder="Un nouveau produit moins cher vient d'arriver."
            />
          </div>

          <div>
            <label className={label}>
              Produit à ouvrir au clic{" "}
              <span className="font-normal text-gray-400">
                {kind === "radius" ? "(obligatoire ici)" : "(facultatif)"}
              </span>
            </label>
            <input
              value={productId}
              onChange={(e) => {
                setProductId(e.target.value);
                edit();
              }}
              className={field}
              placeholder="Identifiant du produit"
            />
            <p className="mt-1 text-xs text-gray-500">
              La photo du produit est ajoutée à la notification, et un clic ouvre ce produit.
            </p>
          </div>
        </section>

        {/* 2. Destinataires */}
        <section className="space-y-3">
          <h2 className="flex items-center text-base font-extrabold">
            <span className={step}>2</span> Pour qui ?
          </h2>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {OPTIONS.map((o) => {
              const on = kind === o.kind;
              return (
                <button
                  key={o.kind}
                  type="button"
                  onClick={() => {
                    setKind(o.kind);
                    edit();
                  }}
                  className={
                    "rounded-xl border-2 p-3 text-left transition " +
                    (on ? "border-brand bg-gray-50" : "border-gray-200 bg-white hover:border-gray-300")
                  }
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{o.icon}</span>
                    <span className="text-sm font-extrabold">{o.title}</span>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{o.desc}</p>
                </button>
              );
            })}
          </div>

          {kind === "radius" && (
            <div className="rounded-xl bg-gray-50 p-3">
              <p className="mb-2 text-sm font-bold">Distance autour de la boutique</p>
              <div className="flex flex-wrap gap-2">
                {KMS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setKm(v);
                      edit();
                    }}
                    className={
                      "rounded-full border px-4 py-1.5 text-sm font-bold transition " +
                      (km === v
                        ? "border-brand bg-brand text-white"
                        : "border-gray-300 bg-white text-gray-700 hover:border-gray-400")
                    }
                  >
                    {v} km
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === "city" && (
            <div className="rounded-xl bg-gray-50 p-3">
              <label className="mb-2 block text-sm font-bold">Ville</label>
              <select
                value={cityId}
                onChange={(e) => {
                  setCityId(e.target.value);
                  edit();
                }}
                className={field}
              >
                <option value="">Choisir une ville…</option>
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </section>

        {/* 3. Envoi */}
        <section className="space-y-3">
          <h2 className="flex items-center text-base font-extrabold">
            <span className={step}>3</span> Envoyer
          </h2>

          {confirmCount === null ? (
            <>
              <button
                type="button"
                onClick={onCheck}
                disabled={pending || !!missing}
                className="w-full rounded-xl bg-brand px-5 py-3 text-sm font-extrabold text-white transition disabled:opacity-50"
              >
                {pending ? "Vérification…" : "Vérifier et envoyer"}
              </button>
              {missing && <p className="text-xs text-gray-500">{missing}</p>}
            </>
          ) : (
            <div className="rounded-xl border-2 border-brand bg-gray-50 p-4">
              <p className="text-sm font-bold">
                Cette notification sera envoyée à {confirmCount} téléphone(s) : {who()}.
              </p>
              <p className="mt-1 text-xs text-gray-500">Une fois envoyée, on ne peut plus l annuler.</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={onSend}
                  disabled={pending}
                  className="flex-1 rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white disabled:opacity-50"
                >
                  {pending ? "Envoi…" : "Confirmer l'envoi"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmCount(null)}
                  disabled={pending}
                  className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-bold text-gray-700 disabled:opacity-50"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}

          {msg && (
            <p
              className={
                "rounded-xl px-3.5 py-2.5 text-sm font-bold " +
                (msg.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700")
              }
            >
              {msg.text}
            </p>
          )}
        </section>
      </div>

      {/* Aperçu */}
      <aside className="lg:sticky lg:top-4 lg:self-start">
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500">Aperçu sur le téléphone</p>
        <div className="rounded-3xl bg-gray-900 p-4">
          <div className="rounded-2xl bg-white p-3 shadow">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-gray-500">
              <span className="font-bold">Lafia</span>
              <span>maintenant</span>
            </div>
            <p className="break-words text-sm font-extrabold text-gray-900">
              {title.trim() || "Titre de la notification"}
            </p>
            <p className="mt-0.5 break-words text-sm text-gray-600">
              {body.trim() || "Ton message apparaîtra ici."}
            </p>
          </div>
        </div>
        <p className="mt-2 text-xs text-gray-500">
          Garde un titre court : sur beaucoup de téléphones, seul le début est visible.
        </p>
      </aside>
    </div>
  );
}