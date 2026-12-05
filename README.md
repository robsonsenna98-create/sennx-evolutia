# Sennx Evolutia — CRM multi-empresa e SDR com IA

Plataforma de CRM e SDR com inteligência artificial para vender para empresas.
A agente de IA **Eva** responde no WhatsApp, qualifica leads (score 0–100),
apresenta a oferta, fecha vendas e passa para o vendedor humano quando preciso.

## O que o sistema faz

- **Site de vendas** do serviço Sennx Evolutia
- **CRM multi-empresa**: cada empresa cliente tem login próprio e só vê os
  próprios leads, conversas, campanhas e faturas
- **Funil Kanban em 7 etapas**, com dashboard de vendas, receita e conversão
- **Caixa de WhatsApp** com a agente Eva (SDR vendedora): responde, qualifica,
  envia proposta com preço cadastrado, fecha a venda e registra no funil
- **Campanhas** de disparo de WhatsApp e ligação (Twilio)
- **Integrações por empresa**: WhatsApp via Evolution API (QR code) ou API
  oficial da Meta, telefonia via Twilio
- **Painel do administrador da Sennx**: cria empresas, planos, usuários e
  bloqueios; **Cobrança** gera a fatura mensal de cada empresa a partir do plano

## Tecnologias

- TanStack Start (React 19) + Vite + Tailwind CSS
- Banco de dados PostgreSQL via Supabase (Lovable Cloud) + Drizzle ORM
- Servidor Nitro (configuração padrão do Lovable, alvo Cloudflare)

## Como rodar localmente

```bash
npm install
cp .env.example .env   # preencha com as chaves do seu projeto Supabase
npm run dev
```

## Deploy

- **Vercel**: projeto `sennx-evolutia`, deploy automático a cada push na
  branch `main` (após ligar o repositório). Configure as variáveis de ambiente
  listadas em `.env.example` no painel da Vercel.
- **Ligação GitHub ↔ Vercel confirmada em 2026-12-05**: repositório
  `robsonsenna98-create/sennx-evolutia` ligado ao projeto Vercel
  `sennx-evolutia`, com deploy automático a cada push na `main`.
- **Lovable (origem)**: projeto "Sennx Sales Orbit"
  (`c85ee1af-93cd-4b45-9e09-b5900ae7b2ab`) — https://lovable.dev/projects/c85ee1af-93cd-4b45-9e09-b5900ae7b2ab

## Variáveis de ambiente

Veja `.env.example`. Nunca commite o arquivo `.env` com chaves reais.

> Atenção: as chaves do Supabase (URL, publishable key e service role key) e
> os tokens de WhatsApp/Twilio de cada empresa são configurados por empresa
> dentro do próprio sistema (aba Integrações) e nas variáveis de ambiente do
> deploy — não estão neste repositório.

---

*Projeto criado com [Lovable](https://lovable.dev). Para continuar editando
pela IA, abra o projeto no [editor Lovable](https://lovable.dev/projects/c85ee1af-93cd-4b45-9e09-b5900ae7b2ab).*
