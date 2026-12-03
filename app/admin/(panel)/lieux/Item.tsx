"use client";

import { useState, useTransition } from "react";
import { renamePlace, type Kind } from "./actions";

export default function Item({
  kind,
  id,
  name,
  sub,
}: {
  kind: Kind;
  id: string;
  name: string;
  sub?: string;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const edit = () => {
    const n = prompt("Nouveau nom :", name);
    if (n === null) return;
    setMsg(null);
    start(async () => {
      const r = await renamePlace(kind, id, n);
      if (r.error) setMsg(r.error);
    });
  };

  return (
    <div className="border-b border-gray-100 px-4 py-2.5 last:border-0">
      <div className="flex items-center gap-3">
        <span className="flex-1 text-sm font-semibold text-gray-900">
          {name}
          {sub ? <span className="ml-2 text-xs font-normal text-gray-500">{sub}</span> : null}
        </span>
        <button
          type="button"
          onClick={edit}
          disabled={pending}
          className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-bold text-gray-700 disabled:opacity-50"
        >
          Modifier
        </button>
      </div>
      {msg && <p className="mt-1 text-xs text-red-600">{msg}</p>}
    </div>
  );
}