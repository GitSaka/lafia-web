import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminUserId } from "@/lib/supabase-server";
import { logoutAction } from "./actions";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Administration – Lafia",
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="p-6 text-center text-sm">Chargement…</div>}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {

    await connection();
    
  // Pas connecté, ou pas ADMIN : retour à la connexion
  const adminId = await getAdminUserId();
  if (!adminId) redirect("/admin/login");

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <header className="mb-6 flex items-center justify-between border-b border-gray-200 pb-3">
        <nav className="flex items-center gap-5 text-sm font-bold">
          <span className="text-lg font-extrabold">Lafia Admin</span>
          <Link href="/admin/boutiques" className="text-brand">
            Boutiques
          </Link>
          <Link href="/admin/categories" className="text-brand">
            categories
          </Link>
          <Link href="/admin/lieux" className="text-brand">
            lieux
          </Link>
                <Link href="/admin/notifications" className="text-brand">
            Notifications
          </Link>
            <Link href="/admin/active" className="text-brand">
            Actifs
          </Link>
            <Link href="/admin/zems" className="text-brand">
            Zems
          </Link>
          
        </nav>
        <form action={logoutAction}>
          <button type="submit" className="text-sm font-bold text-gray-500 hover:text-gray-800">
            Se déconnecter
          </button>
        </form>
      </header>
      {children}
    </div>
  );
}