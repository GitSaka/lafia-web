"use client";

import { useState, useTransition } from "react";
import { addPlace, type Kind } from "./actions";

export default function AddForm({
  kind,
  title,
  placeholder,
  parents,
  parentLabel,
  withDepartment,
  withCoords,
}: {
  kind: Kind;
  title: string;
  placeholder: string;
  parents?: { id: string; name: string }[];
  parentLabel?: string;
  withDepartment?: boolean;
  withCoords?: boolean;
}) {
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [department, setDepartment] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () => {
    setMsg(null);
    start(async () => {
      const r = await addPlace(kind, { name, parentId, department, lat, lng });
      if (r.error) setMsg(r.error);
      else {
        setName("");
        setDepartment("");
        setLat("");
        setLng("");
        setMsg("Ajouté ✅");
      }
    });
  };

  const input = "rounded-lg border border-gray-300 px-3 py-2 text-sm";

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-bold text-gray-900">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {parents && (
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className={input}
          >
            <option value="">{parentLabel ?? "Choisir"}</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={placeholder}
          maxLength={60}
          className={`${input} min-w-[180px] flex-1`}
        />
        {withDepartment && (
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Département"
            maxLength={40}
            className={`${input} w-36`}
          />
        )}
        {withCoords && (
          <>
            <input
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="Latitude"
              inputMode="decimal"
              className={`${input} w-28`}
            />
            <input
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="Longitude"
              inputMode="decimal"
              className={`${input} w-28`}
            />
          </>
        )}
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {pending ? "…" : "Ajouter"}
        </button>
      </div>
      {withCoords && (
        <p className="mt-2 text-xs text-gray-500">
          Coordonnées facultatives : sur Google Maps, fais un clic droit sur le lieu et copie les deux nombres.
        </p>
      )}
      {msg && <p className="mt-2 text-sm text-gray-700">{msg}</p>}
    </div>
  );
}