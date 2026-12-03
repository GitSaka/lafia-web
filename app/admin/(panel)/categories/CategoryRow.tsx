"use client";

import { useState, useTransition } from "react";
import { deleteCategory, renameCategory } from "./actions";

export default function CategoryRow({
  id,
  name,
  emoji,
  general,
}: {
  id: string;
  name: string;
  emoji: string;
  general: boolean;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const edit = () => {
    const n = prompt("Nouveau nom :", name);
    if (n === null) return;
    const e = prompt("Emoji :", emoji);
    if (e === null) return;
    setMsg(null);
    start(async () => {
      const r = await renameCategory(id, n, e);
      if (r.error) setMsg(r.error);
    });
  };

  const remove = () => {
    if (!confirm(`Supprimer la catégorie « ${name} » ?`)) return;
    setMsg(null);
    start(async () => {
      const r = await deleteCategory(id);
      if (r.error) setMsg(r.error);
    });
  };

  return (
    <div className="border-b border-gray-100 px-4 py-3 last:border-0">
      <div className="flex items-center gap-3">
        <span className="text-xl">{emoji}</span>
        <span className="flex-1 text-sm font-semibold text-gray-900">{name}</span>
        {general && (
          <span className="rounded bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-500">
            Générale
          </span>
        )}
        <button
          type="button"
          onClick={edit}
          disabled={pending}
          className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-bold text-gray-700 disabled:opacity-50"
        >
          Modifier
        </button>
        {!general && (
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="rounded-lg border border-red-300 px-2.5 py-1 text-xs font-bold text-red-600 disabled:opacity-50"
          >
            Supprimer
          </button>
        )}
      </div>
      {msg && <p className="mt-1 text-xs text-red-600">{msg}</p>}
    </div>
  );
}