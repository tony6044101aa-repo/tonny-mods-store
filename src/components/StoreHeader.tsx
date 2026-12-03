import { Link } from "@tanstack/react-router";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StoreHeaderProps {
  onOpenOrders?: () => void;
}

export function StoreHeader({ onOpenOrders }: StoreHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/tonny-mods.png"
            alt="tonnymodstore"
            className="h-9 w-9 rounded-lg border border-border object-cover"
          />
          <div className="flex items-center gap-1.5">
            <span className="font-[family-name:var(--font-display)] text-xl font-bold tracking-wide text-foreground">
              tonnymodstore
            </span>
            <BadgeCheck className="h-4.5 w-4.5 fill-primary text-primary-foreground" aria-label="Loja verificada" />
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          {onOpenOrders && (
            <Button variant="outline" size="sm" onClick={onOpenOrders} className="gap-2 rounded-lg">
              <ShieldCheck className="h-4 w-4" />
              <span>Meus Pedidos</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}