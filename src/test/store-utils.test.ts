import { describe, expect, it } from "vitest";
import {
  buildLocalConfigJson,
  buildUnbanRequestUrl,
  calculateOrderTotal,
  isNumericPaymentId,
  isValidPaymentAmount,
  normalizePlayerId,
  resolveCheckoutOrigin,
  UNBAN_FIXED_PRICE,
} from "@/lib/store-utils";

describe("Tonny Mods unban service pricing & Mercado Pago rules", () => {
  it("calculates the exact fixed price of R$ 29.90 for unban by ID", () => {
    expect(UNBAN_FIXED_PRICE).toBe(29.9);
    expect(calculateOrderTotal(29.9, 1)).toBe(29.9);
  });

  it("validates numeric player IDs between 5 and 20 digits", () => {
    expect(normalizePlayerId(" 123456789 ")).toBe("123456789");
    expect(() => normalizePlayerId("123")).toThrow();
    expect(() => normalizePlayerId("abc12345")).toThrow();
  });

  it("builds unban request URL and localConfig.json from the serverUrl", () => {
    const base = "https://ariyan-a9x-bd-id-unban.vercel.app/id?unben=abc123";
    expect(buildUnbanRequestUrl(base, "987654321")).toBe(
      "https://ariyan-a9x-bd-id-unban.vercel.app/id?unben=abc123&uid=987654321",
    );
    expect(buildLocalConfigJson(base)).toBe(JSON.stringify({ serverUrl: base }));
  });

  it("rejects invalid quantities and non-positive prices", () => {
    expect(() => calculateOrderTotal(29.9, 0)).toThrow();
    expect(() => calculateOrderTotal(29.9, 11)).toThrow();
    expect(() => calculateOrderTotal(0, 1)).toThrow();
  });

  it("accepts only exact BRL payment amounts matching the order", () => {
    expect(isValidPaymentAmount(29.9, 29.9, "BRL", "BRL")).toBe(true);
    expect(isValidPaymentAmount(25.0, 29.9, "BRL", "BRL")).toBe(false);
    expect(isValidPaymentAmount(29.9, 29.9, "USD", "BRL")).toBe(false);
  });

  it("accepts only numeric payment IDs from Mercado Pago webhooks", () => {
    expect(isNumericPaymentId("1234567890")).toBe(true);
    expect(isNumericPaymentId("../users/me")).toBe(false);
    expect(isNumericPaymentId(null)).toBe(false);
  });

  it("never uses localhost or preview hosts for Mercado Pago back_urls", () => {
    expect(resolveCheckoutOrigin("http://localhost:8080")).toBe(
      "https://project--a371d406-f021-4f32-85ad-c89c73decac8.lovable.app",
    );
    expect(resolveCheckoutOrigin("https://id-preview--abc.lovable.app")).toBe(
      "https://project--a371d406-f021-4f32-85ad-c89c73decac8.lovable.app",
    );
    expect(resolveCheckoutOrigin("https://tonnymods.shop")).toBe("https://tonnymods.shop");
  });
});