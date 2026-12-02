-- aplicar-no-boot
--
-- Loja (cursos e projetos com checkout Pix/cartão pelo Asaas) e as tabelas do
-- EAD, que existiam só no schema Drizzle e nunca foram criadas em produção.
-- Só aditivo e idempotente.

CREATE TABLE IF NOT EXISTS "ead_courses" (
  "id" serial PRIMARY KEY,
  "slug" varchar(255) NOT NULL UNIQUE,
  "titulo" varchar(500) NOT NULL,
  "subtitulo" varchar(500),
  "descricao" text,
  "carga_horaria" varchar(20),
  "preco" numeric(10, 2) DEFAULT 0,
  "preco_original" numeric(10, 2),
  "imagem" varchar(500),
  "publico" text,
  "prerequisito" text,
  "objetivo" text,
  "ativo" boolean DEFAULT true,
  "ordem" integer DEFAULT 0,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "ead_modules" (
  "id" serial PRIMARY KEY,
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id"),
  "titulo" varchar(500) NOT NULL,
  "descricao" text,
  "ordem" integer DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS "ead_modules_curso_ordem" ON "ead_modules" ("course_id", "ordem");

CREATE TABLE IF NOT EXISTS "ead_lessons" (
  "id" serial PRIMARY KEY,
  "module_id" integer NOT NULL REFERENCES "ead_modules"("id"),
  "slug" varchar(255) NOT NULL,
  "titulo" varchar(500) NOT NULL,
  "duracao" varchar(20),
  "conteudo" text,
  "entregavel_titulo" varchar(500),
  "entregavel_url" varchar(500),
  "ordem" integer DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS "ead_lessons_modulo_slug" ON "ead_lessons" ("module_id", "slug");

CREATE TABLE IF NOT EXISTS "ead_quiz_questions" (
  "id" serial PRIMARY KEY,
  "module_id" integer REFERENCES "ead_modules"("id"),
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id"),
  "pergunta" text NOT NULL,
  "alternativas" jsonb NOT NULL,
  "resposta_correta" integer NOT NULL,
  "explicacao" text,
  "is_final" boolean DEFAULT false
);

CREATE TABLE IF NOT EXISTS "ead_users" (
  "id" serial PRIMARY KEY,
  "email" varchar(255) NOT NULL UNIQUE,
  "senha_hash" varchar(255) NOT NULL,
  "nome" varchar(255) NOT NULL,
  "telefone" varchar(50),
  "empresa" varchar(255),
  "ativo" boolean DEFAULT true,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "ead_orders" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "ead_users"("id"),
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id"),
  "valor" numeric(10, 2) NOT NULL,
  "metodo" varchar(50),
  "status" varchar(50) DEFAULT 'pendente',
  "mp_preference_id" varchar(255),
  "mp_payment_id" varchar(255),
  "pix_qr_code" text,
  "pix_qr_code_base64" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "paid_at" timestamp
);

CREATE TABLE IF NOT EXISTS "ead_enrollments" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "ead_users"("id"),
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id"),
  "order_id" integer REFERENCES "ead_orders"("id"),
  "created_at" timestamp DEFAULT now() NOT NULL,
  UNIQUE ("user_id", "course_id")
);
-- Garantia de 7 dias: reembolso revoga a matrícula sem apagar o histórico.
ALTER TABLE "ead_enrollments" ADD COLUMN IF NOT EXISTS "revogada_em" timestamp;
ALTER TABLE "ead_enrollments" ADD COLUMN IF NOT EXISTS "pedido_id" integer;
-- Acesso por 12 meses a partir da compra.
ALTER TABLE "ead_enrollments" ADD COLUMN IF NOT EXISTS "expira_em" timestamp;

CREATE TABLE IF NOT EXISTS "ead_progress" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "ead_users"("id"),
  "lesson_id" integer NOT NULL REFERENCES "ead_lessons"("id"),
  "completed" boolean DEFAULT false,
  "completed_at" timestamp,
  UNIQUE ("user_id", "lesson_id")
);

CREATE TABLE IF NOT EXISTS "ead_quiz_attempts" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "ead_users"("id"),
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id"),
  "module_id" integer,
  "is_final" boolean DEFAULT false,
  "score" numeric(5, 2),
  "total_questions" integer,
  "correct_answers" integer,
  "passed" boolean DEFAULT false,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "ead_certificates" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "ead_users"("id"),
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id"),
  "code" varchar(100) NOT NULL UNIQUE,
  "created_at" timestamp DEFAULT now() NOT NULL,
  UNIQUE ("user_id", "course_id")
);

-- ---------------------------------------------------------------- loja

CREATE TABLE IF NOT EXISTS "pedidos" (
  "id" serial PRIMARY KEY,
  "tipo" varchar(20) NOT NULL,                 -- curso | projeto
  "item_slug" varchar(255) NOT NULL,
  "item_nome" varchar(500) NOT NULL,
  "valor" numeric(10, 2) NOT NULL,
  "metodo" varchar(20) NOT NULL,               -- PIX | CREDIT_CARD
  "parcelas" integer DEFAULT 1 NOT NULL,
  "status" varchar(30) DEFAULT 'pendente' NOT NULL,
  "cliente_nome" varchar(255) NOT NULL,
  "cliente_email" varchar(255) NOT NULL,
  "cliente_doc" varchar(20),
  "cliente_telefone" varchar(30),
  "ead_user_id" integer,
  "aceite_termos_em" timestamp,
  "termos_versao" varchar(20),
  "asaas_customer_id" varchar(64),
  "asaas_payment_id" varchar(64),
  "asaas_invoice_url" varchar(500),
  "canal" varchar(20),
  "atribuicao" jsonb,
  "lembrete_enviado_em" timestamp,
  "paid_at" timestamp,
  "reembolsado_em" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "atualizado_em" timestamp DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "pedidos_status_idx" ON "pedidos" ("status", "created_at");
CREATE INDEX IF NOT EXISTS "pedidos_email_idx" ON "pedidos" ("cliente_email");

-- Histórico de mudanças com métrica esperada (comparação 14 dias antes × depois).
CREATE TABLE IF NOT EXISTS "mudancas" (
  "id" serial PRIMARY KEY,
  "data" date NOT NULL,
  "o_que" varchar(300) NOT NULL,
  "metrica" varchar(200) NOT NULL,
  "esperado" varchar(300),
  "referencia" varchar(120) UNIQUE
);

-- Tarefas e decisões do dono que aparecem no painel (status por chave).
CREATE TABLE IF NOT EXISTS "tarefas_dono" (
  "chave" varchar(80) PRIMARY KEY,
  "status" varchar(20) DEFAULT 'aberta' NOT NULL,
  "atualizado_em" timestamp DEFAULT now() NOT NULL
);
