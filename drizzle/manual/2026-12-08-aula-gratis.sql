-- aplicar-no-boot
--
-- Aula grátis com conta de aluno (ação ad-aula-gratis).
--
-- A 1ª aula de cada curso abre para quem cria a conta de aluno, sem matrícula
-- (matrícula continua sendo acesso pago). Esta tabela guarda quem abriu a aula
-- grátis de qual curso e quando saiu o e-mail único de 24 h depois da conclusão.
-- O consentimento para esse e-mail é marcado à parte, no cadastro, e o
-- descadastro em 1 clique grava `descadastrado_em`.
-- Só aditivo e idempotente.

ALTER TABLE "ead_users" ADD COLUMN IF NOT EXISTS "consentimento_email_em" timestamp;
ALTER TABLE "ead_users" ADD COLUMN IF NOT EXISTS "descadastrado_em" timestamp;
ALTER TABLE "ead_users" ADD COLUMN IF NOT EXISTS "origem" varchar(80);

CREATE TABLE IF NOT EXISTS "ead_aula_gratis" (
  "id" serial PRIMARY KEY,
  "user_id" integer NOT NULL REFERENCES "ead_users"("id") ON DELETE CASCADE,
  "course_id" integer NOT NULL REFERENCES "ead_courses"("id") ON DELETE CASCADE,
  "aberta_em" timestamp DEFAULT now() NOT NULL,
  "email_enviado_em" timestamp,
  UNIQUE ("user_id", "course_id")
);
