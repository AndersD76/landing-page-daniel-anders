/**
 * Teste do filtro de visitas (src/lib/telemetria/filtro.ts).
 *
 * Os user-agents de robô são os que de fato chamaram /api/track entre 19/11 e
 * 05/12/2026 (log HTTP do Railway). De 27/11 em diante o meta-webindexer fez
 * mais de 90% das chamadas: cada página que ele abre nasce numa aba nova e
 * virava uma "sessão".
 * Os de gente incluem os navegadores embutidos (Instagram, Facebook,
 * LinkedIn, DuckDuckGo, Yandex) e um celular Cubot, que não podem cair como robô.
 *
 * Rodar: npx tsx scripts/teste-visitas.ts
 */

import { nomeDoRobo, rotaMedida } from "../src/lib/telemetria/filtro";

const ROBOS: Array<[string, string]> = [
  [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 (compatible; meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))",
    "Meta-WebIndexer",
  ],
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:147.0) Gecko/20100101 Firefox/147.0 (compatible; meta-webindexer/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler))",
    "Meta-WebIndexer",
  ],
  ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; HubSpot Crawler; +https://www.hubspot.com) Chrome/131.0.0.0 Safari/537.36", "HubSpot"],
  ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ABEvalBot/0.1) Version/11.1.2 Safari/605.1.15", "ABEvalBot"],
  ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ShapBot/0.1.0", "ShapBot"],
  ["Mozilla/5.0 (compatible; Baiduspider-render/2.0; +http://www.baidu.com/search/spider.html)", "Baiduspider-render"],
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36", "Navegador-automatizado"],
  ["Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Googlebot"],
  ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm) Chrome/116.0.1938.76 Safari/537.36", "Bingbot"],
  ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)", "Applebot"],
  ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/145.0.0.0 Safari/537.36", "Navegador-automatizado"],
  ["Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse", "Lighthouse"],
  ["Mozilla/5.0 (compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)", "Monitor-de-uptime"],
  ["vercel-screenshot/1.0", "Vercel"],
  ["facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "facebookexternalhit"],
  ["Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", "Ahrefs"],
  ["python-requests/2.32.3", "robo-generico"],
  ["", "sem-user-agent"],
];

const GENTE: string[] = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0.0.0 Safari/537.36 Edg/154.0.0.0",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 26_3_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/144.0.7559.95 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0",
  "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36 Instagram 350.0.0.42.83 Android",
  "Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.0;]",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.31.1",
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/145.0.0.0 Mobile DuckDuckGo/5 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 YaBrowser/25.12.0.0 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 10; CUBOT_X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Mobile Safari/537.36 GSA/16.40.0",
];

const ROTAS: Array<[string, boolean]> = [
  ["/", true],
  ["/blog/quanto-custa-desenvolver-app-saas-2026", true],
  ["/sites-e-sistemas/passo-fundo?utm_source=whatsapp", true],
  ["/administracao-de-sistemas", true],
  ["/admin", false],
  ["/admin/crescimento", false],
  ["/admin?aba=trafego", false],
  ["/api/track", false],
  ["/_next/static/chunks/app.js", false],
  ["", false],
  ["blog", false],
];

let falhas = 0;
const falha = (msg: string) => {
  falhas++;
  console.error(`FALHOU  ${msg}`);
};

for (const [ua, esperado] of ROBOS) {
  const obtido = nomeDoRobo(ua);
  if (obtido !== esperado) falha(`robô "${ua.slice(0, 70)}" -> ${obtido} (esperado ${esperado})`);
}
for (const ua of GENTE) {
  const obtido = nomeDoRobo(ua);
  if (obtido !== null) falha(`gente "${ua.slice(0, 70)}" -> ${obtido} (esperado null)`);
}
if (nomeDoRobo(GENTE[0], true) !== "automacao-webdriver") falha("navigator.webdriver = true não marcou robô");
for (const [rota, esperado] of ROTAS) {
  if (rotaMedida(rota) !== esperado) falha(`rota "${rota}" -> ${!esperado} (esperado ${esperado})`);
}

const total = ROBOS.length + GENTE.length + 1 + ROTAS.length;
if (falhas) {
  console.error(`\n${falhas} de ${total} casos falharam.`);
  process.exit(1);
}
console.log(`Filtro de visitas: ${total} casos ok (${ROBOS.length} robôs, ${GENTE.length} navegadores de gente, ${ROTAS.length} rotas).`);
