import { createSupabaseAdmin } from "@/lib/supabase-server";

// Appelée par l'app du vendeur juste après un changement de statut.
// Le site vérifie que l'appelant est bien le vendeur de la commande,
// puis prévient l'acheteur (une seule fois par statut).

type OrderRow = {
  id: string;
  buyerId: string;
  status: string;
  type: string;
  product: {
    title: string;
        images: string[] | null;
    videoThumbnailUrl: string | null;
    store: { name: string; userId: string } | null;
  } | null;
};

type ExpoTicket = { status?: "ok" | "error"; details?: { error?: string } };

// Seuls ces statuts déclenchent une notification
const NOTIFY_STATUSES = [
  "CONFIRME",
  "PREPARATION",
  "EN_COURS_LIVRAISON",
  "LIVRE",
  "ANNULE",
];

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status });
}

function short(text: string, max = 40) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function buildMessage(
  status: string,
  storeName: string,
  productTitle: string,
  isDelivery: boolean,
): { title: string; body: string } | null {
  const p = `« ${short(productTitle)} »`;
  switch (status) {
    case "CONFIRME":
    case "PREPARATION":
      return {
        title: "Commande confirmée ✅",
        body: isDelivery
          ? `${storeName} a confirmé ${p}. Tu peux appeler un zem proche de chez toi.`
          : `${storeName} a confirmé ${p}.`,
      };
    case "EN_COURS_LIVRAISON":
      return {
        title: "Ta commande est en route 🛵",
        body: `${p} est en livraison. Garde ton code PIN.`,
      };
    case "LIVRE":
      return {
        title: "Commande livrée 🎉",
        body: `${p} est livrée. Merci de ta confiance !`,
      };
    case "ANNULE":
      return {
        title: "Commande annulée",
        body: `${storeName} a annulé ta commande ${p}.`,
      };
    default:
      return null;
  }
}

export async function POST(req: Request) {
  // 1. Qui appelle ? (jeton de connexion envoyé par l'app)
  const authHeader = req.headers.get("authorization") ?? "";
  const jwt = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!jwt) return json({ error: "unauthorized" }, 401);

  let payload: { orderId?: unknown; status?: unknown };
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  const orderId = typeof payload.orderId === "string" ? payload.orderId : "";
  const status = typeof payload.status === "string" ? payload.status : "";
  if (!orderId || !NOTIFY_STATUSES.includes(status)) {
    return json({ error: "bad_request" }, 400);
  }

  const sb = createSupabaseAdmin();
  const { data: userData, error: userErr } = await sb.auth.getUser(jwt);
  const callerId = userData?.user?.id;
  if (userErr || !callerId) return json({ error: "unauthorized" }, 401);

  // 2. La commande, son produit et sa boutique
  const { data } = await sb
    .from("Order")
    .select(
      "id, buyerId, status, type, product:Product(title, images, videoThumbnailUrl, store:Store(name, userId))",
    )
    .eq("id", orderId)
    .maybeSingle();
  const order = data as unknown as OrderRow | null;
  if (!order) return json({ error: "not_found" }, 404);

  // 3. L'appelant doit être le vendeur, et le statut doit vraiment être celui annoncé
  if (order.product?.store?.userId !== callerId) {
    return json({ error: "forbidden" }, 403);
  }
  if (order.status !== status) return json({ error: "status_mismatch" }, 409);

  // 4. Une seule notification par commande et par statut
  const { error: logErr } = await sb
    .from("OrderPushLog")
    .insert({ orderId, status });
  if (logErr) {
    if (logErr.code === "23505") return json({ ok: true, sent: 0, duplicate: true });
    return json({ error: "log_failed" }, 500);
  }

  const message = buildMessage(
    status,
    order.product?.store?.name ?? "La boutique",
    order.product?.title ?? "ton produit",
    order.type === "LIVRAISON",
  );
  if (!message) return json({ ok: true, sent: 0 });

  // 5. Les téléphones de l'acheteur
  const { data: rows } = await sb
    .from("PushToken")
    .select("token")
    .eq("userId", order.buyerId);
  const tokens = Array.from(
    new Set(
      ((rows ?? []) as { token: string }[])
        .map((r) => r.token)
        .filter((t) => /^Expo(nent)?PushToken\[.+\]$/.test(t)),
    ),
  );
  if (tokens.length === 0) return json({ ok: true, sent: 0, noDevice: true });
  const image =
    order.product?.images?.find((u) => /^https:\/\//.test(u)) ??
    (order.product?.videoThumbnailUrl?.startsWith("https://")
      ? order.product.videoThumbnailUrl
      : null);

  const messages = tokens.map((to) => ({
    to,
    title: message.title,
    body: message.body,
    channelId: "messages",
    sound: "default",
    priority: "high",
    ...(image ? { richContent: { image } } : {}),
    data: { type: "order", orderId },
  }));

  let sent = 0;
  const dead: string[] = [];
  try {
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    const result = await res.json();
    const tickets: ExpoTicket[] = Array.isArray(result?.data) ? result.data : [];
    tickets.forEach((t, i) => {
      if (t?.status === "ok") sent++;
      else if (t?.details?.error === "DeviceNotRegistered") dead.push(tokens[i]);
    });
  } catch {
    return json({ ok: true, sent: 0, error: "push_failed" });
  }

  // Téléphones désinstallés : on nettoie
  if (dead.length > 0) {
    await sb.from("PushToken").delete().in("token", dead);
  }

  return json({ ok: true, sent });
}