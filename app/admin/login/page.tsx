import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "Administration – Lafia",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-2xl font-extrabold">Administration</h1>
      <p className="mb-6 mt-1 text-sm text-gray-600">Accès réservé à l&apos;équipe Lafia.</p>
      <LoginForm />
    </div>
  );
}