"use client";
import { useEffect, useRef, useState } from "react";

type Info = {
  status?: "active" | "completed";
  error?: string;
  purchaseId?: string;
  title?: string;
  image?: string | null;
  totalAmount?: number;
  paidAmount?: number;
  reste?: number;
  ownerFirstName?: string;
  minAmount?: number;
};

const F = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} F`;

async function api(body: unknown) {
  const r = await fetch("/api/help", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}

export default function HelpClient({ code }: { code: string }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [step, setStep] = useState<"form" | "waiting" | "success" | "failed">("form");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [network, setNetwork] = useState<"mtn" | "moov">("mtn");
  const [amountText, setAmountText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [paidNow, setPaidNow] = useState(0);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = async () => setInfo(await api({ action: "info", shareCode: code }));

  useEffect(() => {
    let alive = true;
    api({ action: "info", shareCode: code }).then((d) => {
      if (alive) setInfo(d);
    });
    return () => {
      alive = false;
      if (timer.current) clearInterval(timer.current);
    };
  }, [code]);

  if (!info) {
    return <div className="mx-auto max-w-md px-4 py-10 text-center text-sm">Chargement…</div>;
  }

  if (info.error) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <p className="text-lg font-bold">Ce lien ne marche pas</p>
        <p className="mt-2 text-sm text-gray-600">
          Il est peut-être mal écrit, ou la personne l&apos;a désactivé. Demande-lui de te le renvoyer.
        </p>
      </div>
    );
  }

  const owner = info.ownerFirstName || "ton proche";

  if (info.status === "completed") {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <p className="text-4xl">🎉</p>
        <p className="mt-2 text-lg font-bold">La cagnotte est complète</p>
        <p className="mt-2 text-sm text-gray-600">
          {step === "success"
            ? `Merci ! Ton don de ${F(paidNow)} a complété la cagnotte de ${owner}.`
            : `Merci ! ${owner} a déjà tout ce qu'il faut pour ${info.title}.`}
        </p>
      </div>
    );
  }

  const total = info.totalAmount || 0;
  const reste = info.reste || 0;
  const min = info.minAmount || 500;
  const percent = total > 0 ? Math.min(100, Math.round(((info.paidAmount || 0) / total) * 100)) : 0;
  const amount = parseInt(amountText.replace(/\D/g, ""), 10) || 0;
  const amountOk = amount >= min && amount <= reste;
  const quick = [1000, 2000, 5000].filter((v) => v >= min && v < reste);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const pay = async () => {
    setMsg("");
    if (name.trim().length < 3) return setMsg("Écris ton nom (3 lettres minimum).");
    if (phone.replace(/\D/g, "").length < 8) return setMsg("Ton numéro est trop court.");
    if (!amountOk) return setMsg(`Le montant doit être entre ${F(min)} et ${F(reste)}.`);

    setBusy(true);
    setPaidNow(amount);
    setStep("waiting");
    const d = await api({ action: "pay", purchaseId: info.purchaseId, amount, name, phone, network });
    if (d.error || !d.transactionId) {
      setBusy(false);
      setStep("form");
      const e = String(d.error || "");
      setMsg(e && e.length < 120 ? e : "Paiement impossible, réessaie dans un instant.");
      return;
    }

    const start = Date.now();
    timer.current = setInterval(async () => {
      const s = await api({ action: "status", transactionId: d.transactionId });
      if (s.status === "approved") {
        stop();
        setStep("success");
        setBusy(false);
        load();
      } else if (s.status === "declined" || s.status === "canceled") {
        stop();
        setMsg(
          s.status === "canceled"
            ? "Le paiement n'a pas abouti (code incorrect, solde insuffisant ou demande expirée)."
            : "Le paiement a été refusé par l'opérateur.",
        );
        setStep("failed");
        setBusy(false);
      } else if (Date.now() - start > 120000) {
        stop();
        setMsg("Tu n'as pas confirmé à temps.");
        setStep("failed");
        setBusy(false);
      }
    }, 4000);
  };

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = `🙏 Aide ${owner} à acheter ${info.title}.\nIl reste ${F(reste)} à compléter.\nTu peux donner avec MTN ou Moov, sans installer l'application :`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* l'utilisateur a fermé le partage */
    }
  };

  const input = "w-full rounded-xl border border-gray-300 px-3 py-3 text-base outline-none focus:border-brand";

  return (
    <div className="mx-auto max-w-md px-4 py-6">
      {/* Produit */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        {info.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={info.image} alt={info.title} className="aspect-[4/3] w-full object-cover" />
        )}
        <div className="p-4">
          <p className="text-sm text-gray-600">{owner} a besoin de ton aide pour acheter :</p>
          <p className="mt-1 text-lg font-bold">{info.title}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-brand-softer">
            <div className="h-2 rounded-full bg-brand" style={{ width: `${percent}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-sm">
            <span className="font-bold text-brand">{percent}% déjà payé</span>
            <span className="text-gray-600">Reste {F(reste)}</span>
          </div>
        </div>
      </div>

      {step === "success" && (
        <div className="mt-5 rounded-2xl bg-green-50 p-5 text-center">
          <p className="text-3xl">✅</p>
          <p className="mt-1 text-lg font-bold">Merci !</p>
          <p className="mt-1 text-sm text-gray-700">
            {F(paidNow)} ajoutés à la cagnotte de {owner}.
          </p>
          <button
            type="button"
            onClick={share}
            className="mt-4 w-full rounded-xl border border-green-600 bg-white py-3 text-sm font-bold text-green-700"
          >
            {copied ? "Lien copié ✓" : "Partager à d'autres amis"}
          </button>
        </div>
      )}

      {step === "waiting" && (
        <div className="mt-5 rounded-2xl bg-yellow-50 p-5 text-center">
          <p className="text-3xl">📱</p>
          <p className="mt-1 text-lg font-bold">Confirme sur ton téléphone</p>
          <p className="mt-1 text-sm text-gray-700">
            Une demande de {F(paidNow)} arrive sur ton numéro. Tape ton code secret pour valider. On attend ta réponse…
          </p>
        </div>
      )}

      {(step === "form" || step === "failed") && (
        <div className="mt-5 space-y-4">
          {step === "failed" && (
            <div className="rounded-xl bg-red-50 p-3 text-sm font-bold text-red-700">{msg} Tu peux réessayer.</div>
          )}

          <div>
            <p className="mb-2 text-sm font-bold">Combien veux-tu donner ?</p>
            <div className="mb-2 flex flex-wrap gap-2">
              {quick.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmountText(String(v))}
                  className={`rounded-full border px-4 py-2 text-sm font-bold ${amount === v ? "border-brand bg-brand-softer text-brand" : "border-gray-300"}`}
                >
                  {F(v)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmountText(String(reste))}
                className={`rounded-full border px-4 py-2 text-sm font-bold ${amount === reste ? "border-brand bg-brand-softer text-brand" : "border-gray-300"}`}
              >
                Tout le reste ({F(reste)})
              </button>
            </div>
            <input
              className={input}
              inputMode="numeric"
              placeholder={`Ou un autre montant (min ${F(min)})`}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </div>

          <div>
            <p className="mb-2 text-sm font-bold">Ton réseau Mobile Money</p>
            <div className="grid grid-cols-2 gap-2">
              {(["mtn", "moov"] as const).map((n) => {
                const on = network === n;
                const mtn = n === "mtn";
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setNetwork(n)}
                    className="flex items-center justify-center gap-2 rounded-xl border-2 py-3 text-sm font-bold transition"
                    style={{
                      backgroundColor: on ? (mtn ? "#FFCC00" : "#0052CC") : "#F8FAFB",
                      borderColor: on ? (mtn ? "#EAB308" : "#0052CC") : "#E2E8F0",
                      color: on ? (mtn ? "#000" : "#fff") : "#64748B",
                    }}
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: on ? (mtn ? "#000" : "#fff") : mtn ? "#FFCC00" : "#0052CC",
                      }}
                    />
                    {mtn ? "MTN MoMo" : "Moov Money"}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            className={input}
            inputMode="tel"
            autoComplete="tel"
            placeholder="Ton numéro (ex : 97XXXXXX)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <input
            className={input}
            autoComplete="name"
            placeholder="Ton nom"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          {msg && step === "form" && <p className="text-sm font-bold text-red-600">{msg}</p>}

          <button
            type="button"
            onClick={pay}
            disabled={busy}
            className="w-full rounded-xl bg-brand py-4 text-base font-bold text-white disabled:opacity-50"
          >
            {busy ? "Un instant…" : amountOk ? `Donner ${F(amount)}` : "Donner"}
          </button>

          <p className="text-center text-xs text-gray-500">
            Ton argent va directement dans la cagnotte de {owner}. Paiement sécurisé par Mobile Money.
          </p>
        </div>
      )}
    </div>
  );
}