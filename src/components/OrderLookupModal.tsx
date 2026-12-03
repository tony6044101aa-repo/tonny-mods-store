import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const RECENT_ORDERS_KEY = "tonny_mods_recent_orders";

export interface SavedOrderRef {
  orderCode: string;
  accessToken: string;
  playerId: string;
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

interface OrderLookupModalProps {
  open: boolean;
  onClose: () => void;
}

export function OrderLookupModal({ open, onClose }: OrderLookupModalProps) {
  const navigate = useNavigate();
  const [orderCode, setOrderCode] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [recentOrders, setRecentOrders] = useState<SavedOrderRef[]>([]);

  useEffect(() => {
    if (open) {
      setRecentOrders(loadSavedOrders());
    }
  }, [open]);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const code = orderCode.trim().toUpperCase();
    const email = buyerEmail.trim().toLowerCase();
    if (code.length < 4) {
      toast.error("Digite o código do pedido (ex: TM-A1B2C3).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error("Informe o e-mail usado na compra.");
      return;
    }
    onClose();
    await navigate({
      to: "/pedido/$orderCode",
      params: { orderCode: code },
      search: { email },
    });
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-md border-border bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-[family-name:var(--font-display)] text-2xl font-bold">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Minhas solicitações
          </DialogTitle>
          <DialogDescription>
            Consulte seu pedido para acompanhar o status ou baixar os dados novamente.
          </DialogDescription>
        </DialogHeader>

        {recentOrders.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Compras recentes neste aparelho
            </p>
            <div className="space-y-1.5">
              {recentOrders.slice(0, 4).map((item) => (
                <button
                  key={item.orderCode}
                  type="button"
                  onClick={() => {
                    onClose();
                    void navigate({
                      to: "/pedido/$orderCode",
                      params: { orderCode: item.orderCode },
                      search: { token: item.accessToken },
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-border bg-background/60 px-3 py-2 text-left text-sm transition-colors hover:border-primary/60"
                >
                  <div>
                    <p className="font-semibold text-foreground">{item.orderCode}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.playerId ? `ID ${item.playerId}` : "Solicitação online"}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleLookup} className="space-y-3 border-t border-border pt-3">
          <div className="space-y-1.5">
            <Label htmlFor="lookup-code">Código do pedido</Label>
            <Input
              id="lookup-code"
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="Ex: TM-A1B2C3"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lookup-email">E-mail usado na compra</Label>
            <Input
              id="lookup-email"
              type="email"
              value={buyerEmail}
              onChange={(e) => setBuyerEmail(e.target.value)}
              placeholder="voce@email.com"
              required
            />
          </div>
          <Button type="submit" className="w-full font-semibold">
            Consultar minha solicitação
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
