/**
 * O que entra na contagem de visitas: só gente, só página pública.
 *
 * Robôs que executam JavaScript (o indexador da Meta, o renderizador do Google
 * e do Bing, Lighthouse, ferramentas de SEO, testes automatizados) rodam o
 * mesmo código de medição que um visitante. Cada página que eles abrem nasce
 * numa aba nova, com sessão nova: sem este filtro, cada página rastreada vira
 * uma "visita". Foi o que aconteceu a partir de 27/11/2026, quando o
 * meta-webindexer passou a abrir centenas de páginas por dia.
 *
 * Do user-agent só o NOME do robô é gravado. O de gente não é guardado.
 * Este arquivo não depende de nada do servidor: o navegador usa rotaMedida().
 */

/** Robôs com nome conhecido. A ordem importa: o mais específico primeiro. */
const NOMEADOS: Array<[RegExp, string]> = [
  [/meta-webindexer/i, "Meta-WebIndexer"],
  [/meta-externalagent/i, "Meta-ExternalAgent"],
  [/meta-externalfetcher/i, "Meta-ExternalFetcher"],
  [/facebookexternalhit|facebookcatalog/i, "facebookexternalhit"],
  [/Google-InspectionTool/i, "Google-InspectionTool"],
  [/GoogleOther/i, "GoogleOther"],
  [/Googlebot|AdsBot-Google|Mediapartners-Google|APIs-Google|Google-Read-Aloud|Storebot-Google/i, "Googlebot"],
  [/bingbot|adidxbot|BingPreview/i, "Bingbot"],
  [/Applebot/i, "Applebot"],
  [/OAI-SearchBot/i, "OAI-SearchBot"],
  [/ChatGPT-User/i, "ChatGPT-User"],
  [/GPTBot/i, "GPTBot"],
  [/Perplexity(Bot|-User)/i, "Perplexity"],
  [/ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai/i, "Claude"],
  [/HubSpot/i, "HubSpot"],
  [/Ahrefs/i, "Ahrefs"],
  [/Semrush|SiteAuditBot/i, "Semrush"],
  [/Chrome-Lighthouse|Lighthouse|PageSpeed|GTmetrix/i, "Lighthouse"],
  [/HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|Cypress/i, "Navegador-automatizado"],
  [/vercel/i, "Vercel"],
  [/UptimeRobot|Pingdom|StatusCake|Uptime|Monitor/i, "Monitor-de-uptime"],
];

/**
 * Pistas genéricas de robô. "bot" é testado sem "cubot" (marca de celular que
 * aparece no user-agent de Android de gente).
 */
const GENERICO =
  /bot|crawl|spider|slurp|scrap|archiver|preview|prerender|screenshot|headless|python|curl\/|wget|httpclient|okhttp|axios|node-fetch|undici|go-http|java\/|libwww|feedfetcher/i;

/**
 * Nome do robô (para gravar em `pageviews.robo`) ou null se parece gente.
 * `webdriver` vem do navegador (navigator.webdriver): automação declarada.
 */
export function nomeDoRobo(ua: string | null | undefined, webdriver = false): string | null {
  const texto = (ua ?? "").trim();
  if (texto.length < 12) return "sem-user-agent";
  for (const [padrao, nome] of NOMEADOS) if (padrao.test(texto)) return nome;
  const semCubot = texto.replace(/cubot/gi, "");
  if (GENERICO.test(semCubot)) {
    const token = semCubot.match(/[\w.-]*(?:bot|crawler|spider)[\w.-]*/i)?.[0];
    return (token || "robo-generico").slice(0, 60);
  }
  if (webdriver) return "automacao-webdriver";
  return null;
}

/** Painel, APIs e arquivos internos do Next nunca contam como visita. */
const ROTAS_FORA = /^\/(admin|api|_next)(\/|\?|#|$)/i;

export function rotaMedida(path: string | null | undefined): boolean {
  return !!path && path.startsWith("/") && !ROTAS_FORA.test(path);
}
