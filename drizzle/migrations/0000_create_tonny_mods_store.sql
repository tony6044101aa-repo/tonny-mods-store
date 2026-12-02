CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  subtitle text NOT NULL,
  description text NOT NULL,
  duration_days integer NOT NULL CHECK (duration_days > 0),
  original_price numeric(10, 2) NOT NULL CHECK (original_price > 0),
  price numeric(10, 2) NOT NULL CHECK (price > 0),
  discount_percent integer NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 99),
  image_url text NOT NULL,
  apk_download_url text NOT NULL,
  apk_version text NOT NULL DEFAULT 'v4.2',
  features text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.products TO anon, authenticated;
GRANT ALL ON public.products TO service_role;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active products"
  ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code text UNIQUE NOT NULL,
  access_token text UNIQUE NOT NULL,
  product_id uuid NOT NULL REFERENCES public.products(id),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 10),
  buyer_name text NOT NULL,
  buyer_email text NOT NULL,
  total_amount numeric(10, 2) NOT NULL CHECK (total_amount > 0),
  currency_id text NOT NULL DEFAULT 'BRL',
  payment_method text NOT NULL CHECK (payment_method IN ('pix', 'checkout_pro')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'refunded', 'cancelled')),
  mp_payment_id text,
  mp_preference_id text,
  mp_status_detail text,
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_expires_at timestamptz,
  attempt_number integer NOT NULL DEFAULT 1,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX orders_product_id_idx ON public.orders (product_id);
CREATE INDEX orders_buyer_email_created_at_idx ON public.orders (buyer_email, created_at DESC);

GRANT ALL ON public.orders TO service_role;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.license_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id),
  key_code text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'expired')),
  duration_days integer NOT NULL CHECK (duration_days > 0),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX license_keys_order_id_idx ON public.license_keys (order_id);
CREATE INDEX license_keys_product_id_idx ON public.license_keys (product_id);

GRANT ALL ON public.license_keys TO service_role;

ALTER TABLE public.license_keys ENABLE ROW LEVEL SECURITY;

INSERT INTO public.products (
  slug,
  name,
  subtitle,
  description,
  duration_days,
  original_price,
  price,
  discount_percent,
  image_url,
  apk_download_url,
  apk_version,
  features,
  sort_order
) VALUES
  (
    'tonny-mods-24h',
    'Tonny Mods — Key 24h + APK',
    'Acesso completo por 24 horas com entrega automática',
    'Licença individual válida por 24 horas + download imediato do APK atualizado Tonny Mods. Ideal para testar todos os recursos com ativação instantânea.',
    1,
    24.90,
    9.90,
    60,
    '/products/key-24h.jpg',
    'https://integracao-api-purincash.vercel.app/',
    'v4.2',
    ARRAY['Key gerada na hora após o Pix', 'Download imediato do APK v4.2', 'Suporte Android sem root', 'Atualização automática inclusa'],
    1
  ),
  (
    'tonny-mods-7d',
    'Tonny Mods — Key 7 Dias + APK',
    'Mais vendido • 7 dias de acesso liberado',
    'Licença exclusiva válida por 7 dias completos + download do APK oficial Tonny Mods. Entrega 100% automática logo após a confirmação do Mercado Pago.',
    7,
    59.90,
    24.90,
    58,
    '/products/key-7d.jpg',
    'https://integracao-api-purincash.vercel.app/',
    'v4.2',
    ARRAY['7 dias de licença ativa', 'Key exclusiva gerada automaticamente', 'APK oficial v4.2 liberado no pedido', 'Compatível com Android 10 ao 15'],
    2
  ),
  (
    'tonny-mods-30d',
    'Tonny Mods — Key 30 Dias + APK',
    'Melhor custo-benefício • 30 dias VIP',
    'Plano mensal completo com 30 dias de licença VIP + acesso direto ao APK Tonny Mods atualizado e prioridade nas atualizações do mês.',
    30,
    119.90,
    49.90,
    58,
    '/products/key-30d.jpg',
    'https://integracao-api-purincash.vercel.app/',
    'v4.2',
    ARRAY['30 dias de acesso VIP completo', 'Key exclusiva + APK v4.2 imediato', 'Prioridade em novas versões do APK', 'Re-download liberado pelo código do pedido'],
    3
  );