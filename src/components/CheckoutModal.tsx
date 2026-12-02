import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Loader2, Minus, Plus, QrCode, ShieldCheck, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createCheckoutOrder, type StoreProduct } from "@/lib/store.functions";
import { formatBRL } from "@/lib/store-utils";

const RECENT_ORDERS_KEY = "tonny_mods_recent_orders";

export interface SavedOrderRef {
  orderCode: string;
  accessToken: string;
  productName: string;
  createdAt: string;
}

export function saveOrderRef(ref: SavedOrderRef) {
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    const list: SavedOrderRef[] = raw ? JSON.parse(raw) : [];
    const updated = [ref, ...list.filter((item) => item.orderCode !== ref.orderCode)].slice(0, 10);
    localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedOrders(): SavedOrderRef[] {
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    return raw ? (JSON.parse(raw) as SavedOrderRef[]) : [];
  } catch {
    return [];
  }
}

interface CheckoutModalProps {
  product: StoreProduct | null;
  initialQuantity?: number;
  onClose: () => void;
  onOrderCreated?: () => void;
}

export function CheckoutModal({
  product,
  initialQuantity = 1,
  onClose,
  onOrderCreated,
}: CheckoutModalProps) {
  const navigate = useNavigate();
  const runCreateOrder = useServerFn(createCheckoutOrder);
  const [quantity, setQuantity] = useState(initialQuantity);
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "checkout_pro">("pix");
  const [submitting, setSubmitting] = useState(false);

  if (!product) return null;

  const total = Math.round(product.price * quantity * 100) / 100;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;

    const trimmedName = buyerName.trim();
    const trimmedEmail = buyerEmail.trim();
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
          productId: product.id,
          quantity,
          buyerName: trimmedName,
          buyerEmail: trimmedEmail,
          paymentMethod,
          clientOrigin: window.location.origin,
        },
      });

      saveOrderRef({
        orderCode: result.orderCode,
        accessToken: result.accessToken,
        productName: product.name,
        createdAt: new Date().toISOString(),
      });

      onOrderCreated?.();
      onClose();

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
      const msg = err instanceof Error ? err.message : "Erro ao gerar pagamento no Mercado Pago.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md border-border bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="font-[family-name:var(--font-display)] text-2xl font-bold">
            Finalizar Compra
          </DialogTitle>
          <DialogDescription>
            Sua Key e o download do APK são liberados automaticamente após o pagamento.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3">
          <img
            src={product.image_url}
            alt={product.name}
            className="h-14 w-20 rounded-lg object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-foreground">{product.name}</p>
            <p className="text-xs text-muted-foreground">APK {product.apk_version} incluso</p>
            <p className="mt-0.5 font-[family-name:var(--font-display)] text-lg font-bold text-primary">
              {formatBRL(product.price)}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Diminuir quantidade"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
            <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setQuantity((q) => Math.min(10, q + 1))}
              aria-label="Aumentar quantidade"
            >
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="text-sm text-muted-foreground">Total a pagar</span>
            <span className="font-[family-name:var(--font-display)] text-2xl font-bold text-foreground">
              {formatBRL(total)}
            </span>
          </div>

          <Button type="submit" disabled={submitting} className="tonny-cta-shadow h-11 w-full gap-2 text-base font-semibold">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Gerando pagamento...
              </>
            ) : paymentMethod === "pix" ? (
              <>
                <Zap className="h-4 w-4" />
                Gerar QR Code Pix
              </>
            ) : (
              <>
                <CreditCard className="h-4 w-4" />
                Pagar no Mercado Pago
              </>
            )}
          </Button>

          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            Pagamento processado com segurança pelo Mercado Pago
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}