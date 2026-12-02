import { Resend } from "resend";
import { escapeHtml } from "./security";

const FROM_EMAIL = "Daniel Anders <contato@andersdev.com.br>";
const NOTIFY_EMAIL = "danielanders76@gmail.com";

/**
 * Aviso ao dono (lead, venda, alerta, resumo) fica DESLIGADO por decisão de
 * 01/12/2026: o que depende dele aparece no painel /admin/crescimento, que o
 * Prospecta mostra na aba Crescimento. Religar só com AVISOS_DONO_EMAIL=true.
 */
export function avisoDonoAtivo(): boolean {
  return process.env.AVISOS_DONO_EMAIL === "true";
}

function getResend() {
  return new Resend(process.env.RESEND_API_KEY);
}

interface LeadNotificationData {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  message?: string;
  source?: string;
  role?: string;
  scope?: string;
  deadline?: string;
  landingPage?: string;
}

/** Rótulos legíveis do prazo de decisão — ordenam a fila comercial. */
const PRAZO_LABEL: Record<string, string> = {
  agora: "AGORA",
  "90-dias": "90 dias",
  avaliando: "avaliando",
};

/**
 * Assunto que já diz quem é, sem precisar abrir:
 *   Novo lead: Ana Souza (ecommerce/pagamento) — AGORA
 */
function assuntoLead(lead: LeadNotificationData): string {
  const recorte = lead.scope || lead.source || "website";
  const prazo = PRAZO_LABEL[lead.deadline || ""] || "prazo não informado";
  return `Novo lead: ${lead.name} (${recorte}) — ${prazo}`;
}

export async function sendLeadNotification(lead: LeadNotificationData) {
  if (!avisoDonoAtivo()) return;
  try {
    await getResend().emails.send({
      from: FROM_EMAIL,
      to: NOTIFY_EMAIL,
      subject: assuntoLead(lead),
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px;">
          <h2 style="color: #e63946;">Novo lead da landing page</h2>
          <table style="border-collapse: collapse; width: 100%;">
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Nome</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.name)}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Email</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.email)}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Telefone</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.phone || "—")}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Empresa</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.company || "—")}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Papel</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.role || "—")}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Escopo</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.scope || "—")}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Prazo de decisão</td><td style="padding: 8px; border-bottom: 1px solid #eee;"><strong>${escapeHtml(PRAZO_LABEL[lead.deadline || ""] || "—")}</strong></td></tr>
            <tr><td style="padding: 8px; font-weight: bold; border-bottom: 1px solid #eee;">Página de entrada</td><td style="padding: 8px; border-bottom: 1px solid #eee;">${escapeHtml(lead.landingPage || "—")}</td></tr>
            <tr><td style="padding: 8px; font-weight: bold;">Mensagem</td><td style="padding: 8px;">${escapeHtml(lead.message || "—")}</td></tr>
          </table>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send lead notification:", err);
  }
}

export async function sendLeadMagnetEmail(to: string, name: string) {
  try {
    await getResend().emails.send({
      from: FROM_EMAIL,
      to,
      subject: "Seu Template de Especificação de App — Download",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #e63946;">Olá ${escapeHtml(name)}!</h2>
          <p>Obrigado por baixar o <strong>Template de Especificação de App para Startup</strong>.</p>
          <p>Clique no botão abaixo para fazer o download:</p>
          <a href="https://www.andersdev.com.br/downloads/spec-app-startup.pdf"
             style="display: inline-block; padding: 14px 28px; background: #e63946; color: #030303; font-weight: 700; text-decoration: none; border-radius: 8px; margin: 16px 0;">
            BAIXAR TEMPLATE (PDF)
          </a>
          <p style="color: #666; font-size: 14px; margin-top: 24px;">
            Precisa de ajuda pra preencher? Agende uma call gratuita de 15 minutos:
            <a href="https://cal.com/daniel-anders-emx5kl" style="color: #e63946;">Agendar agora</a>
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;">
          <p style="color: #999; font-size: 12px;">Daniel Anders — andersdev.com.br</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Failed to send lead magnet email:", err);
  }
}

export async function sendWebhookNotification(lead: LeadNotificationData) {
  if (!avisoDonoAtivo()) return;
  const slackUrl = process.env.SLACK_WEBHOOK_URL;
  if (slackUrl) {
    try {
      await fetch(slackUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `🚀 ${assuntoLead(lead)} — ${lead.email}`,
        }),
      });
    } catch (err) {
      console.error("Slack webhook failed:", err);
    }
  }
}
