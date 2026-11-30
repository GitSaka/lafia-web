import { Suspense } from "react";
import type { Metadata } from "next";
import HelpClient from "./HelpClient";

export const metadata: Metadata = {
  title: "Aider un proche – Lafia",
  robots: { index: false, follow: false },
};

export default function HelpPage(props: { params: Promise<{ code: string }> }) {
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-md px-4 py-10 text-center text-sm">Chargement…</div>}
    >
      <HelpContent params={props.params} />
    </Suspense>
  );
}

async function HelpContent({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <HelpClient code={decodeURIComponent(code)} />;
}