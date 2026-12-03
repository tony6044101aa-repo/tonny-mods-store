ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS player_id TEXT,
  ADD COLUMN IF NOT EXISTS unban_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS unban_response TEXT,
  ADD COLUMN IF NOT EXISTS unban_executed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS orders_player_id_idx ON public.orders (player_id);

UPDATE public.products
SET is_active = false
WHERE slug <> 'unban-id';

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
  is_active,
  sort_order
)
VALUES (
  'unban-id',
  'DESBAN POR ID',
  'Processamento automático via localConfig.json — sem APK',
  'Informe o ID da conta, pague o valor fixo no Mercado Pago e libere o desban automático pelo site sem precisar instalar nenhum APK.',
  365,
  49.90,
  29.90,
  40,
  '/tonny-mods.png',
  '',
  'localConfig.json',
  ARRAY[
    'Sem download ou instalação de APK',
    'Disparo automático no servidor após aprovação do pagamento',
    'Arquivo localConfig.json liberado direto no pedido'
  ],
  true,
  1
)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  subtitle = EXCLUDED.subtitle,
  description = EXCLUDED.description,
  original_price = EXCLUDED.original_price,
  price = EXCLUDED.price,
  discount_percent = EXCLUDED.discount_percent,
  image_url = EXCLUDED.image_url,
  apk_download_url = EXCLUDED.apk_download_url,
  apk_version = EXCLUDED.apk_version,
  features = EXCLUDED.features,
  is_active = true,
  sort_order = 1;