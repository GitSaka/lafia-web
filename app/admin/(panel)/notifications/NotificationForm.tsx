"use client";

import { useState, useTransition } from "react";
import { countRecipients, sendPromo } from "./actions";

export default function NotificationForm() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [productId, setProductId] = useState("");
  const [target, setTarget] = useState<"me" | "all">("me");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);

  const onSend = () => {
    setMsg(null);
    start(async () => {
      try {
        const n = await countRecipients(target);
        if (n === 0) {
          setMsg("Aucun téléphone enregistré pour ce choix.");
          return;
        }
        const who = target === "all" ? `${n} téléphone(s)` : `ton téléphone (${n})`;
        if (!confirm(`Envoyer cette notification à ${who} ?`)) return;

        const r = await sendPromo({ target, title, body, productId });
        if ("error" in r) {
          setMsg(r.error);
          return;
        }
                setMsg(
          `Terminé : ${r.ok} accepté(s) par Expo, ${r.failed} échec(s), ${r.removed} jeton(s) périmé(s) retiré(s). Photo : ${r.hasImage ? "trouvée" : "non"}.`,
        );
      } catch {
        setMsg("Une erreur est survenue. Réessaie.");
      }
    });
  };

  const field = "w-full rounded-xl border border-gray-300 px-3 py-2 text-sm outline-none focus:border-brand";

  return (
    <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
      <div>
        <label className="mb-1 block text-sm font-bold">Titre ({title.length}/60)</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} className={field} placeholder="Bonne affaire près de toi" />
      </div>

      <div>
        <label className="mb-1 block text-sm font-bold">Message ({body.length}/180)</label>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={180} rows={3} className={field} placeholder="Un nouveau produit moins cher vient d'arriver." />
      </div>

      <div>
        <label className="mb-1 block text-sm font-bold">Identifiant du produit (facultatif)</label>
        <input value={productId} onChange={(e) => setProductId(e.target.value)} className={field} placeholder="Sert plus tard à ouvrir le produit au clic" />
      </div>

      <div>
        <p className="mb-1 text-sm font-bold">Destinataires</p>
        <label className="mr-5 text-sm">
          <input type="radio" checked={target === "me"} onChange={() => setTarget("me")} /> Moi seulement (test)
        </label>
        <label className="text-sm">
          <input type="radio" checked={target === "all"} onChange={() => setTarget("all")} /> Tous les téléphones
        </label>
      </div>

      <button
        type="button"
        onClick={onSend}
        disabled={pending || !title.trim() || !body.trim()}
        className="rounded-xl bg-brand px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
      >
        {pending ? "Envoi…" : "Envoyer"}
      </button>

      {msg && <p className="text-sm font-bold text-gray-700">{msg}</p>}
    </div>
  );
}