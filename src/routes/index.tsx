import { useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Gamepad2, Minus, Plus, ShoppingCart, Trash2, TrendingDown, Zap } from "lucide-react";
import { toast } from "sonner";
import { CheckoutModal } from "@/components/CheckoutModal";
import { OrderLookupModal } from "@/components/OrderLookupModal";
import { StoreHeader } from "@/components/StoreHeader";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { listStoreProducts, type StoreProduct } from "@/lib/store.functions";
import { formatBRL } from "@/lib/store-utils";

const productsQueryOptions = queryOptions({
  queryKey: ["tonny-mods-products"],
  queryFn: () => listStoreProducts(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tonny Mods — Keys & APK com Entrega Automática" },
      {
        name: "description",
        content: "Compre KEY TRIAL ou KEY STANDARD da Tonny Mods pelo Mercado Pago com geração automática de Key e download do APK.",
      },
      { property: "og:title", content: "Tonny Mods — Keys & APK com Entrega Automática" },
      {
        property: "og:description",
        content: "Compre KEY TRIAL ou KEY STANDARD da Tonny Mods pelo Mercado Pago com geração automática de Key e download do APK.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQueryOptions),
  component: StorefrontPage,
});

interface CartItem {
  product: StoreProduct;
  quantity: number;
}

function StorefrontPage() {
  const { data: products } = useSuspenseQuery(productsQueryOptions);
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState<{ product: StoreProduct; quantity: number } | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleProducts = normalizedSearch
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(normalizedSearch) ||
          p.subtitle.toLowerCase().includes(normalizedSearch),
      )
    : products;

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartTotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  function addToCart(product: StoreProduct) {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: Math.min(10, item.quantity + 1) }
            : item,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    toast.success(`${product.name} adicionado ao carrinho.`);
  }

  function updateCartQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(10, item.quantity + delta) }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }

  return (
    <div className="min-h-screen">
      <StoreHeader
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenOrders={() => setOrdersOpen(true)}
      />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest text-gold uppercase">
              Entrega Automática • Mercado Pago
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Keys & APK Tonny Mods
            </h1>
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            Pagou no Pix ou cartão, sua Key exclusiva e o download do APK são liberados na mesma hora.
          </p>
        </div>

        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card/70 px-6 py-14 text-center">
            <p className="text-base font-medium text-foreground">Nenhum produto encontrado para "{searchQuery}".</p>
            <Button variant="secondary" size="sm" className="mt-4" onClick={() => setSearchQuery("")}>
              Ver todos os produtos
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card/95 transition-colors hover:border-primary/50"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-background">
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span
                    title="Entrega instantânea"
                    className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-full border border-border/80 bg-background/85 text-gold backdrop-blur-sm"
                  >
                    <Zap className="h-4 w-4 fill-current" />
                  </span>
                  <span className="absolute right-3 bottom-3 rounded-md border border-border/70 bg-background/85 px-2 py-0.5 text-xs font-semibold text-foreground backdrop-blur-sm">
                    APK {product.apk_version}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-wide text-foreground">
                    {product.name}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">{product.subtitle}</p>

                  <div className="mt-4 flex items-center gap-2">
                    <span className="text-sm text-muted-foreground line-through">
                      {formatBRL(product.original_price)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                      <TrendingDown className="h-3 w-3" />
                      {product.discount_percent}%
                    </span>
                  </div>

                  <div className="mt-1 flex items-end justify-between gap-2">
                    <div>
                      <p className="font-[family-name:var(--font-display)] text-3xl font-bold leading-none text-foreground">
                        {formatBRL(product.price)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">À vista no PIX</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        title="APK Android incluso"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-success/30 bg-success/10 text-success"
                      >
                        <Gamepad2 className="h-4 w-4" />
                      </span>
                      <span
                        title="Key automática"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background/70 text-foreground"
                      >
                        <Zap className="h-4 w-4" />
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 pt-1">
                    <Button
                      onClick={() => setCheckoutTarget({ product, quantity: 1 })}
                      className="tonny-cta-shadow h-11 flex-1 gap-2 rounded-xl font-semibold"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      Comprar agora
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      className="h-11 w-11 shrink-0 rounded-xl"
                      onClick={() => addToCart(product)}
                      aria-label={`Adicionar ${product.name} ao carrinho`}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent className="flex flex-col border-border bg-card text-card-foreground">
          <SheetHeader>
            <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-bold">
              Carrinho
            </SheetTitle>
            <SheetDescription>Revise seus itens antes de ir para o pagamento.</SheetDescription>
          </SheetHeader>

          <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
            {cart.length === 0 ? (
              <div className="rounded-xl border border-border bg-background/50 p-6 text-center">
                <p className="font-medium text-foreground">Seu carrinho está vazio.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Adicione produtos ao seu carrinho para vê-los aqui.
                </p>
              </div>
            ) : (
              cart.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3"
                >
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-12 w-16 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{product.name}</p>
                    <p className="text-xs font-bold text-primary">
                      {formatBRL(product.price * quantity)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateCartQty(product.id, -1)}
                      aria-label="Diminuir"
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-5 text-center text-xs font-semibold">{quantity}</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateCartQty(product.id, 1)}
                      aria-label="Aumentar"
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => updateCartQty(product.id, -quantity)}
                      aria-label="Remover"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Valor Total:</span>
              <span className="font-[family-name:var(--font-display)] text-2xl font-bold text-foreground">
                {formatBRL(cartTotal)}
              </span>
            </div>
            <Button
              disabled={cart.length === 0}
              onClick={() => {
                const first = cart[0];
                if (!first) return;
                setCartOpen(false);
                setCheckoutTarget({ product: first.product, quantity: first.quantity });
              }}
              className="tonny-cta-shadow h-11 w-full font-semibold"
            >
              Ir para a compra
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <CheckoutModal
        product={checkoutTarget?.product ?? null}
        initialQuantity={checkoutTarget?.quantity ?? 1}
        onClose={() => setCheckoutTarget(null)}
        onOrderCreated={() => {
          if (checkoutTarget) {
            setCart((prev) => prev.filter((item) => item.product.id !== checkoutTarget.product.id));
          }
        }}
      />

      <OrderLookupModal open={ordersOpen} onClose={() => setOrdersOpen(false)} />
    </div>
  );
}
