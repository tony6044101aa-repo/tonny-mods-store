import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { calculateOrderTotal, resolveCheckoutOrigin } from "./store-utils";

export interface StoreProduct {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  duration_days: number;
  original_price: number;
  price: number;
  discount_percent: number;
  image_url: string;
  apk_version: string;
  features: string[];
}

export interface OrderDeliveryView {
  orderCode: string;
  status: "pending" | "paid" | "refunded" | "cancelled";
  paymentMethod: "pix" | "checkout_pro";
  quantity: number;
  totalAmount: number;
  buyerName: string;
  buyerEmail: string;
  createdAt: string;
  paidAt: string | null;
  pixQrCode: string | null;
  pixQrCodeBase64: string | null;
  pixExpiresAt: string | null;
  mpStatusDetail: string | null;
  product: {
    name: string;
    subtitle: string;
    imageUrl: string;
    apkVersion: string;
    apkDownloadUrl: string | null;
  };
  keys: Array<{
    keyCode: string;
    status: string;
    durationDays: number;
    expiresAt: string;
  }>;
}

export const listStoreProducts = createServerFn({ method: "GET" }).handler(
  async (): Promise<StoreProduct[]> => {
    const url = process.env["SUPABASE_URL"]!;
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
    const supabasePublic = createClient<Database>(url, key, {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
            h.delete("Authorization");
          }
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });

    const { data, error } = await supabasePublic
      .from("products")
      .select(
        "id, slug, name, subtitle, description, duration_days, original_price, price, discount_percent, image_url, apk_version, features",
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(20);

    if (error) throw new Error(error.message);

    return (data ?? []).map((p) => ({
      ...p,
      original_price: Number(p.original_price),
      price: Number(p.price),
    }));
  },
);

const createCheckoutSchema = z.object({
  productId: z.string().uuid("Produto inválido"),
  quantity: z.number().int().min(1, "Mínimo 1 unidade").max(10, "Máximo 10 unidades"),
  buyerName: z.string().trim().min(2, "Informe seu nome").max(120),
  buyerEmail: z.string().trim().email("Informe um e-mail válido").max(180),
  paymentMethod: z.enum(["pix", "checkout_pro"]),
  clientOrigin: z.string().optional(),
});

export const createCheckoutOrder = createServerFn({ method: "POST" })
  .inputValidator((raw) => createCheckoutSchema.parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const {
      generateAccessToken,
      generateOrderCode,
      mercadopagoRequest,
      MERCADOPAGO_WEBHOOK_URL,
    } = await import("./mercadopago.server");

    const { data: product, error: prodError } = await supabaseAdmin
      .from("products")
      .select("id, slug, name, price, is_active")
      .eq("id", data.productId)
      .eq("is_active", true)
      .maybeSingle();

    if (prodError || !product) {
      throw new Error("Produto não encontrado ou indisponível.");
    }

    const unitPrice = Number(product.price);
    const totalAmount = calculateOrderTotal(unitPrice, data.quantity);
    const orderCode = generateOrderCode();
    const accessToken = generateAccessToken();

    const { data: order, error: insertError } = await supabaseAdmin
      .from("orders")
      .insert({
        order_code: orderCode,
        access_token: accessToken,
        product_id: product.id,
        quantity: data.quantity,
        buyer_name: data.buyerName,
        buyer_email: data.buyerEmail.toLowerCase(),
        total_amount: totalAmount,
        currency_id: "BRL",
        payment_method: data.paymentMethod,
        status: "pending",
        attempt_number: 1,
      })
      .select("id, order_code, access_token, attempt_number")
      .single();

    if (insertError || !order) {
      throw new Error("Não foi possível iniciar o pedido. Tente novamente.");
    }

    if (data.paymentMethod === "pix") {
      interface MpPixResponse {
        id: number | string;
        status?: string;
        date_of_expiration?: string;
        point_of_interaction?: {
          transaction_data?: {
            qr_code?: string;
            qr_code_base64?: string;
          };
        };
      }

      const pix = await mercadopagoRequest<MpPixResponse>("v1/payments", {
        method: "POST",
        idempotencyKey: `pix-${order.id}-${order.attempt_number}`,
        body: {
          transaction_amount: totalAmount,
          payment_method_id: "pix",
          description: `Tonny Mods — ${product.name} (${data.quantity}x)`,
          external_reference: order.id,
          notification_url: MERCADOPAGO_WEBHOOK_URL,
          payer: {
            email: data.buyerEmail.toLowerCase(),
            first_name: data.buyerName,
          },
        },
      });

      const qrCode = pix.point_of_interaction?.transaction_data?.qr_code ?? null;
      const qrCodeBase64 = pix.point_of_interaction?.transaction_data?.qr_code_base64 ?? null;

      await supabaseAdmin
        .from("orders")
        .update({
          mp_payment_id: String(pix.id),
          pix_qr_code: qrCode,
          pix_qr_code_base64: qrCodeBase64,
          pix_expires_at: pix.date_of_expiration ?? null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      return {
        paymentMethod: "pix" as const,
        orderCode: order.order_code,
        accessToken: order.access_token,
        pixQrCode: qrCode,
        pixQrCodeBase64: qrCodeBase64,
        pixExpiresAt: pix.date_of_expiration ?? null,
        initPoint: null as string | null,
      };
    }

    const origin = resolveCheckoutOrigin(data.clientOrigin);
    const returnBase = `${origin}/pedido/${encodeURIComponent(order.order_code)}?token=${encodeURIComponent(order.access_token)}`;

    interface MpPreferenceResponse {
      id: string;
      init_point: string;
    }

    const preference = await mercadopagoRequest<MpPreferenceResponse>("checkout/preferences", {
      method: "POST",
      body: {
        items: [
          {
            title: `Tonny Mods — ${product.name}`,
            quantity: data.quantity,
            unit_price: unitPrice,
            currency_id: "BRL",
          },
        ],
        payer: {
          email: data.buyerEmail.toLowerCase(),
          name: data.buyerName,
        },
        external_reference: order.id,
        notification_url: MERCADOPAGO_WEBHOOK_URL,
        back_urls: {
          success: `${returnBase}&mp_result=success`,
          pending: `${returnBase}&mp_result=pending`,
          failure: `${returnBase}&mp_result=failure`,
        },
        auto_return: "approved",
      },
    });

    await supabaseAdmin
      .from("orders")
      .update({
        mp_preference_id: preference.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    return {
      paymentMethod: "checkout_pro" as const,
      orderCode: order.order_code,
      accessToken: order.access_token,
      pixQrCode: null as string | null,
      pixQrCodeBase64: null as string | null,
      pixExpiresAt: null as string | null,
      initPoint: preference.init_point,
    };
  });

const getOrderSchema = z
  .object({
    orderCode: z.string().trim().min(4).max(32),
    accessToken: z.string().trim().min(10).optional(),
    buyerEmail: z.string().trim().email().optional(),
    syncMercadoPago: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.accessToken || v.buyerEmail), {
    message: "Informe o e-mail da compra ou o link do pedido.",
  });

export const getOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((raw) => getOrderSchema.parse(raw))
  .handler(async ({ data }): Promise<OrderDeliveryView> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncOrderPaymentsFromMercadoPago } = await import("./mercadopago.server");

    const normalizedCode = data.orderCode.toUpperCase();

    let query = supabaseAdmin
      .from("orders")
      .select(
        "id, order_code, access_token, status, payment_method, quantity, total_amount, buyer_name, buyer_email, created_at, paid_at, pix_qr_code, pix_qr_code_base64, pix_expires_at, mp_status_detail, products(name, subtitle, image_url, apk_version, apk_download_url)",
      )
      .eq("order_code", normalizedCode);

    if (data.accessToken) {
      query = query.eq("access_token", data.accessToken);
    } else if (data.buyerEmail) {
      query = query.eq("buyer_email", data.buyerEmail.toLowerCase());
    }

    const { data: order, error } = await query.maybeSingle();
    if (error || !order) {
      throw new Error("Pedido não encontrado. Verifique o código e o e-mail informados.");
    }

    if (order.status === "pending" && data.syncMercadoPago !== false) {
      try {
        await syncOrderPaymentsFromMercadoPago(order.id);
      } catch (err) {
        console.error("Failed to sync order payment:", err);
      }
    }

    const { data: freshOrder } = await supabaseAdmin
      .from("orders")
      .select(
        "id, order_code, status, payment_method, quantity, total_amount, buyer_name, buyer_email, created_at, paid_at, pix_qr_code, pix_qr_code_base64, pix_expires_at, mp_status_detail, products(name, subtitle, image_url, apk_version, apk_download_url)",
      )
      .eq("id", order.id)
      .single();

    const current = freshOrder ?? order;
    const isPaid = current.status === "paid";

    let keys: OrderDeliveryView["keys"] = [];
    if (isPaid) {
      const { data: keyRows } = await supabaseAdmin
        .from("license_keys")
        .select("key_code, status, duration_days, expires_at")
        .eq("order_id", current.id)
        .order("created_at", { ascending: true });

      keys = (keyRows ?? []).map((k) => ({
        keyCode: k.key_code,
        status: k.status,
        durationDays: k.duration_days,
        expiresAt: k.expires_at,
      }));
    }

    const product = current.products as {
      name: string;
      subtitle: string;
      image_url: string;
      apk_version: string;
      apk_download_url: string;
    } | null;

    return {
      orderCode: current.order_code,
      status: current.status as OrderDeliveryView["status"],
      paymentMethod: current.payment_method as OrderDeliveryView["paymentMethod"],
      quantity: current.quantity,
      totalAmount: Number(current.total_amount),
      buyerName: current.buyer_name,
      buyerEmail: current.buyer_email,
      createdAt: current.created_at,
      paidAt: current.paid_at,
      pixQrCode: current.pix_qr_code,
      pixQrCodeBase64: current.pix_qr_code_base64,
      pixExpiresAt: current.pix_expires_at,
      mpStatusDetail: current.mp_status_detail,
      product: {
        name: product?.name ?? "Tonny Mods",
        subtitle: product?.subtitle ?? "",
        imageUrl: product?.image_url ?? "/products/key-24h.jpg",
        apkVersion: product?.apk_version ?? "v4.2",
        apkDownloadUrl: isPaid ? (product?.apk_download_url ?? null) : null,
      },
      keys,
    };
  });