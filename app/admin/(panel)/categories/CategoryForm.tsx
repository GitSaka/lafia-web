"use client";

import { useState, useTransition } from "react";
import { addCategory } from "./actions";

export default function CategoryForm() {
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = () => {
    setMsg(null);
    start(async () => {
      const r = await addCategory(name, emoji);
      if (r.error) setMsg(r.error);
      else {
        setName("");
        setEmoji("");
        setMsg("Catégorie ajoutée ✅");
      }
    });
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 className="mb-3 text-sm font-bold text-gray-900">Ajouter une catégorie</h2>
      <div className="flex flex-wrap gap-2">
        <input
          value={emoji}
          onChange={(e) => setEmoji(e.target.value)}
          placeholder="🎽"
          maxLength={8}
          className="w-16 rounded-lg border border-gray-300 px-3 py-2 text-center text-lg"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Maillots de sport"
          maxLength={40}
          className="min-w-[200px] flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {pending ? "…" : "Ajouter"}
        </button>
      </div>
      {msg && <p className="mt-2 text-sm text-gray-700">{msg}</p>}
    </div>
  );
}