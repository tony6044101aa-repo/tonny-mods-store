import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  QrCode,
  Search,
  ShieldCheck,
  UserCheck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { OrderLookupModal, saveOrderRef } from "@/components/OrderLookupModal";
import { StoreHeader } from "@/components/StoreHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createCheckoutOrder,
  listStoreProducts,
  lookupFreeFireAccount,
  type FreeFireAccountResult,
} from "@/lib/store.functions";
import {
  formatBRL,
  FREE_FIRE_REGIONS,
  type FreeFireRegion,
  UNBAN_FIXED_PRICE,
} from "@/lib/store-utils";

const productsQueryOptions = queryOptions({
  queryKey: ["tonny-mods-products"],
  queryFn: () => listStoreProducts(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tonny Mods — Desban por ID" },
      {
        name: "description",
        content:
          "Desbanimento por ID do Free Fire com pagamento via Mercado Pago e processamento automático sem APK.",
      },
      { property: "og:title", content: "Tonny Mods — Desban por ID" },
      {
        property: "og:description",
        content:
          "Desbanimento por ID do Free Fire com pagamento via Mercado Pago e processamento automático sem APK.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: StorefrontPage,
});

function StorefrontPage() {
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const navigate = useNavigate();
  const runCreateOrder = createCheckoutOrder;
  const runLookupAccount = lookupFreeFireAccount;

  const unbanProduct = products.find((p) => p.slug === "unban-id") ?? products[0] ?? null;
  const fixedPrice = unbanProduct ? unbanProduct.price : UNBAN_FIXED_PRICE;
  const originalPrice = unbanProduct?.original_price ?? 49.9;

  const [ordersOpen, setOrdersOpen] = useState(false);
  const [playerId, setPlayerId] = useState("");
  const [region, setRegion] = useState<FreeFireRegion>("BR");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "checkout_pro">("pix");
  const [checkingId, setCheckingId] = useState(false);
  const [lookupResult, setLookupResult] = useState<FreeFireAccountResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleVerifyId() {
    const cleaned = playerId.trim().replace(/\s+/g, "");
    if (!/^\d{5,20}$/.test(cleaned)) {
      toast.error("Informe um ID numérico válido do Free Fire (5 a 20 dígitos).");
      return;
    }
    setCheckingId(true);
    setLookupResult(null);
    try {
      const res = await runLookupAccount({ data: { uid: cleaned, region } });
      setLookupResult(res);
      if (res.found && res.account) {
        toast.success(`Conta encontrada: ${res.account.nickname}`);
      } else if (res.apiOffline) {
        toast.warning("API de consulta do Free Fire offline no momento.");
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao consultar ID.");
    } finally {
      setCheckingId(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedId = playerId.trim().replace(/\s+/g, "");
    const trimmedName = buyerName.trim();
    const trimmedEmail = buyerEmail.trim();

    if (!/^\d{5,20}$/.test(cleanedId)) {
      toast.error("Informe um ID numérico válido do Free Fire (5 a 20 dígitos).");
      return;
    }
    if (trimmedName.length < 2) {
      toast.error("Informe seu nome para continuar.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast.error("Informe um e-mail válido.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await runCreateOrder({
        data: {
          ...(unbanProduct ? { productId: unbanProduct.id } : {}),
          playerId: cleanedId,
          buyerName: trimmedName,
          buyerEmail: trimmedEmail,
          paymentMethod,
          clientOrigin: window.location.origin,
        },
      });

      saveOrderRef({
        orderCode: result.orderCode,
        accessToken: result.accessToken,
        playerId: cleanedId,
        createdAt: new Date().toISOString(),
      });

      if (result.paymentMethod === "checkout_pro" && result.initPoint) {
        window.location.href = result.initPoint;
        return;
      }

      await navigate({
        to: "/pedido/$orderCode",
        params: { orderCode: result.orderCode },
        search: { token: result.accessToken },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao gerar pagamento no Mercado Pago.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen">
      <StoreHeader onOpenOrders={() => setOrdersOpen(true)} />

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">
            Processamento automático • Sem APK
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
            Desban por ID
          </h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Digite o ID da sua conta Free Fire, pague o valor fixo de {formatBRL(fixedPrice)} no
            Mercado Pago e libere o desban pelo site sem instalar nenhum APK.
          </p>
        </div>

        <section className="mx-auto max-w-xl rounded-2xl border border-border bg-card/95 p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-foreground">
                {unbanProduct?.name ?? "DESBAN POR ID"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Via localConfig.json • Liberação automática após pagamento
              </p>
            </div>
            <div className="text-right">
              {originalPrice > fixedPrice && (
                <p className="text-xs text-muted-foreground line-through">
                  {formatBRL(originalPrice)}
                </p>
              )}
              <p className="font-[family-name:var(--font-display)] text-3xl font-bold leading-none text-foreground">
                {formatBRL(fixedPrice)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Valor fixo</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="player-id">ID da conta Free Fire (UID)</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id="player-id"
                  inputMode="numeric"
                  value={playerId}
                  onChange={(e) => {
                    setPlayerId(e.target.value.replace(/[^\d]/g, ""));
                    if (lookupResult) setLookupResult(null);
                  }}
                  placeholder="Ex: 1633864660"
                  className="font-mono text-base sm:flex-1"
                  required
                />
                <select
                  aria-label="Região da conta"
                  value={region}
                  onChange={(e) => setRegion(e.target.value as FreeFireRegion)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground sm:w-24"
                >
                  {FREE_FIRE_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => void handleVerifyId()}
                  disabled={checkingId || playerId.length < 5}
                  className="shrink-0 gap-1.5"
                >
                  {checkingId ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  Verificar ID
                </Button>
              </div>
            </div>

            {lookupResult && lookupResult.found && lookupResult.account && (
              <div className="rounded-xl border border-success/40 bg-success/10 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-success">
                  <UserCheck className="h-4 w-4" />
                  Conta verificada no Free Fire
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Nick</span>
                    <p className="truncate font-semibold text-foreground">
                      {lookupResult.account.nickname}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Nível</span>
                    <p className="font-semibold text-foreground">
                      {lookupResult.account.level ?? "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Região</span>
                    <p className="font-semibold text-foreground">{lookupResult.account.region}</p>
                  </div>
                  {lookupResult.account.clanName && (
                    <div>
                      <span className="text-muted-foreground">Guilda</span>
                      <p className="truncate font-semibold text-foreground">
                        {lookupResult.account.clanName}
                      </p>
                    </div>
                  )}
                  {lookupResult.account.liked !== null && (
                    <div>
                      <span className="text-muted-foreground">Curtidas</span>
                      <p className="font-semibold text-foreground">
                        {lookupResult.account.liked.toLocaleString("pt-BR")}
                      </p>
                    </div>
                  )}
                  {lookupResult.account.creditScore !== null && (
                    <div>
                      <span className="text-muted-foreground">Crédito</span>
                      <p className="font-semibold text-foreground">
                        {lookupResult.account.creditScore}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {lookupResult && !lookupResult.found && (
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-background/70 p-3 text-xs text-muted-foreground">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <p>{lookupResult.message}</p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="checkout-name">Seu nome</Label>
                <Input
                  id="checkout-name"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Ex: Lucas Silva"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="checkout-email">Seu e-mail</Label>
                <Input
                  id="checkout-email"
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="voce@email.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Forma de pagamento (Mercado Pago)</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("pix")}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                    paymentMethod === "pix"
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <QrCode className="h-4 w-4 text-success" />
                  Pix na hora
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("checkout_pro")}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                    paymentMethod === "checkout_pro"
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border bg-background/50 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <CreditCard className="h-4 w-4 text-primary" />
                  Cartão / MP
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="tonny-cta-shadow h-12 w-full gap-2 rounded-xl text-base font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Gerando pagamento...
                </>
              ) : paymentMethod === "pix" ? (
                <>
                  <Zap className="h-4 w-4" />
                  Gerar Pix — {formatBRL(fixedPrice)}
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  Pagar no Mercado Pago — {formatBRL(fixedPrice)}
                </>
              )}
            </Button>

            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              Pagamento seguro pelo Mercado Pago • Sem entrega de APK
            </p>
          </form>
        </section>

        <section className="mx-auto mt-10 grid max-w-xl grid-cols-1 gap-4 text-center sm:grid-cols-3">
          <div className="space-y-1">
            <p className="font-[family-name:var(--font-display)] text-lg font-bold text-foreground">
              1. Digite o ID
            </p>
            <p className="text-xs text-muted-foreground">
              Informe e verifique o UID da conta Free Fire.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-[family-name:var(--font-display)] text-lg font-bold text-foreground">
              2. Pague {formatBRL(fixedPrice)}
            </p>
            <p className="text-xs text-muted-foreground">
              Pix na hora ou cartão via Mercado Pago.
            </p>
          </div>
          <div className="space-y-1">
            <p className="flex items-center justify-center gap-1 font-[family-name:var(--font-display)] text-lg font-bold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-success" />
              3. Desban liberado
            </p>
            <p className="text-xs text-muted-foreground">
              Disparo automático + localConfig.json pronto, sem APK.
            </p>
          </div>
        </section>
      </main>

      <OrderLookupModal open={ordersOpen} onClose={() => setOrdersOpen(false)} />
    </div>
  );
}
