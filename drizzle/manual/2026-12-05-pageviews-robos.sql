-- aplicar-no-boot
--
-- Visitas sem robô: pageviews ganha "is_bot" e "robo" (nome do robô).
--
-- A coleta própria (/api/track) não depende do aviso de cookies e roda em
-- qualquer navegador que execute JavaScript, inclusive robôs. Desde 27/11/2026
-- o indexador da Meta (meta-webindexer) abre centenas de páginas por dia; cada
-- uma nasce numa aba nova e virava uma "sessão". A partir deste deploy o
-- servidor reconhece o robô pelo user-agent e grava is_bot = true e o nome em
-- "robo" (o user-agent em si não é gravado). Gente fica com is_bot = false.
--
-- Linhas antigas não têm user-agent. Elas são classificadas UMA vez pela
-- assinatura do robô que executa JavaScript: sessão de uma página só, sem
-- referrer nem UTM e em tela de desktop. Ficam com robo = 'estimado-linha-antiga'
-- para separar o estimado do medido. Custo conhecido: quem digitou o endereço
-- no computador e saiu na primeira página também sai da conta nas linhas antigas.
--
-- Ordem pensada para rodar com a versão anterior ainda no ar: a coluna nasce
-- sem padrão (linhas antigas = NULL), ganha o padrão false (linhas novas), as
-- NULL são classificadas e só então a coluna vira NOT NULL.
--
-- Só aditivo e idempotente. Aplicado na inicialização do servidor
-- (src/lib/ops/boot.ts) e registrado em _migracoes. Pode rodar à mão também:
--   DATABASE_URL="..." node scripts/aplicar-migracao.mjs drizzle/manual/2026-12-05-pageviews-robos.sql

ALTER TABLE "pageviews" ADD COLUMN IF NOT EXISTS "is_bot" boolean;
ALTER TABLE "pageviews" ADD COLUMN IF NOT EXISTS "robo" varchar(60);
ALTER TABLE "pageviews" ALTER COLUMN "is_bot" SET DEFAULT false;

UPDATE "pageviews" p
   SET "is_bot" = true, "robo" = 'estimado-linha-antiga'
 WHERE p."is_bot" IS NULL
   AND coalesce(p."canal", 'direto') = 'direto'
   AND p."referrer_host" IS NULL
   AND p."utm_source" IS NULL
   AND p."device" = 'desktop'
   AND NOT EXISTS (SELECT 1 FROM "pageviews" q WHERE q."session_id" = p."session_id" AND q."id" <> p."id");

UPDATE "pageviews" SET "is_bot" = false WHERE "is_bot" IS NULL;

ALTER TABLE "pageviews" ALTER COLUMN "is_bot" SET NOT NULL;
