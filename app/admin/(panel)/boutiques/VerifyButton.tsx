"use client";

import { useTransition } from "react";
import { setVerified } from "./actions";

export default function VerifyButton({
  storeId,
  verified,
  name,
}: {
  storeId: string;
  verified: boolean;
  name: string;
}) {
  const [pending, start] = useTransition();

  const onClick = () => {
    const msg = verified
      ? `Retirer le badge « vérifié » de ${name} ?`
      : `Donner le badge « vérifié » à ${name} ?`;
    if (!confirm(msg)) return;
    start(async () => {
      await setVerified(storeId, !verified);
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={`rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${
        verified ? "border border-gray-300 text-gray-700" : "bg-brand text-white"
      }`}
    >
      {pending ? "…" : verified ? "Retirer le badge" : "Vérifier"}
    </button>
  );
}