import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { StoreHeader } from "@/components/StoreHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getOrderStatus,
  retryUnbanOrder,
  type OrderDeliveryView,
} from "@/lib/store.functions";
import { formatBRL } from "@/lib/store-utils";

export const Route = createFileRoute("/pedido/$orderCode")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { token?: string; email?: string; mp_result?: string } => {
    const out: { token?: string; email?: string; mp_result?: string } = {};
    if (typeof search["token"] === "string") out.token = search["token"];
    if (typeof search["email"] === "string") out.email = search["email"];
    if (typeof search["mp_result"] === "string") out.mp_result = search["mp_result"];
    return out;
  },
  head: ({ params }) => ({
    meta: [
      { title: `Desban ${params.orderCode} — Tonny Mods` },
      {
        name: "description",
        content: "Acompanhe seu pagamento no Mercado Pago e o processamento do desban por ID.",
      },
      { property: "og:title", content: `Desban ${params.orderCode} — Tonny Mods` },
      {
        property: "og:description",
        content: "Acompanhe seu pagamento no Mercado Pago e o processamento do desban por ID.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderDeliveryPage,
});

function OrderDeliveryPage() {
  const { orderCode } = Route.useParams();
  const search = Route.useSearch();
  const fetchOrder = useServerFn(getOrderStatus);
  const runRetryUnban = useServerFn(retryUnbanOrder);

  const [order, setOrder] = useState<OrderDeliveryView | null>(null);
  const [emailInput, setEmailInput] = useState(search.email ?? "");
  const [loading, setLoading] = useState(Boolean(search.token || search.email));
  const [checking, setChecking] = useState(false);
  const [retryingUnban, setRetryingUnban] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOrder = useCallback(
    async (opts?: { emailOverride?: string; silent?: boolean }) => {
      const emailToUse = opts?.emailOverride ?? (search.email || emailInput.trim());
      if (!search.token && !emailToUse) return;

      if (!opts?.silent) setChecking(true);
      setErrorMsg(null);
      try {
        const data = await fetchOrder({
          data: {
            orderCode,
            ...(search.token ? { accessToken: search.token } : { buyerEmail: emailToUse }),
            syncMercadoPago: true,
          },
        });
        setOrder(data);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Não foi possível carregar o pedido.");
      } finally {
        setLoading(false);
        setChecking(false);
      }
    },
    [emailInput, fetchOrder, orderCode, search.email, search.token],
  );

  useEffect(() => {
    if (search.token || search.email) {
      void loadOrder();
    }
  }, [search.token, search.email, loadOrder]);

  useEffect(() => {
    if (!order || order.status !== "pending") return;
    const interval = window.setInterval(() => {
      void loadOrder({ silent: true });
    }, 5000);
    return () => window.clearInterval(interval);
  }, [order, loadOrder]);

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado!`);
    } catch {
      toast.error("Não foi possível copiar automaticamente.");
    }
  }

  function downloadLocalConfig(content: string) {
    const blob = new Blob([content], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "localConfig.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("Arquivo localConfig.json baixado!");
  }

  async function handleRetryUnban() {
    const emailToUse = search.email || emailInput.trim();
    if (!search.token && !emailToUse) return;
    setRetryingUnban(true);
    try {
      const res = await runRetryUnban({
        data: {
          orderCode,
          ...(search.token ? { accessToken: search.token } : { buyerEmail: emailToUse }),
        },
      });
      setOrder((prev) =>
        prev
          ? {
              ...prev,
              unbanStatus: res.status,
              unbanResponse: res.response,
              unbanExecutedAt: res.executedAt,
            }
          : prev,
      );
      if (res.status === "completed") {
        toast.success("Solicitação de desban reenviada com sucesso!");
      } else {
        toast.error("O servidor de desban retornou uma falha temporária.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao reenviar desban.");
    } finally {
      setRetryingUnban(false);
    }
  }

  return (
    <div className="min-h-screen">
      <StoreHeader />

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para a loja
        </Link>

        {!search.token && !order && !loading && (
          <div className="rounded-2xl border border-border bg-card p-6">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-foreground">
              Pedido {orderCode}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Informe o e-mail usado na compra para acompanhar seu desban por ID.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void loadOrder({ emailOverride: emailInput.trim() });
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="order-email">E-mail da compra</Label>
                <Input
                  id="order-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="voce@email.com"
                  required
                />
              </div>
              {errorMsg && <p className="text-sm text-destructive">{errorMsg}</p>}
              <Button type="submit" disabled={checking} className="w-full font-semibold">
                {checking ? "Buscando..." : "Ver meu pedido"}
              </Button>
            </form>
          </div>
        )}

        {loading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card py-16">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="mt-3 text-sm text-muted-foreground">Consultando pedido {orderCode}...</p>
          </div>
        )}

        {errorMsg && !loading && !order && (search.token || search.email) && (
          <div className="rounded-2xl border border-destructive/40 bg-card p-6 text-center">
            <XCircle className="mx-auto h-10 w-10 text-destructive" />
            <h1 className="mt-3 text-lg font-semibold text-foreground">{errorMsg}</h1>
            <Button asChild variant="secondary" className="mt-4">
              <Link to="/">Voltar para a loja</Link>
            </Button>
          </div>
        )}

        {order && (
          <div className="space-y-6 rounded-2xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  Pedido {order.orderCode}
                </p>
                <h1 className="mt-0.5 font-[family-name:var(--font-display)] text-3xl font-bold text-foreground">
                  {order.product.name}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {order.playerId ? `ID ${order.playerId} • ` : ""}
                  Total {formatBRL(order.totalAmount)}
                </p>
              </div>

              {order.status === "paid" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-success">
                  <CheckCircle2 className="h-4 w-4" />
                  Pagamento aprovado
                </span>
              ) : order.status === "refunded" || order.status === "cancelled" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-destructive/15 px-3 py-1 text-xs font-semibold text-destructive">
                  <XCircle className="h-4 w-4" />
                  {order.status === "refunded" ? "Reembolsado" : "Cancelado"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                  <Clock className="h-4 w-4" />
                  Aguardando pagamento
                </span>
              )}
            </div>

            {order.status === "pending" && (
              <div className="space-y-5">
                {order.paymentMethod === "pix" && order.pixQrCode ? (
                  <>
                    <div className="flex flex-col items-center rounded-xl border border-border bg-background/70 p-5 text-center">
                      {order.pixQrCodeBase64 && (
                        <img
                          src={`data:image/png;base64,${order.pixQrCodeBase64}`}
                          alt="QR Code Pix Mercado Pago"
                          className="h-52 w-52 rounded-xl bg-foreground p-2"
                        />
                      )}
                      <p className="mt-3 text-sm font-medium text-foreground">
                        Escaneie o QR Code no app do seu banco ou copie o código Pix abaixo
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Assim que o pagamento cair, o desban do ID{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {order.playerId ?? "informado"}
                        </span>{" "}
                        é processado automaticamente aqui.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="pix-copy">Pix Copia e Cola</Label>
                      <div className="flex gap-2">
                        <Input id="pix-copy" readOnly value={order.pixQrCode} className="font-mono text-xs" />
                        <Button
                          type="button"
                          variant="secondary"
                          className="shrink-0 gap-1.5"
                          onClick={() => void copyText(order.pixQrCode!, "Código Pix")}
                        >
                          <Copy className="h-4 w-4" />
                          Copiar
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-border bg-background/60 p-5 text-center">
                    <p className="text-sm text-foreground">
                      Aguardando a confirmação do seu pagamento pelo Mercado Pago.
                    </p>
                  </div>
                )}

                <Button
                  type="button"
                  onClick={() => void loadOrder()}
                  disabled={checking}
                  className="tonny-cta-shadow h-11 w-full gap-2 font-semibold"
                >
                  <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
                  {checking ? "Verificando no Mercado Pago..." : "Já paguei — Verificar agora"}
                </Button>
              </div>
            )}

            {order.status === "paid" && (
              <div className="space-y-5">
                <div className="space-y-3 rounded-xl border border-primary/40 bg-background/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-success" />
                      <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-foreground">
                        Desban por ID
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        order.unbanStatus === "completed"
                          ? "bg-success/15 text-success"
                          : order.unbanStatus === "failed"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-gold/15 text-gold"
                      }`}
                    >
                      {order.unbanStatus === "completed"
                        ? "Enviado ao servidor"
                        : order.unbanStatus === "failed"
                          ? "Falha temporária"
                          : "Processando"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3">
                    <div>
                      <p className="text-xs text-muted-foreground">ID da conta</p>
                      <p className="font-mono text-xl font-bold tracking-wider text-foreground">
                        {order.playerId ?? "—"}
                      </p>
                      {order.unbanResponse && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Retorno do servidor: {order.unbanResponse}
                        </p>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={retryingUnban}
                      onClick={() => void handleRetryUnban()}
                      className="gap-1.5"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${retryingUnban ? "animate-spin" : ""}`} />
                      Reenviar solicitação
                    </Button>
                  </div>
                </div>

                {order.localConfigJson && (
                  <div className="space-y-3 rounded-xl border border-success/30 bg-success/10 p-4">
                    <div className="flex items-center gap-2">
                      <FileJson className="h-5 w-5 text-success" />
                      <p className="text-sm font-semibold text-foreground">
                        Arquivo localConfig.json liberado (sem APK)
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Se o jogo solicitar a configuração local no aparelho, baixe o arquivo abaixo e
                      cole na pasta <span className="font-mono text-foreground">files/</span> do
                      Free Fire — nenhum APK precisa ser instalado.
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        type="button"
                        onClick={() => downloadLocalConfig(order.localConfigJson!)}
                        className="tonny-cta-shadow h-11 flex-1 gap-2 font-semibold"
                      >
                        <Download className="h-4 w-4" />
                        Baixar localConfig.json
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => void copyText(order.localConfigJson!, "localConfig.json")}
                        className="h-11 gap-1.5"
                      >
                        <Copy className="h-4 w-4" />
                        Copiar JSON
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}