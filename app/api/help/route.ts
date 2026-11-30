// app/api/help/route.ts
const SB = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

async function callFn(name: string, body: unknown) {
  const r = await fetch(`${SB}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: ANON,
      Authorization: `Bearer ${ANON}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  return r.json();
}

export async function POST(req: Request) {
  try {
    const b = await req.json();

    // 1. Infos de la cagnotte (photo, titre, reste à payer)
    if (b.action === "info") {
      return Response.json(await callFn("get-help-cagnotte", { shareCode: b.shareCode }));
    }

    // 2. Payer : isOwner est FORCÉ à false (un ami n'est jamais le propriétaire)
    if (b.action === "pay") {
      const amount = Math.floor(Number(b.amount));
      const name = String(b.name || "").trim().slice(0, 30);
      const phone = String(b.phone || "").slice(0, 20);
      const network = b.network === "moov" ? "moov" : "mtn";
      if (!b.purchaseId || !amount || name.length < 3 || phone.length < 8) {
        return Response.json({ error: "Informations incomplètes" });
      }
      return Response.json(
        await callFn("create-transaction", {
          purchaseId: String(b.purchaseId),
          amount,
          clientPhone: phone,
          network,
          clientName: name,
          isOwner: false,
        }),
      );
    }

    // 3. Résultat du paiement
    if (b.action === "status") {
      if (!b.transactionId) return Response.json({ status: "pending" });
      return Response.json(await callFn("check-transaction", { transactionId: b.transactionId }));
    }

    return Response.json({ error: "Action inconnue" });
  } catch {
    return Response.json({ error: "Erreur, réessaie" });
  }
}