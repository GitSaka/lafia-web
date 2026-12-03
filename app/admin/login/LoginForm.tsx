"use client";

import { useActionState } from "react";
import { loginAction } from "./actions";

const input =
  "w-full rounded-xl border border-gray-300 px-3 py-3 text-base outline-none focus:border-brand";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, {} as { error?: string });

  return (
    <form action={action} className="space-y-4">
      <input
        name="phone"
        inputMode="tel"
        autoComplete="username"
        placeholder="Numéro de téléphone"
        className={input}
        required
      />
      <input
        name="password"
        type="password"
        autoComplete="current-password"
        placeholder="Mot de passe"
        className={input}
        required
      />
      {state?.error && <p className="text-sm font-bold text-red-600">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-brand py-3 text-base font-bold text-white disabled:opacity-50"
      >
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}