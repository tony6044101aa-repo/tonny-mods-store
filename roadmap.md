# Roadmap — Tonny Mods Store

- [x] Ativar Lovable Cloud e conectar Mercado Pago
- [x] Criar tabelas `products`, `orders` e `license_keys` + gerar capas dos produtos
- [x] Definir tema escuro Tonny Mods (`src/styles.css` e `src/routes/__root.tsx`)
- [x] Atualizar catálogo no banco para KEY TRIAL (R$ 4,90) e KEY STANDARD (R$ 9,90)
- [x] Criar camada servidor: Mercado Pago (Pix + Checkout Pro), webhook `/api/public/mercadopago-webhook` e gerador de Keys preparado para integração com `integracao-api-purincash.vercel.app`
- [x] Criar vitrine estilo bannedsstory.shop (`src/routes/index.tsx`), carrinho lateral, checkout Pix/Cartão e consulta de pedidos
- [x] Criar página de pedido confirmado (`src/routes/pedido.$orderCode.tsx`) com cópia de Key e download do APK
- [ ] Verificar build, testes de regras de negócio e preview no navegador
- [ ] Conectar rota/token exatos do painel `integracao-api-purincash.vercel.app` (aguardando resposta do usuário)
