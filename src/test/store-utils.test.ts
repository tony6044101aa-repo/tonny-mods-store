import { describe, expect, it } from "vitest";
import {
  calculateOrderTotal,
  isNumericPaymentId,
  isValidPaymentAmount,
  resolveCheckoutOrigin,
} from "@/lib/store-utils";

describe("Tonny Mods store pricing & Mercado Pago rules", () => {
  it("calculates exact server totals for KEY TRIAL (4.90) and KEY STANDARD (9.90)", () => {
    expect(calculateOrderTotal(4.9, 1)).toBe(4.9);
    expect(calculateOrderTotal(4.9, 3)).toBe(14.7);
    expect(calculateOrderTotal(9.9, 2)).toBe(19.8);
  });

  it("rejects invalid quantities and non-positive prices", () => {
    expect(() => calculateOrderTotal(4.9, 0)).toThrow();
    expect(() => calculateOrderTotal(4.9, 11)).toThrow();
    expect(() => calculateOrderTotal(0, 1)).toThrow();
  });

  it("accepts only exact BRL payment amounts matching the order", () => {
    expect(isValidPaymentAmount(4.9, 4.9, "BRL", "BRL")).toBe(true);
    expect(isValidPaymentAmount(4.5, 4.9, "BRL", "BRL")).toBe(false);
    expect(isValidPaymentAmount(4.9, 4.9, "USD", "BRL")).toBe(false);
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