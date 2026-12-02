import { Link } from "@tanstack/react-router";
import { BadgeCheck, KeyRound, Search, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface StoreHeaderProps {
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  cartCount?: number;
  onOpenCart?: () => void;
  onOpenOrders?: () => void;
  showSearch?: boolean;
}

export function StoreHeader({
  searchQuery = "",
  onSearchChange,
  cartCount = 0,
  onOpenCart,
  onOpenOrders,
  showSearch = true,
}: StoreHeaderProps) {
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

        {showSearch && onSearchChange && (
          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Procure pelo nome do produto"
              aria-label="Procure pelo nome do produto"
              className="h-10 rounded-full border-border bg-card/80 pl-10 text-sm"
            />
          </div>
        )}

        <div className="flex shrink-0 items-center gap-2">
          {onOpenCart && (
            <Button variant="secondary" size="sm" onClick={onOpenCart} className="relative gap-2 rounded-lg">
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">Carrinho</span>
              {cartCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                  {cartCount}
                </span>
              )}
            </Button>
          )}
          {onOpenOrders && (
            <Button variant="outline" size="sm" onClick={onOpenOrders} className="gap-2 rounded-lg">
              <KeyRound className="h-4 w-4" />
              <span className="hidden sm:inline">Meus Pedidos</span>
            </Button>
          )}
        </div>
      </div>

      {showSearch && onSearchChange && (
        <div className="border-t border-border/60 px-4 py-2.5 md:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Procure pelo nome do produto"
              aria-label="Procure pelo nome do produto"
              className="h-9 rounded-full border-border bg-card/80 pl-10 text-sm"
            />
          </div>
        </div>
      )}
    </header>
  );
}