"use client";

import { useTransition } from "react";
import { setOpen } from "./actions";

export default function OpenButton({
  storeId,
  open,
  name,
}: {
  storeId: string;
  open: boolean;
  name: string;
}) {
  const [pending, start] = useTransition();

  const onClick = () => {
    const msg = open
      ? `Fermer la boutique ${name} ? Elle disparaîtra du catalogue.`
      : `Rouvrir la boutique ${name} ?`;
    if (!confirm(msg)) return;
    start(async () => {
      await setOpen(storeId, !open);
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-bold text-gray-700 disabled:opacity-50"
    >
      {pending ? "…" : open ? "Fermer la boutique" : "Rouvrir la boutique"}
    </button>
  );
}