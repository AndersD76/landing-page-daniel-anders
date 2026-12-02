-- aplicar-no-boot
--
-- Indique e ganhe, e-mail de ativação e avaliações reais de alunos.

ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "indicacao" varchar(40);
ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "desconto" numeric(10, 2) DEFAULT 0;
ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "ativacao_enviada_em" timestamp;
ALTER TABLE "pedidos" ADD COLUMN IF NOT EXISTS "recompensa_indicacao_em" timestamp;

CREATE TABLE IF NOT EXISTS "avaliacoes" (
  "id" serial PRIMARY KEY,
  "curso_slug" varchar(255) NOT NULL,
  "ead_user_id" integer NOT NULL,
  "nota" integer NOT NULL,
  "comentario" text,
  "nome_publico" varchar(80) NOT NULL,
  "autoriza_publicar" boolean DEFAULT false NOT NULL,
  "oculta" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  UNIQUE ("curso_slug", "ead_user_id")
);
