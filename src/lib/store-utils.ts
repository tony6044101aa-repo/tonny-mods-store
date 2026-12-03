const PUBLISHED_HOST = "project--a371d406-f021-4f32-85ad-c89c73decac8.lovable.app";
const PUBLISHED_ORIGIN = `https://${PUBLISHED_HOST}`;
export const MERCADOPAGO_WEBHOOK_URL = `${PUBLISHED_ORIGIN}/api/public/mercadopago-webhook`;
export const UNBAN_FIXED_PRICE = 29.9;
export const FREE_FIRE_REGIONS = [
  "BR",
  "IND",
  "SG",
  "RU",
  "ID",
  "TW",
  "US",
  "VN",
  "TH",
  "ME",
  "PK",
  "CIS",
  "BD",
] as const;
export type FreeFireRegion = (typeof FREE_FIRE_REGIONS)[number];

export function normalizePlayerId(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!/^\d{5,20}$/.test(cleaned)) {
    throw new Error("Informe um ID numérico válido (5 a 20 dígitos).");
  }
  return cleaned;
}

export function buildUnbanRequestUrl(baseServerUrl: string, playerId: string): string {
  const validId = normalizePlayerId(playerId);
  const parsed = new URL(baseServerUrl);
  parsed.searchParams.set("uid", validId);
  return parsed.toString();
}

export function buildLocalConfigJson(serverUrl: string): string {
  return JSON.stringify({ serverUrl });
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function calculateOrderTotal(unitPrice: number, quantity: number): number {
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    throw new Error("Preço unitário inválido");
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new Error("Quantidade deve estar entre 1 e 10");
  }
  return Math.round(unitPrice * quantity * 100) / 100;
}

export function resolveCheckoutOrigin(clientOrigin?: string): string {
  if (!clientOrigin) return PUBLISHED_ORIGIN;
  try {
    const parsed = new URL(clientOrigin);
    if (parsed.protocol !== "https:") return PUBLISHED_ORIGIN;
    const host = parsed.hostname.toLowerCase();
    if (host === PUBLISHED_HOST) return parsed.origin;
    if (host.startsWith("id-preview--") || host.endsWith(".lovable.app") || host === "localhost") {
      return PUBLISHED_ORIGIN;
    }
    return parsed.origin;
  } catch {
    return PUBLISHED_ORIGIN;
  }
}

export function isValidPaymentAmount(
  paidAmount: number,
  expectedAmount: number,
  paidCurrency: string,
  expectedCurrency: string,
): boolean {
  if (paidCurrency !== expectedCurrency) return false;
  return Math.abs(Number(paidAmount) - Number(expectedAmount)) < 0.01;
}

export function isNumericPaymentId(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d+$/.test(value);
}