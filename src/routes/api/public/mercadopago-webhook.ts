import { createFileRoute } from "@tanstack/react-router";
import { isNumericPaymentId } from "@/lib/store-utils";

export const Route = createFileRoute("/api/public/mercadopago-webhook")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true }),
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const typeParam = url.searchParams.get("type");
        const topicParam = url.searchParams.get("topic");
        let paymentId: string | null = null;

        if (typeParam === "payment") {
          paymentId = url.searchParams.get("data.id");
        } else if (topicParam === "payment") {
          paymentId = url.searchParams.get("id");
        }

        if (!paymentId) {
          try {
            const body = (await request.json()) as {
              type?: string;
              topic?: string;
              data?: { id?: string | number };
            };
            if (body.type === "payment" && body.data?.id != null) {
              paymentId = String(body.data.id);
            } else if (body.topic === "payment" && body.data?.id != null) {
              paymentId = String(body.data.id);
            }
          } catch {
            // Empty or non-JSON webhook bodies are allowed by Mercado Pago
          }
        }

        if (!isNumericPaymentId(paymentId)) {
          return Response.json({ received: true, ignored: true }, { status: 200 });
        }

        try {
          const { confirmMercadoPagoPayment } = await import("@/lib/mercadopago.server");
          const result = await confirmMercadoPagoPayment(paymentId);
          return Response.json({ received: true, ...result }, { status: 200 });
        } catch (err) {
          console.error("Webhook confirmation error:", err);
          return Response.json({ error: "temporary_failure" }, { status: 500 });
        }
      },
    },
  },
});