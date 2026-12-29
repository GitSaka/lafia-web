"use client";

import { useState, useTransition } from "react";
import { createZem, updateZem, setZemActive, deleteZem } from "./actions";

export type ZemItem = {
  id: string;
  name: string;
  phone: string;
  neighborhood: string | null;
  latitude: number | null;
  longitude: number | null;
  positionAt: string | null; // date déjà mise en forme par la page
  isActive: boolean;
};

// Lit "6.4969, 2.6289" (comme copié depuis Google Maps) -> deux nombres
function parsePosition(text: string):
  | { lat: number; lng: number }
  | { empty: true }
  | { error: string } {
  const t = text.trim();
  if (!t) return { empty: true };
  const nums = t.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length !== 2) {
    return {
      error:
        "Position non comprise. Colle deux nombres comme sur Google Maps, par exemple : 6.4969, 2.6289",
    };
  }
  return { lat: Number(nums[0]), lng: Number(nums[1]) };
}

const inputCls =
  "w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500";

export default function ZemForm({
  zem,
  onDone,
}: {
  zem?: ZemItem;
  onDone?: () => void;
}) {
  const [name, setName] = useState(zem?.name ?? "");
  const [phone, setPhone] = useState(zem?.phone ?? "");
  const [neighborhood, setNeighborhood] = useState(zem?.neighborhood ?? "");
  const [position, setPosition] = useState(
    zem?.latitude != null && zem?.longitude != null
      ? `${zem.latitude}, ${zem.longitude}`
      : "",
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [locating, setLocating] = useState(false);
  const [pending, startTransition] = useTransition();

  const fillWithMyPosition = () => {
    if (!navigator.geolocation) {
      setMessage({ ok: false, text: "Ce navigateur ne donne pas la position." });
      return;
    }
    setLocating(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPosition(`${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`);
        setLocating(false);
      },
      () => {
        setMessage({
          ok: false,
          text: "Position refusée ou introuvable. Autorise la localisation, ou colle les coordonnées.",
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const submit = () => {
    setMessage(null);
    const parsed = parsePosition(position);
    if ("error" in parsed) {
      setMessage({ ok: false, text: parsed.error });
      return;
    }
    const input = {
      name,
      phone,
      neighborhood,
      latitude: "lat" in parsed ? parsed.lat : null,
      longitude: "lng" in parsed ? parsed.lng : null,
    };
    startTransition(async () => {
      const res = zem ? await updateZem(zem.id, input) : await createZem(input);
      if ("error" in res) {
        setMessage({ ok: false, text: res.error });
        return;
      }
      if (zem) {
        onDone?.();
      } else {
        setName("");
        setPhone("");
        setNeighborhood("");
        setPosition("");
        setMessage({ ok: true, text: "Zem ajouté." });
      }
    });
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block text-xs font-bold text-gray-600">
          Nom
          <input
            className={`${inputCls} mt-1`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex : Moussa"
          />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Téléphone (10 chiffres)
          <input
            className={`${inputCls} mt-1`}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            placeholder="01 40 03 33 44"
          />
        </label>
        <label className="block text-xs font-bold text-gray-600">
          Quartier
          <input
            className={`${inputCls} mt-1`}
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            placeholder="Ex : Dowa, Porto-Novo"
          />
        </label>
      </div>

      <div className="mt-3">
        <label className="block text-xs font-bold text-gray-600">
          Position (latitude, longitude)
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input
              className={inputCls}
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="6.4969, 2.6289"
            />
            <button
              type="button"
              onClick={fillWithMyPosition}
              disabled={locating}
              className="shrink-0 rounded-xl border border-violet-300 px-3 py-2 text-sm font-bold text-violet-700 disabled:opacity-50"
            >
              {locating ? "Recherche…" : "Utiliser ma position"}
            </button>
          </div>
        </label>
        <p className="mt-1 text-xs text-gray-500">
          Colle les coordonnées copiées depuis Google Maps, ou touche « Utiliser
          ma position » quand tu es à l&apos;endroit où se trouve le zem. Tu peux
          laisser vide et la remplir plus tard.
        </p>
      </div>

      {message && (
        <p
          className={`mt-3 text-sm font-bold ${message.ok ? "text-green-700" : "text-red-600"}`}
        >
          {message.text}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {pending ? "Enregistrement…" : zem ? "Enregistrer" : "Ajouter le zem"}
        </button>
        {zem && (
          <button
            type="button"
            onClick={onDone}
            className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-bold text-gray-700"
          >
            Annuler
          </button>
        )}
      </div>
    </div>
  );
}

export function ZemRow({ zem }: { zem: ZemItem }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    setError(null);
    startTransition(async () => {
      const res = await setZemActive(zem.id, !zem.isActive);
      if ("error" in res) setError(res.error);
    });
  };

  const remove = () => {
    if (!window.confirm(`Supprimer ${zem.name} ? Cette action est définitive.`)) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteZem(zem.id);
      if ("error" in res) setError(res.error);
    });
  };

  return (
    <>
      <tr className="border-t border-gray-100">
        <td className="px-4 py-3 font-bold">
          {zem.name}
          {!zem.isActive && (
            <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-bold text-gray-500">
              désactivé
            </span>
          )}
        </td>
        <td className="px-4 py-3">{zem.phone}</td>
        <td className="px-4 py-3">{zem.neighborhood || "—"}</td>
        <td className="px-4 py-3">
          {zem.latitude != null ? (
            <span className="text-green-700">
              Oui{zem.positionAt ? ` · ${zem.positionAt}` : ""}
            </span>
          ) : (
            <span className="text-orange-600">Pas de position</span>
          )}
        </td>
        <td className="px-4 py-3">
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <button type="button" onClick={() => setEditing((v) => !v)} className="text-violet-700">
              Modifier
            </button>
            <button type="button" onClick={toggle} disabled={pending} className="text-gray-700 disabled:opacity-50">
              {zem.isActive ? "Désactiver" : "Activer"}
            </button>
            <button type="button" onClick={remove} disabled={pending} className="text-red-600 disabled:opacity-50">
              Supprimer
            </button>
          </div>
          {error && <p className="mt-1 text-xs font-bold text-red-600">{error}</p>}
        </td>
      </tr>
      {editing && (
        <tr className="border-t border-gray-100 bg-gray-50">
          <td colSpan={5} className="px-4 py-3">
            <ZemForm zem={zem} onDone={() => setEditing(false)} />
          </td>
        </tr>
      )}
    </>
  );
}