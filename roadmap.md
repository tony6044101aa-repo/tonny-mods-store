# Roadmap — Tonny Mods Store

- [x] Ativar Lovable Cloud e conectar Mercado Pago
- [x] Criar tabelas `products`, `orders` e `license_keys` + gerar capas dos produtos
- [x] Definir tema escuro Tonny Mods (`src/styles.css` e `src/routes/__root.tsx`)
- [x] Atualizar catálogo no banco para KEY TRIAL (R$ 4,90) e KEY STANDARD (R$ 9,90)
- [x] Criar camada servidor: Mercado Pago (Pix + Checkout Pro), webhook `/api/public/mercadopago-webhook` e gerador de Keys preparado para integração com `integracao-api-purincash.vercel.app`
- [x] Criar vitrine estilo bannedsstory.shop (`src/routes/index.tsx`), carrinho lateral, checkout Pix/Cartão e consulta de pedidos
- [x] Criar página de pedido confirmado (`src/routes/pedido.$orderCode.tsx`) com cópia de Key e download do APK
- [x] Corrigir erros de tipagem na navegação do pedido
- [x] Extrair `localConfig.json` de `BAN_ID_UNBAN_File.7z` e confirmar valor fixo (R$ 29,90) + substituição do catálogo
- [x] Migrar banco de dados para suportar `player_id` e log de desban + ativar serviço único Desban por ID (R$ 29,90)
- [x] Atualizar servidor (Mercado Pago + disparo via `localConfig.json`)
- [x] Inspecionar `free-ff-api-main.zip` e integrar verificação de dados do jogador do Free Fire pelo ID
- [x] Atualizar interface (vitrine de Desban por ID + verificação Free Fire + página de pedido sem APK)
- [ ] Rodar testes unitários e verificar preview no navegador
