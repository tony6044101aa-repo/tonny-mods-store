import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { buildUnbanRequestUrl, isValidPaymentAmount, MERCADOPAGO_WEBHOOK_URL } from "./store-utils";

const MERCADOPAGO_API_URL = "https://api.mercadopago.com";
const DEFAULT_UNBAN_SERVER_URL =
  "https://ariyan-a9x-bd-id-unban.vercel.app/id?unben=1bee7f5cef921c02e46e85e0b349c133ba8ac65b5c55405e5c3f9033214a669d";

export function getUnbanServerUrl(): string {
  return process.env["TONNY_UNBAN_SERVER_URL"] || DEFAULT_UNBAN_SERVER_URL;
}

export async function executeUnbanForOrder(
  orderId: string,
  playerId: string,
): Promise<{ status: "completed" | "failed"; response: string; executedAt: string }> {
  const executedAt = new Date().toISOString();
  const targetUrl = buildUnbanRequestUrl(getUnbanServerUrl(), playerId);

  let status: "completed" | "failed" = "failed";
  let responseText = "";

  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      signal: AbortSignal.timeout(10000),
    });
    const body = (await res.text()).trim().slice(0, 200);
    status = res.ok ? "completed" : "failed";
    responseText = `HTTP ${res.status}${body ? ` — ${body}` : ""}`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro temporário";
    responseText = msg.slice(0, 200);
  }

  await supabaseAdmin
    .from("orders")
    .update({
      unban_status: status,
      unban_response: responseText,
      unban_executed_at: executedAt,
      updated_at: executedAt,
    })
    .eq("id", orderId);

  return { status, response: responseText, executedAt };
}

interface MpRequestInit {
  method?: "GET" | "POST" | "PUT";
  body?: unknown;
  idempotencyKey?: string;
}

export async function mercadopagoRequest<T = Record<string, unknown>>(
  path: string,
  init: MpRequestInit = {},
): Promise<T> {
  const accessToken = process.env["MERCADOPAGO_ACCESS_TOKEN"];
  if (!accessToken) {
    throw new Error("O pagamento está temporariamente indisponível.");
  }

  const cleanPath = path.startsWith("/") ? path.slice(1) : path;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
  if (init.idempotencyKey) {
    headers["X-Idempotency-Key"] = init.idempotencyKey;
  }

  const response = await fetch(`${MERCADOPAGO_API_URL}/${cleanPath}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    console.error(`Mercado Pago ${cleanPath} failed [${response.status}]: ${errorBody}`);
    throw new Error("Não foi possível processar o pagamento agora.");
  }

  return (await response.json()) as T;
}

export function generateOrderCode(): string {
  return `TM-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export function generateAccessToken(): string {
  return randomBytes(24).toString("hex");
}

function generateLocalKeyCode(prefix = "TONNY"): string {
  const part = () => randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${part()}-${part()}-${part()}`;
}

async function requestKeyFromExternalPanel(params: {
  orderCode: string;
  productSlug: string;
  productName: string;
  durationDays: number;
  buyerEmail: string;
}): Promise<string | null> {
  const panelUrl = process.env["TONNY_KEY_PANEL_API_URL"];
  const panelToken = process.env["TONNY_KEY_PANEL_API_TOKEN"];
  if (!panelUrl) return null;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (panelToken) {
    headers["Authorization"] = `Bearer ${panelToken}`;
  }

  const res = await fetch(panelUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      order_code: params.orderCode,
      plan: params.productSlug,
      product_name: params.productName,
      duration_days: params.durationDays,
      buyer_email: params.buyerEmail,
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error(`External key panel failed [${res.status}]: ${txt}`);
    return null;
  }

  const data = (await res.json()) as Record<string, unknown>;
  const candidate = data["key"] ?? data["key_code"] ?? data["license"] ?? data["code"];
  return typeof candidate === "string" && candidate.trim().length > 0 ? candidate.trim() : null;
}

interface MpPaymentResponse {
  id: number | string;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  currency_id?: string;
  transaction_amount?: number;
  transaction_details?: { total_paid_amount?: number };
}

export async function confirmMercadoPagoPayment(paymentId: string): Promise<{
  confirmed: boolean;
  status: string;
}> {
  let payment: MpPaymentResponse;
  try {
    payment = await mercadopagoRequest<MpPaymentResponse>(`v1/payments/${paymentId}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message.includes("[404]")) {
      return { confirmed: false, status: "not_found" };
    }
    throw err;
  }

  const orderId = payment.external_reference;
  if (!orderId) {
    return { confirmed: false, status: "no_reference" };
  }

  const { data: order, error: orderError } = await supabaseAdmin
    .from("orders")
    .select("*, products(slug, name, duration_days)")
    .eq("id", orderId)
    .maybeSingle();

  if (orderError) throw orderError;
  if (!order) {
    return { confirmed: false, status: "order_not_found" };
  }

  const mpId = String(payment.id);
  const mpStatus = payment.status ?? "unknown";

  if (mpStatus === "refunded" || mpStatus === "charged_back") {
    if (order.mp_payment_id === mpId && order.status === "paid") {
      await supabaseAdmin
        .from("orders")
        .update({
          status: "refunded",
          unban_status: "revoked",
          mp_status_detail: payment.status_detail ?? mpStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
        .eq("mp_payment_id", mpId);
    }
    return { confirmed: false, status: mpStatus };
  }

  if (mpStatus !== "approved") {
    if (payment.status_detail && order.status === "pending") {
      await supabaseAdmin
        .from("orders")
        .update({ mp_status_detail: payment.status_detail, updated_at: new Date().toISOString() })
        .eq("id", order.id)
        .eq("status", "pending");
    }
    return { confirmed: false, status: mpStatus };
  }

  const paidAmount = Number(payment.transaction_amount ?? 0);
  const paidCurrency = payment.currency_id ?? "";
  if (
    !isValidPaymentAmount(paidAmount, Number(order.total_amount), paidCurrency, order.currency_id)
  ) {
    console.error("Amount or currency mismatch", {
      orderId: order.id,
      paidAmount,
      expected: order.total_amount,
      paidCurrency,
    });
    return { confirmed: false, status: "amount_mismatch" };
  }

  const nowIso = new Date().toISOString();
  const { data: updatedRows, error: updateError } = await supabaseAdmin
    .from("orders")
    .update({
      status: "paid",
      mp_payment_id: mpId,
      mp_status_detail: payment.status_detail ?? "accredited",
      paid_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", order.id)
    .eq("status", "pending")
    .select("id");

  if (updateError) throw updateError;

  if (!updatedRows || updatedRows.length === 0) {
    return { confirmed: true, status: "already_paid" };
  }

  if (order.player_id) {
    await executeUnbanForOrder(order.id, order.player_id);
    return { confirmed: true, status: "approved" };
  }

  const productInfo = order.products as {
    slug: string;
    name: string;
    duration_days: number;
  } | null;
  const durationDays = productInfo?.duration_days ?? 1;
  const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

  const keysToInsert: Array<{
    order_id: string;
    product_id: string;
    key_code: string;
    status: string;
    duration_days: number;
    expires_at: string;
  }> = [];

  for (let i = 0; i < order.quantity; i += 1) {
    const externalKey = await requestKeyFromExternalPanel({
      orderCode: order.order_code,
      productSlug: productInfo?.slug ?? "tonny-mods",
      productName: productInfo?.name ?? "Tonny Mods",
      durationDays,
      buyerEmail: order.buyer_email,
    });
    keysToInsert.push({
      order_id: order.id,
      product_id: order.product_id,
      key_code: externalKey ?? generateLocalKeyCode("TONNY"),
      status: "active",
      duration_days: durationDays,
      expires_at: expiresAt,
    });
  }

  const { error: keysError } = await supabaseAdmin.from("license_keys").insert(keysToInsert);
  if (keysError) throw keysError;

  return { confirmed: true, status: "approved" };
}

export async function syncOrderPaymentsFromMercadoPago(orderId: string): Promise<void> {
  const search = await mercadopagoRequest<{ results?: MpPaymentResponse[] }>(
    `v1/payments/search?external_reference=${encodeURIComponent(orderId)}&sort=date_created&criteria=desc`,
  );
  const approved = (search.results ?? []).find((p) => p.status === "approved");
  if (approved?.id) {
    await confirmMercadoPagoPayment(String(approved.id));
  }
}

export { MERCADOPAGO_WEBHOOK_URL };
