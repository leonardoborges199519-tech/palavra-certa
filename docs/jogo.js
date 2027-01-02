{
// ================== Utilidades ==================
const $ = id => document.getElementById(id);
const tirarAcento = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const guardar = {
  // valor vazio (null) conta como "não tem": volta o padrão
  ler(k, padrao) { try { const v = localStorage.getItem("pc2:" + k); const x = v ? JSON.parse(v) : null; return x === null || x === undefined ? padrao : x; } catch (e) { return padrao; } },
  salvar(k, v) { try { if (v === null || v === undefined) localStorage.removeItem("pc2:" + k); else localStorage.setItem("pc2:" + k, JSON.stringify(v)); } catch (e) {} }
};
function aleatorio(seed) { // mulberry32: mesmo seed, mesma sequência
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Identidade deste aparelho (para salas online e ranking)
let MEU_ID = guardar.ler("id", null);
if (!MEU_ID) { MEU_ID = "j" + Math.random().toString(36).slice(2, 10); guardar.salvar("id", MEU_ID); }
const nomeJogador = () => (guardar.ler("nome", "") || "").trim().slice(0, 14);
// Endereço do site (para links de Sobre e Privacidade). No próprio site, links relativos.
const SITE = /(^|\.)palavra-certa\.app\.br$|\.github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) ? "" : "https://palavra-certa.app.br/";

// ================== Palavras ==================
const VALIDA = new Map(); // "ACAO" -> "AÇÃO"
for (const w of window.VALIDAS) VALIDA.set(tirarAcento(w), w.toUpperCase());
const RESP = window.RESPOSTAS.map(tirarAcento);
for (const w of window.RESPOSTAS) VALIDA.set(tirarAcento(w), w.toUpperCase());
// 6 letras e Temas (temas.js)
const SEIS = (window.SEIS || []).map(tirarAcento);
for (const w of window.VALIDAS6 || []) VALIDA.set(tirarAcento(w), w.toUpperCase());
for (const w of window.SEIS || []) VALIDA.set(tirarAcento(w), w.toUpperCase());
const TEMAS = {}; // id -> { nome, e, palavras }
for (const id in window.TEMAS || {}) {
  const [nome, e, ps] = window.TEMAS[id];
  TEMAS[id] = { nome, e, palavras: ps.map(w => { const k = tirarAcento(w); if (!VALIDA.has(k)) VALIDA.set(k, w.toUpperCase()); return k; }) };
}
const comAcento = k => VALIDA.get(k) || k;
const NAO = new Set((window.NAO_SORTEAR || []).map(tirarAcento));
const BOAS = RESP.filter(w => !NAO.has(w));
// palavra do fim da rodada: tocar nela abre o significado no dicionário (nos portais não pode ter link para fora)
const quadroPalavra = (p, cls) => window.PALAVRA_PORTAL ? `<span class="${cls}">${esc(p)}</span>`
  : `<a class="${cls}" href="https://www.dicio.com.br/pesquisa.php?q=${encodeURIComponent(p.toLowerCase())}" target="_blank" rel="noopener" title="Ver o significado de ${esc(p)}">${esc(p)}</a>`;
const dicaSignificado = () => window.PALAVRA_PORTAL ? "" : `<p class="cd signif">📖 Toque na palavra para ver o significado</p>`;

// boas = true: pula as palavras que saíram do sorteio
function sortear(n, rnd, boas) {
  const out = [];
  while (out.length < n) { const w = RESP[Math.floor(rnd() * RESP.length)]; if (!out.includes(w) && !(boas && NAO.has(w))) out.push(w); }
  return out;
}

// Dia local (fuso do computador)
function hojeStr(d = new Date()) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function numeroDoDia(d = new Date()) { return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 0, 1)) / 864e5); }
function palavrasDoDia(modo) {
  const n = numeroDoDia();
  const boas = n >= 364; // lista limpa a partir de 31/12/2026 (não muda a palavra de um dia que já começou)
  if (modo === "solo") {
    let i = ((n % RESP.length) + RESP.length) % RESP.length;
    while (boas && NAO.has(RESP[i])) i = (i + 701) % RESP.length;
    return [RESP[i]];
  }
  if (modo === "tema") { // o tema muda a cada dia, e as palavras de cada tema saem embaralhadas, sem repetir
    const ids = Object.keys(TEMAS), ps = TEMAS[ids[n % ids.length]].palavras, volta = Math.floor(n / ids.length);
    const ordem = ps.slice(), rnd = aleatorio(Math.floor(volta / ps.length) * 31 + 977);
    for (let i = ordem.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]]; }
    return [ordem[volta % ps.length]];
  }
  const cfg = MODOS[modo];
  return sortear(cfg.n, aleatorio(n * 7919 + (modo === "dueto" ? 101 : 202)), boas);
}

const MODOS = {
  solo: { n: 1, linhas: 6, nome: "Solo" },
  dueto: { n: 2, linhas: 7, nome: "Dueto" },
  quarteto: { n: 4, linhas: 9, nome: "Quarteto" },
  online: { n: 1, linhas: 6, nome: "Online" },
  seis: { n: 1, linhas: 6, nome: "6 letras", curto: "SEIS" },
  tema: { n: 1, linhas: 6, nome: "Tema", curto: "TEMA" },
  sobrev: { n: 1, linhas: 6, nome: "Sobrevivência", curto: "VIDAS" },
  emb: { n: 1, linhas: 1, nome: "Embaralhada", curto: "MISTURA" },
  desafio: { n: 1, linhas: 6, nome: "Desafio" },
  relogio: { n: 1, linhas: 6, nome: "Relógio" },
  rel10s: { n: 1, linhas: 6, nome: "Relógio" }
};
// Contra o relógio: desde 31/12/2026 são 10 minutos, com ranking e recorde próprios ("rel10s").
// ("rel10" foi a versão com dicas, que durou uma hora e saiu; não usar esse nome de novo.)
// "relogio" é o antigo, de 2 minutos: guarda os recordes antigos e continua valendo no campeonato relâmpago.
const ehRel = m => m === "relogio" || m === "rel10s";
// modos em que o ranking é por pontos (o melhor do dia), e não por tentativas
const ehPts = m => ehRel(m) || m === "sobrev" || m === "emb";
const MODOS_DIA = ["solo", "dueto", "quarteto", "tema"]; // têm palavra do dia
const MODOS_RANK = ["solo", "dueto", "quarteto", "tema", "rel10s", "sobrev", "emb", "relogio"]; // dão medalha do dia e prêmio da semana
const REL_MIN = 10;

function avaliar(chute, alvo) { // "c" certa, "p" presente, "a" ausente
  const L = alvo.length, res = Array(L).fill("a"), resto = alvo.split("");
  for (let i = 0; i < L; i++) if (chute[i] === alvo[i]) { res[i] = "c"; resto[i] = null; }
  for (let i = 0; i < L; i++) {
    if (res[i] === "c") continue;
    const j = resto.indexOf(chute[i]);
    if (j >= 0) { res[i] = "p"; resto[j] = null; }
  }
  return res;
}

// ================== Tema ==================
function aplicarTema() {
  const t = guardar.ler("tema", "light");
  document.documentElement.setAttribute("data-theme", t); // começa sempre no claro; "auto" segue o aparelho, só se a pessoa escolher
}
aplicarTema();
// Animações: ligadas por padrão, mesmo se o Windows estiver com "efeitos de animação" desligados
const animOn = () => guardar.ler("anim", "on") !== "off";
function aplicarAnim() { document.documentElement.classList.toggle("calmo", !animOn()); }
aplicarAnim();

// ================== Avisos ==================
function aviso(txt, ms = 1800, cls = "") {
  const d = document.createElement("div"); d.textContent = txt; $(cls === "conq" ? "conqBox" : "toast").appendChild(d);
  setTimeout(() => d.remove(), ms);
}

// ================== Sons ==================
// Gerados na hora (Web Audio), sem arquivos de som.
const somOn = () => guardar.ler("som", "on") !== "off";
const Som = (() => {
  let ctx = null;
  function pegar() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function nota(freq, ini, dur, tipo = "sine", vol = .08, freqFim) {
    const a = pegar(); if (!a) return;
    const t = a.currentTime + ini, o = a.createOscillator(), g = a.createGain();
    o.type = tipo; o.frequency.setValueAtTime(freq, t);
    if (freqFim) o.frequency.exponentialRampToValueAtTime(freqFim, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .03);
  }
  // sons das teclas (loja)
  const ESCALA = [523, 587, 659, 784, 880, 1047]; let passo = 0;
  const TECLAS = {
    padrao: () => nota(520 + Math.random() * 80, 0, .05, "triangle", .05),
    maquina: () => { nota(1900 + Math.random() * 500, 0, .025, "square", .025); nota(180, .012, .04, "triangle", .06); },
    bolha: () => nota(320 + Math.random() * 120, 0, .1, "sine", .08, 900),
    retro: () => nota([330, 392, 494, 587][Math.floor(Math.random() * 4)], 0, .07, "square", .028),
    piano: () => { const f = ESCALA[passo++ % ESCALA.length]; nota(f, 0, .32, "triangle", .07); nota(f * 2, 0, .16, "sine", .02); },
    madeira: () => nota(240 + Math.random() * 50, 0, .06, "sine", .12, 150),
    laser: () => nota(1300, 0, .09, "sawtooth", .022, 260)
  };
  const sons = {
    tecla: () => (TECLAS[String(guardar.ler("visual", {}).som || "").split(":")[1]] || TECLAS.padrao)(),
    apagar: () => nota(300, 0, .06, "triangle", .05),
    c: () => nota(784, 0, .13, "sine", .07),
    p: () => nota(587, 0, .13, "sine", .07),
    a: () => nota(294, 0, .13, "sine", .06),
    erro: () => { nota(170, 0, .09, "sawtooth", .035); nota(140, .11, .13, "sawtooth", .035); },
    vitoria: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * .11, .24, "triangle", .08)),
    derrota: () => [392, 330, 262].forEach((f, i) => nota(f, i * .17, .32, "triangle", .07)),
    conquista: () => { nota(988, 0, .16, "sine", .07); nota(1319, .13, .34, "sine", .07); },
    abrir: () => nota(220, 0, .38, "sine", .05, 880),
    campeao: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => nota(f, i * .12, .28, "triangle", .08))
  };
  return { teste(t) { try { for (let i = 0; i < 5; i++) setTimeout(() => (TECLAS[t] || TECLAS.padrao)(), i * 130); } catch (e) {} }, tocar(n) { if (!somOn()) return; try { sons[n] && sons[n](); } catch (e) {} } };
})();
function desenharBotaoSom() {
  $("bSom").innerHTML = somOn()
    ? '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  $("bSom").setAttribute("aria-label", somOn() ? "Desligar som" : "Ligar som");
  $("bSom").title = somOn() ? "Som ligado" : "Som desligado";
}

// ================== Confete ==================
function confete(qtd = 140, tipo) {
  if (!animOn()) return;
  tipo = tipo || (typeof Visual !== "undefined" ? Visual.conf() : "padrao");
  const GLIFOS = { estrelas: ["★", "✦", "★"], coracoes: ["♥", "❤", "♥"], letras: "ABCDEFGHIJLMNOPQRSTUVXZ".split(""), festa: ["🎉", "✨", "⭐", "🎊", "🏆"], neve: ["❄", "❅", "❆"], dinheiro: ["🪙", "🪙", "💰"], flores: ["🌸", "🌺", "🌼", "🌷"], frutas: ["🍓", "🍌", "🍍", "🍉", "🥭"], bichos: ["🐶", "🐱", "🐸", "🐵", "🦜"], baloes: ["🎈", "🎈", "🎀"], fogos: ["🎆", "🎇", "✨", "🥂"], bola: ["⚽", "🏆", "⚽"], doces: ["🍭", "🍬", "🍩", "🧁"] }[tipo];
  const CORES = { neve: ["#ffffff", "#cfe9ff", "#9fd2f5"], estrelas: ["#f5c542", "#ffe08a", "#ffffff", "#e8a317"], coracoes: ["#e0405a", "#ff7a93", "#c4302b", "#ffb3c1"], letras: [getComputedStyle(document.documentElement).getPropertyValue("--certa").trim() || "#538d4e", getComputedStyle(document.documentElement).getPropertyValue("--quase").trim() || "#b59f3b", "#6b5a2e"] }[tipo];
  const cv = document.createElement("canvas"); cv.className = "confete"; document.body.appendChild(cv);
  const W = innerWidth, H = innerHeight, dpr = devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr;
  const x = cv.getContext("2d"); x.scale(dpr, dpr);
  const cores = ["#538d4e", "#b59f3b", "#6b5a2e", "#e9dcc9", "#c4302b", "#ffffff"];
  const ps = Array.from({ length: qtd }, () => ({
    x: W / 2 + (Math.random() - .5) * W * .35, y: H * .38,
    vx: (Math.random() - .5) * 15, vy: -Math.random() * 15 - 5,
    r: Math.random() * 7 + 5, a: Math.random() * 6, va: (Math.random() - .5) * .45,
    c: (CORES || cores)[Math.floor(Math.random() * (CORES || cores).length)],
    g: GLIFOS ? GLIFOS[Math.floor(Math.random() * GLIFOS.length)] : null
  }));
  const t0 = performance.now(), DUR = 2900;
  const quadro = t => {
    const dt = t - t0; x.clearRect(0, 0, W, H);
    x.globalAlpha = Math.max(0, 1 - Math.max(0, dt - 1800) / (DUR - 1800));
    for (const p of ps) {
      p.vy += .38; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c;
      if (p.g === "🪙" && window.Moeda && Moeda.img.complete) x.drawImage(Moeda.img, -p.r * 1.4, -p.r * 1.4, p.r * 2.8, p.r * 2.8);
      else if (p.g) { x.font = `800 ${Math.round(p.r * 2.6)}px Rubik, system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(p.g, 0, 0); }
      else x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      x.restore();
    }
    if (dt < DUR) requestAnimationFrame(quadro); else cv.remove();
  };
  requestAnimationFrame(quadro);
}

// ================== Moedas 🪙 ==================
// O saldo é um extrato: ganhos (g) e gastos (s), cada um com uma chave única.
// Assim, juntar celular e PC não duplica nem perde nada: vale o maior valor de cada chave.
const Moedas = (() => {
  const vazio = () => ({ g: {}, s: {}, u: {}, log: [] });
  const ler = () => Object.assign(vazio(), guardar.ler("carteira", null) || {});
  const soma = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  function salvar(c, motivo, v, quieto) {
    if (motivo) { c.log = [{ t: Date.now(), m: motivo, v }, ...(c.log || [])].slice(0, 30); }
    guardar.salvar("carteira", c);
    if (typeof Sync !== "undefined") Sync.agendar();
    const el = $("saldo"); if (el) { el.textContent = saldo(); const p = el.parentElement; p.classList.remove("pulou"); void p.offsetWidth; p.classList.add("pulou"); }
    if (!quieto && v > 0) aviso(`🪙 +${v} · ${motivo}`, 1900);
    if (typeof G !== "undefined" && G && v > 0) G.moedas = (G.moedas || 0) + v;
  }
  const saldo = () => { const c = ler(); return soma(c.g) - soma(c.s); };
  // ganha uma vez só por chave
  function ganhar(chave, v, motivo, quieto) {
    const c = ler(); if (chave in c.g) return 0;
    c.g[chave] = v; salvar(c, motivo, v, quieto); return v;
  }
  // soma no mesmo dia (ex.: 1 moeda por palavra no Jogar)
  function somarDia(chave, v, motivo) {
    if (!v) return 0;
    const c = ler(); c.g[chave] = (c.g[chave] || 0) + v; salvar(c, motivo, v, true); return v;
  }
  function gastar(chave, v, motivo) {
    const c = ler(); if (soma(c.g) - soma(c.s) < v) return false;
    c.s[chave] = v; salvar(c, motivo, -v, true); return true;
  }
  const temItem = id => !!ler().s["item|" + id];
  function protetores() { const c = ler(); return Object.keys(c.s).filter(k => k.startsWith("prot|")).length - Object.keys(c.u).filter(k => k.startsWith("prot|")).length; }
  function usarProtetor(dia) { const c = ler(); if (c.u["prot|" + dia]) return; c.u["prot|" + dia] = 1; salvar(c, "🧊 Protetor usado", 0, true); }
  function juntar(a, b) {
    a = Object.assign(vazio(), a || {}); b = Object.assign(vazio(), b || {});
    const r = vazio();
    // cada chave: se existe nos dois aparelhos vale o maior; se só num, vale o dele (inclusive ajuste negativo)
    for (const k of ["g", "s", "u"]) { r[k] = Object.assign({}, b[k], a[k]); for (const x in b[k]) if (x in a[k]) r[k][x] = Math.max(+a[k][x] || 0, +b[k][x] || 0); }
    const vistos = new Set(); r.log = [...(a.log || []), ...(b.log || [])].sort((x, y) => y.t - x.t || (x.m < y.m ? -1 : 1)).filter(x => { const k = x.t + x.m; if (vistos.has(k)) return false; vistos.add(k); return true; }).slice(0, 30);
    return r;
  }
  // bônus de boas-vindas: 100 + 25 por conquista que a pessoa já tinha
  function iniciar() {
    const n = Object.keys(guardar.ler("conquistas", {})).length;
    ganhar("bonus|boasvindas", 100 + n * 25, "Bônus de boas-vindas da loja", true);
  }
  return { saldo, ganhar, somarDia, gastar, temItem, protetores, usarProtetor, juntar, ler, iniciar };
})();

// ================== Itens da loja e visual ==================
const ITENS = [
  { id: "app:padrao", cat: "app", nome: "Clássico", preco: 0 },
  { id: "app:meu", cat: "app", nome: "Do seu jeito 🎨", desc: "Escolha a cor que quiser e troque quando quiser.", preco: 400, novo: 1 },
  ...[["ceu", "Céu", 150, "#3f8fe0"], ["menta", "Menta", 150, "#2fb58a"], ["rosa", "Rosa", 150, "#e85a94"], ["lavanda", "Lavanda", 150, "#8f63dd"], ["pessego", "Pêssego", 150, "#f08548"], ["limonada", "Limonada", 150, "#d9bd1f"],
    ["cinza", "Cinza", 100, "#808080"], ["morango", "Morango", 200, "#e04545"], ["mata", "Mata", 200, "#4c9a3f"], ["lagoa", "Lagoa", 200, "#1fa3b5"], ["noturno", "Azul-noite", 200, "#3b4fc4"], ["uva", "Uva", 200, "#b344c9"]]
    .map(([k, nome, preco, tom]) => ({ id: "app:" + k, cat: "app", nome, preco, tom, novo: 1 })),
  { id: "cor:padrao", cat: "cores", nome: "Clássico", preco: 0, v: ["", ""] },
  { id: "cor:contraste", cat: "cores", nome: "Alto contraste", desc: "Laranja e azul, ótimo para daltônicos. Grátis.", preco: 0, v: ["#f5793a", "#4a9fe0"] },
  { id: "cor:oceano", cat: "cores", nome: "Oceano", preco: 150, v: ["#1f8a9e", "#e0a64b"] },
  { id: "cor:floresta", cat: "cores", nome: "Floresta", preco: 150, v: ["#2f6b3a", "#b5854b"] },
  { id: "cor:neon", cat: "cores", nome: "Neon", preco: 200, v: ["#0fb764", "#e2b714"] },
  { id: "cor:doce", cat: "cores", nome: "Doce", preco: 200, v: ["#45a98a", "#e98b52"] },
  { id: "cor:por", cat: "cores", nome: "Pôr do sol", preco: 250, v: ["#d9546e", "#f0962f"] },
  { id: "cor:uva", cat: "cores", nome: "Uva", preco: 250, v: ["#7a4fb5", "#d18b2f"] },
  { id: "cor:ouro", cat: "cores", nome: "Ouro", desc: "Para quem chegou longe.", preco: 1000, v: ["#c39a1f", "#8f9aa6"] },
  { id: "cor:brasil", cat: "cores", nome: "Brasil 🇧🇷", preco: 300, v: ["#009c3b", "#e0b400"] },
  { id: "cor:natal", cat: "cores", nome: "Natal 🎄", preco: 250, v: ["#1b7f3b", "#c62828"] },
  { id: "cor:cafe", cat: "cores", nome: "Café", preco: 150, v: ["#6f4e37", "#c08a4a"] },
  { id: "cor:chiclete", cat: "cores", nome: "Chiclete", preco: 200, v: ["#d6458f", "#3aa6d9"] },
  { id: "cor:noite", cat: "cores", nome: "Noite", preco: 250, v: ["#4b5bd6", "#a66ad9"] },
  { id: "cor:lava", cat: "cores", nome: "Lava", preco: 300, v: ["#d9480f", "#e69500"] },
  { id: "cor:gelo", cat: "cores", nome: "Gelo", preco: 200, v: ["#1f8fc4", "#7fb7cc"] },
  ...[["melancia", "Melancia 🍉", 200, "#2e8b57", "#e2506a"], ["flamingo", "Flamingo 🦩", 250, "#d9487d", "#e58a3c"], ["safira", "Safira", 250, "#1f5fbf", "#5f8fa8"], ["esmeralda", "Esmeralda", 300, "#0b7a5b", "#b08d2a"],
    ["vinho", "Vinho", 200, "#8c2342", "#b5803a"], ["galaxia", "Galáxia 🌌", 400, "#5b2fa8", "#c2459b"], ["limao", "Limão 🍋", 150, "#5c8a14", "#c79a00"], ["chocolate", "Chocolate 🍫", 200, "#5a3420", "#c2703d"],
    ["anonovo", "Ano Novo 🎆", 250, "#b8860b", "#5b6f8f"], ["robo", "Robô 🤖", 300, "#37708a", "#8a7a9a"]].map(([k, nome, preco, a, b]) => ({ id: "cor:" + k, cat: "cores", nome, preco, v: [a, b], novo: 1 })),
  { id: "est:padrao", cat: "estilo", nome: "Clássico", preco: 0 },
  { id: "est:redondo", cat: "estilo", nome: "Arredondado", preco: 100 },
  { id: "est:pixel", cat: "estilo", nome: "Pixel", preco: 150 },
  { id: "est:bolinha", cat: "estilo", nome: "Bolinhas", preco: 200 },
  { id: "est:vidro", cat: "estilo", nome: "Vidro", preco: 300 },
  ...[["tecla", "Botão 3D", 250], ["contorno", "Contorno", 200], ["folha", "Folha", 150], ["gota", "Balão de fala", 200], ["costura", "Costurado", 250], ["brilho", "Brilhante", 400]].map(([k, nome, preco]) => ({ id: "est:" + k, cat: "estilo", nome, preco, novo: 1 })),
  { id: "anim:padrao", cat: "anim", nome: "Virar", preco: 0 },
  { id: "anim:giro", cat: "anim", nome: "Giro de lado", preco: 150 },
  { id: "anim:pulo", cat: "anim", nome: "Pulinho", preco: 200 },
  { id: "anim:estouro", cat: "anim", nome: "Estouro", preco: 250 },
  { id: "anim:treme", cat: "anim", nome: "Tremidinha", preco: 200 },
  { id: "anim:mola", cat: "anim", nome: "Mola", preco: 250 },
  ...[["queda", "Queda", 200], ["rodopio", "Rodopio", 250], ["zoom", "Zoom", 200], ["gelatina", "Gelatina", 300]].map(([k, nome, preco]) => ({ id: "anim:" + k, cat: "anim", nome, preco, novo: 1 })),
  { id: "conf:padrao", cat: "conf", nome: "Confete", preco: 0 },
  { id: "conf:estrelas", cat: "conf", nome: "Estrelas", preco: 150 },
  { id: "conf:coracoes", cat: "conf", nome: "Corações", preco: 150 },
  { id: "conf:letras", cat: "conf", nome: "Chuva de letras", preco: 200 },
  { id: "conf:festa", cat: "conf", nome: "Festa", preco: 300 },
  { id: "conf:neve", cat: "conf", nome: "Neve", preco: 200 },
  { id: "conf:dinheiro", cat: "conf", nome: "Chuva de moedas", preco: 350 },
  ...[["fogos", "Fogos de Ano Novo", 300], ["flores", "Flores", 200], ["frutas", "Salada de frutas", 200], ["bichos", "Bichinhos", 250], ["baloes", "Balões", 150], ["bola", "Gol!", 250], ["doces", "Doces", 200]].map(([k, nome, preco]) => ({ id: "conf:" + k, cat: "conf", nome, preco, novo: 1 })),
  { id: "av:nenhum", cat: "av", nome: "Sem avatar", preco: 0, e: "" },
  ...["🙂", "😎"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 0, e })),
  ...["🐱", "🐶", "🦊", "🐸", "🐼", "🦁", "🐙", "🐧", "⚽", "🎮", "🌵", "🍕"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 60, e })),
  ...["🦄", "🐉", "👽", "🤖", "👻", "🦖"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 120, e })),
  ...["🐵", "🐯", "🐢", "🦉", "🍩", "🌈", "🚀", "🎸"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 80, e })),
  ...["🎅", "🧙", "🦸", "🦈", "🐲", "💎"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 150, e })),
  ...["🐰", "🐨", "🐮", "🐷", "🐔", "🦆", "🐝", "🦋", "🌻", "🍔", "🍉", "🍫"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 80, e, novo: 1 })),
  ...["🦜", "🐊", "🦩", "🐬", "🦅", "🐺", "🏀", "🎧", "🎯", "🧩"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 120, e, novo: 1 })),
  ...["🥷", "🧛", "🧜", "🤠", "🎃", "🔥", "👑", "🛸"].map(e => ({ id: "av:" + e, cat: "av", nome: e, preco: 200, e, novo: 1 })),
  { id: "fundo:padrao", cat: "fundo", nome: "Liso", preco: 0 },
  { id: "fundo:quadriculado", cat: "fundo", nome: "Caderno", preco: 120 },
  { id: "fundo:bolinhas", cat: "fundo", nome: "Bolinhas", preco: 120 },
  { id: "fundo:estrelas", cat: "fundo", nome: "Estrelado", preco: 200 },
  { id: "fundo:por", cat: "fundo", nome: "Entardecer", preco: 200 },
  { id: "fundo:mar", cat: "fundo", nome: "Mar", preco: 200 },
  { id: "fundo:mata", cat: "fundo", nome: "Mata", preco: 200 },
  { id: "fundo:neve", cat: "fundo", nome: "Neve de Natal", preco: 250 },
  ...[["listras", "Listras", 120], ["xadrez", "Xadrez", 120], ["coracoes", "Corações", 200], ["letras", "Letrinhas", 200], ["festa", "Festa", 250], ["galaxia", "Galáxia", 300]].map(([k, nome, preco]) => ({ id: "fundo:" + k, cat: "fundo", nome, preco, novo: 1 })),
  { id: "tec:padrao", cat: "tec", nome: "Clássico", preco: 0 },
  { id: "tec:escuro", cat: "tec", nome: "Escuro", preco: 120 },
  { id: "tec:madeira", cat: "tec", nome: "Madeira", preco: 150 },
  { id: "tec:arco", cat: "tec", nome: "Arco-íris", preco: 250 },
  { id: "tec:neon", cat: "tec", nome: "Neon", preco: 250 },
  ...[["oceano", "Oceano", 150], ["chiclete", "Chiclete", 150], ["maquina", "Máquina de escrever", 200], ["gelo", "Gelo", 200], ["ouro", "Ouro", 500], ["galaxia", "Galáxia", 300]].map(([k, nome, preco]) => ({ id: "tec:" + k, cat: "tec", nome, preco, novo: 1 })),
  { id: "som:padrao", cat: "som", nome: "Clássico", preco: 0, e: "🔉" },
  ...[["maquina", "Máquina de escrever", 150, "⌨️"], ["bolha", "Bolhas", 150, "🫧"], ["madeira", "Madeira", 120, "🪵"], ["retro", "Videogame antigo", 200, "👾"], ["piano", "Piano", 300, "🎹"], ["laser", "Laser", 250, "⚡"]].map(([k, nome, preco, e]) => ({ id: "som:" + k, cat: "som", nome, preco, e, novo: 1 })),
  ...[["zoeira", "Zoeira", 150, "🤣 😜 🤡 🙄"], ["amor", "Carinho", 120, "❤️ 😍 🥰 🤝"], ["drama", "Drama", 150, "😤 😡 🥶 💀"], ["festa", "Festa", 200, "🎉 🥳 🕺 🏆"], ["bichos", "Bichos", 200, "🐢 🐔 🦁 🐍"], ["comida", "Lanche", 120, "🍿 🍕 ☕ 🍫"]].map(([k, nome, preco, e]) => ({ id: "reac:" + k, cat: "reac", nome, preco, r: e.split(" "), novo: 1 })),
  { id: "tit:nenhum", cat: "tit", nome: "Sem título", preco: 0, t: "" },
  ...[["Novato", 50], ["Curioso", 100], ["Caçador de letras", 200], ["Rei do Dueto", 250], ["Mestre do Quarteto", 300], ["Relâmpago ⚡", 300], ["Viciado em palavras", 350], ["Mestre das Palavras", 500], ["Lenda", 1000]]
    .map(([t, preco]) => ({ id: "tit:" + t, cat: "tit", nome: t, preco, t })),
  ...[["Sortudo 🍀", 100], ["Dorminhoco 😴", 100], ["Pé quente 🔥", 200], ["Rei da revanche", 250], ["Coruja 🦉", 200], ["Dicionário vivo", 400], ["Cabeça de gênio", 400], ["Imbatível", 700]]
    .map(([t, preco]) => ({ id: "tit:" + t, cat: "tit", nome: t, preco, t, novo: 1 })),
  { id: "prot", cat: "esp", nome: "Protetor de sequência", desc: "Segura sua sequência 🔥 da palavra do dia se você esquecer um dia. Usa sozinho. Dá para guardar até 2.", preco: 120 }
];
// Cores do app: a partir de uma cor (tom e força) monta a paleta inteira, clara e escura, sempre legível
const Paleta = (() => {
  const VARS = ["bg", "bar", "tile", "line", "ink", "muted", "key", "keyink", "brown", "errada", "card"];
  function rgb(h, s, l) { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }
  const hex = c => "#" + c.map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
  const luz = c => { const [r, g, b] = c.map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contraste = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // começa na claridade pedida e vai escurecendo (ou clareando) até dar para ler sobre o fundo
  function texto(h, s, l, fundo, min, passo) { let c = rgb(h, s, l); while (contraste(c, fundo) < min && l > .02 && l < .98) { l += passo; c = rgb(h, s, l); } return c; }
  function deHex(x) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2;
    const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, d ? d / (1 - Math.abs(2 * l - 1)) : 0];
  }
  function montar(cor) {
    const [h, s] = deHex(cor), c = {}, e = {};
    c.bg = rgb(h, s * .55, .87); c.bar = rgb(h, s * .5, .8); c.tile = rgb(h, s * .8, .985); c.card = rgb(h, s * .65, .94);
    c.line = rgb(h, s * .38, .66); c.key = rgb(h, s * .42, .77); c.ink = rgb(h, s * .35, .18); c.keyink = c.ink;
    c.muted = texto(h, s * .25, .44, c.bg, 4.5, -.02); c.brown = texto(h, s * .75, .38, c.bg, 5, -.02); c.errada = texto(h, s * .14, .52, [1, 1, 1], 3.6, -.02);
    e.bg = rgb(h, s * .35, .09); e.bar = rgb(h, s * .35, .13); e.card = e.bar; e.tile = rgb(h, s * .32, .15);
    e.line = rgb(h, s * .3, .28); e.key = rgb(h, s * .3, .22); e.ink = rgb(h, s * .4, .92); e.keyink = e.ink;
    e.muted = texto(h, s * .25, .6, e.card, 5, .02); e.brown = texto(h, s * .7, .7, e.card, 6, .02); e.errada = rgb(h, s * .16, .3);
    return VARS.map(k => ["--" + k, `light-dark(${hex(c[k])},${hex(e[k])})`]);
  }
  return { VARS, montar, css: cor => montar(cor).map(([k, v]) => k + ":" + v).join(";") };
})();
const Visual = (() => {
  // categoria do item -> campo salvo
  const campo = cat => ({ cores: "cor", estilo: "est" })[cat] || cat;
  const atual = () => Object.assign({ cor: "cor:padrao", est: "est:padrao", anim: "anim:padrao", conf: "conf:padrao", av: "av:nenhum", fundo: "fundo:padrao", tec: "tec:padrao", tit: "tit:nenhum", som: "som:padrao", app: "app:padrao", appCor: "#5b7fd6" }, guardar.ler("visual", {}));
  function aplicar() {
    const v = atual(), cor = ITENS.find(i => i.id === v.cor), raiz = document.documentElement;
    if (cor && cor.v[0]) { raiz.style.setProperty("--certa", cor.v[0]); raiz.style.setProperty("--quase", cor.v[1]); }
    else { raiz.style.removeProperty("--certa"); raiz.style.removeProperty("--quase"); }
    const app = ITENS.find(i => i.id === v.app), tom = app && (app.id === "app:meu" ? v.appCor : app.tom);
    if (tom && /^#[0-9a-f]{6}$/i.test(tom)) Paleta.montar(tom).forEach(([k, x]) => raiz.style.setProperty(k, x));
    else Paleta.VARS.forEach(k => raiz.style.removeProperty("--" + k));
    // a barra do navegador e do celular acompanha a cor do topo
    const topo = document.querySelector("header"), meta = document.querySelector('meta[name="theme-color"]');
    if (topo && meta) meta.content = tom ? getComputedStyle(topo).backgroundColor : "#dfd1b8";
    raiz.dataset.fundo = v.fundo.split(":")[1];
    // só nas telas do jogo e do menu, para as prévias da loja não se misturarem com o que está em uso
    ["jogo", "menu"].forEach(t => { const e = $(t); if (e) { e.dataset.estilo = v.est.split(":")[1]; e.dataset.teclado = v.tec.split(":")[1]; } });
  }
  function usar(id) {
    const it = ITENS.find(i => i.id === id); if (!it) return;
    const v = atual(); v[campo(it.cat)] = id; guardar.salvar("visual", v); aplicar();
    if (typeof Sync !== "undefined") Sync.agendar();
  }
  // cor escolhida pela pessoa no "Do seu jeito"
  function corApp(x) {
    const v = atual(); v.appCor = x; guardar.salvar("visual", v); aplicar();
    if (typeof Sync !== "undefined") Sync.agendar();
  }
  const avatar = () => { const it = ITENS.find(i => i.id === atual().av); return it && it.e || ""; };
  const titulo = () => { const it = ITENS.find(i => i.id === atual().tit); return it && it.t || ""; };
  const anim = () => atual().anim.split(":")[1];
  const conf = () => atual().conf.split(":")[1];
  // quadros da virada de cada letra: ida (até o meio, onde a cor troca) e volta
  function virada() {
    const P = "perspective(400px) ";
    switch (anim()) {
      case "giro": return [[{ transform: P + "rotateY(0deg)" }, { transform: P + "rotateY(90deg)" }], [{ transform: P + "rotateY(-90deg)" }, { transform: P + "rotateY(0deg)" }]];
      case "pulo": return [[{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-38%) scale(1.12)" }], [{ transform: "translateY(-38%) scale(1.12)" }, { transform: "translateY(6%) scale(.96)", offset: .7 }, { transform: "translateY(0) scale(1)" }]];
      case "estouro": return [[{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.15)", opacity: .2 }], [{ transform: "scale(.15)", opacity: .2 }, { transform: "scale(1.22)", opacity: 1, offset: .65 }, { transform: "scale(1)", opacity: 1 }]];
      case "treme": return [[{ transform: "rotate(0) scale(1)" }, { transform: "rotate(-14deg) scale(.88)", offset: .5 }, { transform: "rotate(10deg) scale(.85)" }], [{ transform: "rotate(10deg) scale(.85)" }, { transform: "rotate(-6deg) scale(1.08)", offset: .5 }, { transform: "rotate(0) scale(1)" }]];
      case "mola": return [[{ transform: "scaleY(1)" }, { transform: "scaleY(.08) scaleX(1.15)" }], [{ transform: "scaleY(.08) scaleX(1.15)" }, { transform: "scaleY(1.3) scaleX(.9)", offset: .55 }, { transform: "scaleY(.92)", offset: .8 }, { transform: "scaleY(1)" }]];
      case "queda": return [[{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(70%)", opacity: 0 }], [{ transform: "translateY(-90%)", opacity: 0 }, { transform: "translateY(8%)", opacity: 1, offset: .7 }, { transform: "translateY(0)", opacity: 1 }]];
      case "rodopio": return [[{ transform: "rotate(0) scale(1)" }, { transform: "rotate(180deg) scale(.2)" }], [{ transform: "rotate(180deg) scale(.2)" }, { transform: "rotate(360deg) scale(1)" }]];
      case "zoom": return [[{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.5)", opacity: 0 }], [{ transform: "scale(.5)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }]];
      case "gelatina": return [[{ transform: "scale(1)" }, { transform: "scale(1.2,.7)" }], [{ transform: "scale(1.2,.7)" }, { transform: "scale(.82,1.18)", offset: .35 }, { transform: "scale(1.1,.92)", offset: .65 }, { transform: "scale(1)" }]];
      default: return [[{ transform: P + "rotateX(0deg)" }, { transform: P + "rotateX(-90deg)" }], [{ transform: P + "rotateX(-90deg)" }, { transform: P + "rotateX(0deg)" }]];
    }
  }
  return { atual, aplicar, usar, corApp, avatar, titulo, anim, conf, virada, campo };
})();

// ================== Conquistas ==================
const CONQUISTAS = [
  ["primeira", "Primeira vitória", "Acerte uma palavra", "🌱"],
  ["deprimeira", "De primeira!", "Acerte o Solo no primeiro palpite", "🎯"],
  ["duas", "Rapidinho", "Acerte o Solo em até 2 palpites", "⚡"],
  ["limite", "No limite", "Acerte na última tentativa", "😅"],
  ["seq5", "Embalado", "5 vitórias seguidas num modo", "🔥"],
  ["seq10", "Imparável", "10 vitórias seguidas num modo", "🚀"],
  ["seq25", "Lenda", "25 vitórias seguidas num modo", "👑"],
  ["dueto", "Dupla dinâmica", "Vença um Dueto", "👯"],
  ["quarteto", "Quarteto fantástico", "Vença um Quarteto", "🧠"],
  ["dificil", "Sem moleza", "Vença no modo difícil", "💪"],
  ["diario", "Pontual", "Termine as 3 palavras do dia no mesmo dia", "📅"],
  ["p50", "Viciado", "Jogue 50 partidas", "🕹️"],
  ["p100", "Centenário", "Jogue 100 partidas", "💯"],
  ["duelo", "Duelista", "Vença uma partida online (quem fizer 3 pontos)", "⚔️"],
  ["relogio5", "Relâmpago", "Acerte 5 palavras no Contra o relógio", "⏱️"],
  ["relogio10", "Supersônico", "Acerte 10 palavras no Contra o relógio", "🚀"],
  ["sobrev10", "Sobrevivente", "Acerte 10 palavras numa Sobrevivência", "❤️"],
  ["sobrev25", "Imortal", "Acerte 25 palavras numa Sobrevivência", "🛡️"],
  ["emb10", "Mestre das letras", "Monte 10 palavras na Embaralhada", "🔀"],
  ["tema1", "Especialista", "Descubra todas as palavras de um tema", "🎓"],
  ["seis1", "Mais uma letra", "Acerte uma palavra de 6 letras", "6️⃣"],
  ["podio", "No pódio", "Fique entre os 3 primeiros do ranking do dia", "🥇"],
  ["ouro", "Campeão do dia", "Termine em 1º lugar no ranking do dia", "🏅"],
  ["med10", "Colecionador", "Ganhe 10 medalhas no ranking do dia", "🎖️"],
  ["fogo7", "Uma semana", "Jogue a palavra do dia 7 dias seguidos", "📆"],
  ["fogo30", "Fiel", "Jogue a palavra do dia 30 dias seguidos", "🗓️"]
];
function desbloquear(id) {
  const c = guardar.ler("conquistas", {});
  if (c[id]) return;
  c[id] = Date.now(); guardar.salvar("conquistas", c);
  if (typeof Sync !== "undefined") Sync.agendar();
  const q = CONQUISTAS.find(x => x[0] === id); if (!q) return;
  const ganhou = Moedas.ganhar("conq|" + id, 25, "Conquista: " + q[1], true);
  const fila = (desbloquear.fila = (desbloquear.fila || 0) + 1);
  setTimeout(() => { Som.tocar("conquista"); aviso(q[3] + "  Conquista: " + q[1] + (ganhou ? `  · 🪙 +${ganhou}` : ""), 3200, "conq"); }, 900 + (fila - 1) * 1300);
  setTimeout(() => { desbloquear.fila--; }, 900 + fila * 1300);
}
function verificarConquistas() {
  const s = statsDe(G.modo);
  if (G.venceu) {
    desbloquear("primeira");
    if (G.modo === "solo" && G.chutes.length === 1) desbloquear("deprimeira");
    if (G.modo === "solo" && G.chutes.length <= 2) desbloquear("duas");
    if (G.chutes.length === G.linhas) desbloquear("limite");
    if (G.modo === "dueto") desbloquear("dueto");
    if (G.modo === "quarteto") desbloquear("quarteto");
    if (G.dificil) desbloquear("dificil");
    if (G.modo === "seis") desbloquear("seis1");
  }
  if (s.seq >= 5) desbloquear("seq5");
  if (s.seq >= 10) desbloquear("seq10");
  if (s.seq >= 25) desbloquear("seq25");
  const total = ["solo", "dueto", "quarteto", "seis"].reduce((t, m) => t + (statsDe(m).jogos || 0), 0);
  if (total >= 50) desbloquear("p50");
  if (total >= 100) desbloquear("p100");
  if (["solo", "dueto", "quarteto"].every(m => { const d = guardar.ler("dia:" + m, null); return d && d.dia === hojeStr() && d.fim; })) desbloquear("diario");
}

// ================== Telas ==================
function tela(nome) {
  $("menu").hidden = nome !== "menu";
  $("lobby").hidden = nome !== "lobby";
  $("jogo").hidden = nome !== "jogo";
  $("teclado").hidden = nome !== "jogo";
  $("bVoltar").hidden = nome === "menu";
  $("bAjuda").hidden = nome !== "menu" && nome !== "jogo";
  if (nome === "menu") { $("sub").textContent = "criado por Leonardo Borges"; atualizarMenu(); }
  if (typeof atualizarFimBar === "function" && $("fimBar")) atualizarFimBar();
}

function atualizarMenu() {
  if ($("lojaNovo")) $("lojaNovo").hidden = guardar.ler("lojaVista", 0) >= ITENS.length; // some depois que a pessoa abre a loja
  const hoje = hojeStr();
  if (typeof Recado !== "undefined") Recado.mostrar();
  // recordes nos cards
  for (const [m, id] of [["solo", "rSolo"], ["dueto", "rDueto"], ["quarteto", "rQuarteto"], ["seis", "rSeis"]]) {
    const b = statsDe(m).melhor || 0;
    if ($(id)) $(id).textContent = b ? `🏆 Recorde: ${b} seguida${b === 1 ? "" : "s"}` : "";
  }
  const rr = guardar.ler("recorde:rel10s", 0);
  if ($("rRelogio")) $("rRelogio").textContent = rr ? `🏆 Recorde: ${rr} palavra${rr === 1 ? "" : "s"}` : "";
  // sequência do dia, medalhas e bolinha nos "Do dia" que faltam
  for (const [m, id] of [["sobrev", "rSobrev"], ["emb", "rEmb"]]) { const r = Pts.ler(m).recorde; $(id).textContent = r ? `🏆 Recorde: ${r} palavra${r === 1 ? "" : "s"}` : ""; }
  Temas.desenharMenu(); Abas.desenhar(); Desafio.desenharCartao();
  const falta = MODOS_DIA.filter(m => { const d = guardar.ler("dia:" + m, null); return !(d && d.dia === hoje && d.fim); });
  document.querySelectorAll('.bt[data-tipo="dia"]').forEach(b => { b.classList.toggle("pend", falta.includes(b.dataset.jogar)); b.title = falta.includes(b.dataset.jogar) ? "Você ainda não jogou esta palavra do dia" : ""; });
  if ($("saldo")) $("saldo").textContent = Moedas.saldo();
  Camp.desenharMenu();
  const f = $("faixaDia");
  if (f) {
    const sd = seqDia(), med = textoMedalhas(contarMedalhas());
    const seq = sd.atual
      ? `🔥 <b>${sd.atual} dia${sd.atual === 1 ? "" : "s"} seguido${sd.atual === 1 ? "" : "s"}</b> na palavra do dia${sd.hoje ? " · hoje já valeu ✓" : " · jogue hoje para não perder!"}`
      : `🔥 Jogue uma palavra do dia por dia e faça sua sequência`;
    f.innerHTML = `<span>${seq}</span>` + (med ? `<span class="meds">${med}</span>` : "");
    f.classList.toggle("alerta", !!sd.atual && !sd.hoje);
    f.hidden = false;
  }
  for (const [m, id] of [["solo", "fSolo"], ["dueto", "fDueto"], ["quarteto", "fQuarteto"], ["tema", "fTema"]]) {
    const s = guardar.ler("dia:" + m, null);
    $(id).textContent = s && s.dia === hoje && s.fim ? (s.venceu ? "✓ feito" : "✓ tentado") : m === "tema" ? Temas.doDia().e + " " + Temas.doDia().nome : m === "solo" ? "1 palavra" : m === "dueto" ? "2 palavras" : "4 palavras";
  }
}

// ================== Abas do menu ==================
const Abas = (() => {
  const TODAS = ["classico", "desafio", "temas", "online"];
  let aberta = null;
  function abrir(a, pelaPessoa) {
    aberta = TODAS.includes(a) ? a : "classico";
    for (const x of TODAS) {
      const b = $("aba-" + x), on = x === aberta;
      b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; $("pnl-" + x).hidden = !on;
    }
    if (pelaPessoa) {
      guardar.salvar("aba", aberta);
      const v = guardar.ler("abasVistas", {}); v[aberta] = 3; guardar.salvar("abasVistas", v);
      if (animOn()) $("pnl-" + aberta).querySelectorAll(".modo").forEach((m, i) => m.animate && m.animate([{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: i * 45, easing: "ease-out", fill: "backwards" }));
    }
    const v = guardar.ler("abasVistas", {});
    for (const x of TODAS) $("aba-" + x).classList.toggle("nova", x !== aberta && (v[x] || 0) < 3); // bolinha enquanto a pessoa não abriu a aba
    if (aberta === "online") Rapida.contar();
  }
  for (const x of TODAS) {
    $("aba-" + x).addEventListener("click", () => abrir(x, true));
    $("aba-" + x).addEventListener("keydown", e => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { const n = TODAS[(TODAS.indexOf(x) + d + 4) % 4]; abrir(n, true); $("aba-" + n).focus(); } });
  }
  return { abrir, desenhar: () => abrir(aberta || guardar.ler("aba", "classico")) };
})();

// ================== Estado do jogo ==================
let G = null;       // jogo atual
let animando = false;

function novoJogo(modo, tipo, alvos, salvo, op = {}) {
  if (["relogio", "emb", "camp"].includes(tipo)) Rapida.parar("Parei de procurar adversário"); // não dá para ser chamado no meio de um modo com tempo
  const cfg = MODOS[modo];
  G = {
    modo, tipo, alvos, n: cfg.n, linhas: op.linhas || cfg.linhas,
    chutes: salvo ? salvo.chutes.slice() : [],
    L: alvos[0].length, atual: Array(alvos[0].length).fill(""), cur: 0,
    resolvido: Array(cfg.n).fill(null),
    fim: false, venceu: false, dia: tipo === "dia" ? hojeStr() : null, num: numeroDoDia(),
    dificil: modo === "solo" && guardar.ler("dificil", "off") === "on",
    inicio: salvo && salvo.inicio ? salvo.inicio : null
  };
  // Recalcula o que já foi resolvido (para jogos salvos)
  G.chutes.forEach((c, r) => G.alvos.forEach((a, b) => { if (G.resolvido[b] === null && c === a) G.resolvido[b] = r; }));
  if (salvo && salvo.fim) { G.fim = true; G.venceu = salvo.venceu; }
  const nomes = { dia: "do dia #" + (G.num + 1), livre: "partida " + ((statsDe(modo).jogos || 0) + 1), online: "", relogio: "contra o relógio" };
  $("sub").textContent = op.sub ? op.sub : tipo === "relogio" ? "Contra o relógio" : cfg.nome + (nomes[tipo] ? " · " + nomes[tipo] : "") + (G.dificil ? " · difícil" : "");
  montarTabuleiro();
  montarTeclado();
  tela("jogo");
  atualizarFimBar();
  $("placar").hidden = !(["online", "relogio", "sobrev", "emb", "tema", "desafio"].includes(tipo) || modo === "tema");
  if (tipo === "relogio") Relogio.desenhar();
  else if (tipo === "sobrev") Sobrev.desenhar();
  else if (tipo === "emb") Emb.desenhar();
  else if (modo === "tema") Temas.desenhar();
  else if (tipo === "desafio") Desafio.desenhar();
  for (let r = 0; r < G.chutes.length; r++) pintarLinha(r, false);
  desenharAtual();
  pintarTeclado();
  ajustarTamanho();
  onda(atrasoOnda); atrasoOnda = 0;
  if (G.fim && tipo !== "online") setTimeout(() => fimDeJogo(false), 300 + 900);
}

// Quadrados surgem em onda e o teclado sobe
let atrasoOnda = 0;
function onda(atraso = 0) {
  if (!animOn()) return;
  document.querySelectorAll("#boards .tl").forEach(t => {
    const [b, r, c] = t.id.slice(1).split("-").map(Number);
    t.animate([{ opacity: 0, transform: "scale(.3) translateY(14px)" }, { opacity: 1, transform: "none" }],
      { duration: 340, delay: atraso + (r + c) * 32 + b * 70, easing: "cubic-bezier(.3,1.5,.6,1)", fill: "backwards" });
  });
  document.querySelectorAll("#teclado .kr").forEach((kr, i) => kr.animate([{ opacity: 0, transform: "translateY(40px)" }, { opacity: 1, transform: "none" }],
    { duration: 380, delay: atraso + 150 + i * 70, easing: "cubic-bezier(.3,1.3,.6,1)", fill: "backwards" }));
}
// Quadrados velhos somem antes da próxima palavra
function sumirTabuleiro() {
  return new Promise(ok => {
    const tls = [...document.querySelectorAll("#boards .tl")];
    if (!animOn() || !tls.length || !tls[0].animate) return ok();
    tls.forEach(t => {
      const [b, r, c] = t.id.slice(1).split("-").map(Number);
      t.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.2) rotate(12deg)" }],
        { duration: 220, delay: (4 - c) * 25 + r * 18 + b * 30, easing: "ease-in", fill: "forwards" });
    });
    setTimeout(ok, 420);
  });
}

// Entrada de cada modo: a cor do modo se espalha a partir do clique
const CORES_MODO = { solo: "#538d4e", dueto: "#b59f3b", quarteto: "#6b5a2e", relogio: "#2f6f8f", seis: "#7a4f9a", tema: "#c2633a", sobrev: "#b23b3b", emb: "#3b6fb2" };
let entrando = false;
async function entrarModo(modo, tipo, ev) {
  const ov = $("entrada");
  if (!animOn() || !ov.animate) return jogar(modo, tipo);
  if (entrando) return; entrando = true;
  try { await animarEntrada(modo, tipo, ev, ov); }
  catch (e) { // se algo der errado na animação, entra direto no jogo
    console.error(e); ov.hidden = true; ov.getAnimations().forEach(a => a.cancel()); entrando = false;
    if (!G || G.modo !== modo) { try { jogar(modo, tipo); } catch (e2) { console.error(e2); aviso("Não deu para abrir o modo. Tente de novo."); } }
  }
}
async function animarEntrada(modo, tipo, ev, ov) {
  const cor = CORES_MODO[modo], cfg = MODOS[modo];
  const x = ev && ev.clientX ? ev.clientX : innerWidth / 2, y = ev && ev.clientY ? ev.clientY : innerHeight / 2;
  const nome = (cfg.curto || cfg.nome).toUpperCase();
  $("etT").innerHTML = nome.split("").map(l => `<div class="eq" style="color:${cor}">${l}</div>`).join("");
  $("etT").style.transform = "";
  const partida = modo === "relogio" ? 0 : (statsDe(modo).jogos || 0) + 1;
  const fixo = { sobrev: `3 vidas · até onde você chega?<small>Seu recorde: ${Pts.ler("sobrev").recorde}</small>`, emb: `3 minutos · monte as palavras<small>Seu recorde: ${Pts.ler("emb").recorde}</small>`,
    tema: tipo === "dia" ? `${Temas.doDia().e} ${Temas.doDia().nome}<small>Tema do dia</small>` : TEMAS[tipo] ? `${TEMAS[tipo].e} ${TEMAS[tipo].nome}<small>6 tentativas</small>` : "🎲 Surpresa<small>O tema muda a cada palavra</small>",
    seis: `1 palavra de 6 letras · 6 tentativas<small>Partida ${partida}</small>` }[modo];
  $("etS").innerHTML = fixo ? fixo : modo === "relogio"
    ? `${REL_MIN} minutos · quantas palavras você acerta?<small>Seu recorde: ${guardar.ler("recorde:rel10s", 0)}</small>`
    : `${cfg.n} palavra${cfg.n > 1 ? "s" : ""} · ${cfg.linhas} tentativas<small>${tipo === "dia" ? "Palavra do dia #" + (numeroDoDia() + 1) : "Partida " + partida}</small>`;
  ov.style.background = cor; ov.hidden = false;
  Som.tocar("abrir");
  let feito = false, fim;
  const pronto = new Promise(r => fim = r);
  const pular = () => fim();
  ov.onclick = pular;
  const tecla = e => { if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); pular(); }; // a tecla só pula, não digita
  document.addEventListener("keydown", tecla, true);
  // inclina os quadrados na direção do mouse
  ov.onpointermove = e => {
    const dx = (e.clientX / innerWidth - .5) * 2, dy = (e.clientY / innerHeight - .5) * 2;
    $("etT").style.transform = `perspective(700px) rotateY(${dx * 22}deg) rotateX(${-dy * 18}deg)`;
  };
  const eqs = [...$("etT").children];
  eqs.forEach(q => q.addEventListener("pointerenter", () => q.animate([{ transform: "translateY(0)" }, { transform: "translateY(-22%) scale(1.08)" }, { transform: "translateY(0)" }], { duration: 320, easing: "ease-out" })));
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  ov.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 420, easing: "cubic-bezier(.6,0,.3,1)", fill: "both" });
  eqs.forEach((q, i) => q.animate([{ opacity: 0, transform: "translateY(-60px) rotate(-12deg)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 260 + i * 70, easing: "cubic-bezier(.3,1.6,.6,1)", fill: "forwards" }));
  $("etS").animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 350, delay: 360 + eqs.length * 70, fill: "forwards" });
  const auto = setTimeout(fim, 360 + eqs.length * 70 + 1300);
  await pronto;
  clearTimeout(auto); document.removeEventListener("keydown", tecla, true);
  ov.onclick = null; ov.onpointermove = null;
  // monta o jogo por trás e abre a cortina
  atrasoOnda = 180;
  jogar(modo, tipo);
  const saida = ov.animate([{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], { duration: 480, easing: "cubic-bezier(.7,0,.3,1)", fill: "forwards" });
  let fechado = false;
  const fechar = () => { if (fechado) return; fechado = true; ov.hidden = true; ov.getAnimations().forEach(a => a.cancel()); eqs.forEach(q => q.getAnimations().forEach(a => a.cancel())); entrando = false; };
  saida.onfinish = fechar;
  setTimeout(fechar, 1500); // garantia: nunca deixa a entrada travada
}

function montarTabuleiro() {
  const box = $("boards"); box.innerHTML = ""; box.style.setProperty("--L", G.L);
  for (let b = 0; b < G.n; b++) {
    const bd = document.createElement("div"); bd.className = "board"; bd.id = "bd" + b;
    for (let r = 0; r < G.linhas; r++) {
      const row = document.createElement("div"); row.className = "row"; row.id = `r${b}-${r}`;
      for (let c = 0; c < G.L; c++) {
        const t = document.createElement("div"); t.className = "tl vazio"; t.id = `t${b}-${r}-${c}`;
        t.addEventListener("click", () => { if (!G.fim && r === G.chutes.length && G.resolvido[b] === null) { G.cur = c; desenharAtual(); } });
        row.appendChild(t);
      }
      bd.appendChild(row);
    }
    box.appendChild(bd);
  }
}

// Tamanho dos quadradinhos para caber na tela
function ajustarTamanho() {
  if (!G) return;
  const area = $("area"), W = area.clientWidth - 20, H = area.clientHeight - 20;
  if (W <= 0 || H <= 0) return;
  let melhor = 0, cols = 1;
  for (const c of [1, 2, 4]) {
    if (c > G.n) continue;
    const linhasBd = Math.ceil(G.n / c);
    // largura: c tabuleiros * (L quadros + L-1 vãos de .09) + (c-1) vãos de .45
    const tw = W / (c * (G.L + (G.L - 1) * 0.09) + (c - 1) * 0.45);
    const th = H / (linhasBd * (G.linhas + (G.linhas - 1) * 0.09) + (linhasBd - 1) * 0.45);
    const t = Math.min(tw, th);
    if (t > melhor) { melhor = t; cols = c; }
  }
  const t = Math.max(18, Math.min(64, Math.floor(melhor)));
  document.documentElement.style.setProperty("--t", t + "px");
  $("boards").style.gridTemplateColumns = `repeat(${cols}, auto)`;
}
const obsArea = new ResizeObserver(() => ajustarTamanho());
obsArea.observe($("area"));

function desenharAtual() {
  if (!G) return;
  const r = G.chutes.length;
  if (r >= G.linhas) return;
  for (let b = 0; b < G.n; b++) {
    for (let c = 0; c < G.L; c++) {
      const t = $(`t${b}-${r}-${c}`);
      if (G.resolvido[b] !== null || G.fim) { t.className = "tl vazio"; t.textContent = ""; continue; }
      t.textContent = G.atual[c];
      t.className = "tl at" + (c === G.cur ? " cur" : "");
    }
  }
  if (G.tipo === "emb") Emb.marcar();
}

function pintarLinha(r, animar) {
  const chute = G.chutes[r], mostrar = comAcento(chute);
  let primeiro = -1; // só um tabuleiro faz som, para não embolar
  for (let b = 0; b < G.n; b++) {
    if (G.resolvido[b] !== null && G.resolvido[b] < r) continue; // já resolvido antes
    if (primeiro < 0) primeiro = b;
    const res = avaliar(chute, G.alvos[b]);
    for (let c = 0; c < G.L; c++) {
      const t = $(`t${b}-${r}-${c}`);
      const aplicar = extra => { t.textContent = mostrar[c]; t.className = "tl " + res[c] + (extra || ""); };
      if (animar && animOn() && t.animate) {
        t.textContent = chute[c]; t.className = "tl at";
        // vira até ficar de lado, troca a cor e termina de virar
        setTimeout(() => {
          if (b === primeiro) setTimeout(() => Som.tocar(res[c]), 240);
          const [qIda, qVolta] = Visual.virada();
          const ida = t.animate(qIda, { duration: 250, easing: "ease-in", fill: "forwards" });
          ida.onfinish = () => {
            aplicar();
            t.animate(qVolta, { duration: 250, easing: "ease-out" });
            ida.cancel();
          };
        }, c * 220);
      } else if (animar) setTimeout(aplicar, c * 60);
      else aplicar();
    }
    if (G.resolvido[b] === r) {
      const pular = () => {
        for (let c = 0; c < G.L; c++) {
          const t = $(`t${b}-${r}-${c}`);
          if (animOn() && t.animate) t.animate([{ transform: "translateY(0)" }, { transform: "translateY(-30%)", offset: .35 }, { transform: "translateY(0)", offset: .55 }, { transform: "translateY(-10%)", offset: .7 }, { transform: "translateY(0)" }], { duration: 550, delay: c * 90, easing: "ease" });
        }
        $("bd" + b).classList.add("ok");
      };
      if (animar) setTimeout(pular, G.L * 220 + 300); else $("bd" + b).classList.add("ok");
    }
  }
}

// ================== Teclado ==================
const LAYOUT = [["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"], ["A", "S", "D", "F", "G", "H", "J", "K", "L", "⌫"], ["Z", "X", "C", "V", "B", "N", "M", "ENTER"]];
function montarTeclado() {
  const kb = $("teclado"); kb.innerHTML = "";
  kb.classList.toggle("embT", !!G && G.tipo === "emb");
  if (G && G.tipo === "emb") return Emb.montarLetras(kb);
  for (const linha of LAYOUT) {
    const d = document.createElement("div"); d.className = "kr";
    for (const k of linha) {
      const bt = document.createElement("button"); bt.className = "k"; bt.dataset.k = k;
      if (k === "⌫") { bt.classList.add("w"); bt.setAttribute("aria-label", "Apagar"); bt.innerHTML = '<svg viewBox="0 0 24 24"><path d="M21 5H9l-6 7 6 7h12z"/><path d="M17 9l-5 6M12 9l5 6"/></svg>'; }
      else if (k === "ENTER") { bt.classList.add("w"); bt.innerHTML = "<span>ENTER</span>"; }
      else bt.innerHTML = `<div class="g"></div><span>${k}</span>`;
      bt.addEventListener("click", e => { tecla(k); e.currentTarget.blur(); });
      d.appendChild(bt);
    }
    kb.appendChild(d);
  }
  if (G) {
    const g = G.n === 4 ? "grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr" : G.n === 2 ? "grid-template-columns:1fr 1fr" : "";
    kb.querySelectorAll(".g").forEach(el => { el.style.cssText = g; el.innerHTML = "<i></i>".repeat(G.n); });
  }
}

const NIVEL = { a: 1, p: 2, c: 3 };
function pintarTeclado() {
  if (!G) return;
  const est = []; // est[b][letra] = "a" | "p" | "c"
  for (let b = 0; b < G.n; b++) {
    est[b] = {};
    const ate = G.resolvido[b] !== null ? G.resolvido[b] : G.chutes.length - 1;
    for (let r = 0; r <= ate && r < G.chutes.length; r++) {
      const res = avaliar(G.chutes[r], G.alvos[b]);
      for (let c = 0; c < 5; c++) {
        const l = G.chutes[r][c];
        if (!est[b][l] || NIVEL[res[c]] > NIVEL[est[b][l]]) est[b][l] = res[c];
      }
    }
  }
  if (G.dica) for (const l of G.dica) if (!est[0][l]) est[0][l] = "p";
  document.querySelectorAll("#teclado .k[data-k]").forEach(bt => {
    const l = bt.dataset.k; if (!/^[A-Z]$/.test(l)) return;
    const cel = bt.querySelectorAll(".g i"); let algum = false, todasA = true;
    for (let b = 0; b < G.n; b++) {
      const s = G.resolvido[b] !== null && !est[b][l] ? "" : (est[b][l] || "");
      cel[b].className = s;
      if (s) algum = true;
      if (s !== "a" && G.resolvido[b] === null) todasA = false;
    }
    bt.classList.toggle("pint", algum);
    bt.classList.toggle("morta", algum && todasA);
  });
}

function tecla(k) {
  if (!G || G.fim || animando || (G.tipo === "emb" && Emb.preso())) return;
  if (k === "ENTER") return enviar();
  if (k === "⌫") {
    Som.tocar("apagar");
    if (G.atual[G.cur]) G.atual[G.cur] = "";
    else if (G.cur > 0) { G.cur--; G.atual[G.cur] = ""; }
    return desenharAtual();
  }
  if (k === "←") { if (G.cur > 0) G.cur--; return desenharAtual(); }
  if (k === "→") { if (G.cur < G.L - 1) G.cur++; return desenharAtual(); }
  if (/^[A-Z]$/.test(k)) {
    if (G.tipo === "emb" && !Emb.pode(k)) return Som.tocar("erro");
    Som.tocar("tecla");
    if (!G.inicio) G.inicio = Date.now(); // o tempo do ranking conta da primeira letra
    G.atual[G.cur] = k;
    const r = G.chutes.length;
    for (let b = 0; b < G.n; b++) { if (G.resolvido[b] === null) { const t = $(`t${b}-${r}-${G.cur}`); if (animOn() && t.animate) t.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: 120 }); } }
    // vai para o próximo espaço vazio à direita
    let prox = G.cur; for (let i = G.cur + 1; i < G.L; i++) if (!G.atual[i]) { prox = i; break; }
    if (prox === G.cur && G.cur < G.L - 1) prox = G.cur + 1;
    G.cur = prox;
    desenharAtual();
    if (G.tipo === "emb" && G.atual.every(Boolean)) Emb.conferir();
  }
}

document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$("ov").hidden) {
    if (e.key === "Escape") fecharDlg();
    else if (e.key === "Enter" && $("bDeNovo") && !(document.activeElement && document.activeElement.tagName === "INPUT")) { e.preventDefault(); $("bDeNovo").click(); }
    return;
  }
  if ($("jogo").hidden || document.activeElement && document.activeElement.tagName === "INPUT") return;
  if (e.key === "Enter" && !$("fimBar").hidden && !$("fbProx").hidden) { e.preventDefault(); $("fbProx").click(); return; }
  if (e.key === "Enter") { e.preventDefault(); tecla("ENTER"); }
  else if (e.key === "Backspace") { e.preventDefault(); tecla("⌫"); }
  else if (e.key === "ArrowLeft") tecla("←");
  else if (e.key === "ArrowRight") tecla("→");
  else if (e.key.length === 1) { const l = tirarAcento(e.key); if (/^[A-Z]$/.test(l)) tecla(l); }
});

function tremer() {
  Som.tocar("erro");
  const r = G.chutes.length;
  for (let b = 0; b < G.n; b++) { const row = $(`r${b}-${r}`); if (row && animOn() && row.animate) row.animate([{ transform: "translateX(0)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "translateX(0)" }], { duration: 400 }); }
}

// ================== Enviar palpite ==================
function enviar() {
  if (G.tipo === "emb") return G.atual.every(Boolean) ? Emb.conferir() : undefined;
  if (G.atual.some(l => !l)) { tremer(); return aviso("Faltam letras"); }
  const chute = G.atual.join("");
  if (!VALIDA.has(chute)) { tremer(); return aviso("Essa palavra não está na lista"); }
  if (G.dificil) { const v = violacao(chute); if (v) { tremer(); return aviso(v, 2400); } }
  const r = G.chutes.length;
  if (!G.inicio) G.inicio = Date.now();
  G.chutes.push(chute);
  G.alvos.forEach((a, b) => { if (G.resolvido[b] === null && chute === a) G.resolvido[b] = r; });
  G.atual = Array(G.L).fill(""); G.cur = 0;
  animando = true;
  pintarLinha(r, true);
  const ganhou = G.resolvido.every(x => x !== null);
  const acabou = ganhou || G.chutes.length >= G.linhas;
  if (acabou) { G.fim = true; G.venceu = ganhou; }
  salvarJogo();
  if (G.tipo === "online") Duelo.aoChutar(chute, r, ganhou, acabou);
  setTimeout(() => {
    animando = false;
    pintarTeclado();
    if (!acabou) desenharAtual();
    else if (G.tipo === "relogio") Relogio.aoTerminarPalavra(ganhou);
    else if (G.tipo === "sobrev") Sobrev.aoTerminarPalavra(ganhou);
    else if (G.tipo !== "online") {
      if (ganhou) {
        aviso(["Genial!", "Incrível!", "Muito bem!", "Boa!", "Ufa!", "Na trave!", "Por pouco!", "Na raça!", "No limite!"][Math.min(r, 8)]);
        setTimeout(() => { Som.tocar("vitoria"); confete(r <= 1 || G.modo === "quarteto" ? 240 : 130); }, 350);
      } else setTimeout(() => Som.tocar("derrota"), 200);
      registrarFim();
      if (G.tipo === "dia" || G.tipo === "livre") verificarConquistas();
      setTimeout(() => fimDeJogo(true), ganhou ? 1400 : 600);
    }
  }, animOn() ? G.L * 220 + 320 : 360);
}

// Modo difícil: as letras já descobertas têm que ser usadas
function violacao(chute) {
  for (let b = 0; b < G.n; b++) {
    if (G.resolvido[b] !== null) continue;
    for (const ant of G.chutes) {
      const res = avaliar(ant, G.alvos[b]);
      for (let i = 0; i < G.L; i++) if (res[i] === "c" && chute[i] !== ant[i]) return `A ${i + 1}ª letra tem que ser ${ant[i]}`;
      const precisa = {};
      for (let i = 0; i < G.L; i++) if (res[i] !== "a") precisa[ant[i]] = (precisa[ant[i]] || 0) + 1;
      for (const l in precisa) if (chute.split("").filter(x => x === l).length < precisa[l]) return `O palpite precisa ter a letra ${l}`;
    }
  }
  return null;
}

function salvarJogo() {
  if (G.tipo === "dia") guardar.salvar("dia:" + G.modo, { dia: G.dia, chutes: G.chutes, fim: G.fim, venceu: G.venceu, inicio: G.inicio }), Sync.agendar();
  if (G.tipo === "livre") guardar.salvar("livre:" + G.modo, { alvos: G.alvos, chutes: G.chutes, fim: G.fim, venceu: G.venceu, inicio: G.inicio });
  if (G.tipo === "sobrev") Sobrev.salvar();
  if (G.tipo === "desafio") Desafio.salvar();
  if (G.tipo === "camp" && G.camp) guardar.salvar("camp:" + G.camp.id, { i: G.camp.i, chutes: G.chutes, fim: G.fim, venceu: G.venceu, inicio: G.inicio });
}

// ================== Sequência do "Do dia" e medalhas ==================
const ontemStr = (d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() - 1); return hojeStr(x); };
// Dias seguidos em que a pessoa terminou pelo menos uma palavra do dia
function seqDia() {
  const s = guardar.ler("diaSeq", { atual: 0, melhor: 0, ultimo: null });
  const vivo = s.ultimo === hojeStr() || s.ultimo === ontemStr();
  return { atual: vivo ? (s.atual || 0) : 0, melhor: s.melhor || 0, hoje: s.ultimo === hojeStr() };
}
// Protetor de sequência: se a pessoa pulou dias e tem protetores, eles seguram a 🔥
function usarProtetores() {
  const s = guardar.ler("diaSeq", null);
  if (!s || !s.ultimo || !s.atual) return;
  if (s.ultimo === hojeStr() || s.ultimo === ontemStr()) return;
  const [y, m, d] = s.ultimo.split("-").map(Number), perdidos = [];
  for (const x = new Date(y, m - 1, d + 1, 12); hojeStr(x) < hojeStr(); x.setDate(x.getDate() + 1)) perdidos.push(hojeStr(x));
  if (!perdidos.length || perdidos.length > Moedas.protetores()) return;
  perdidos.forEach(p => Moedas.usarProtetor(p));
  s.ultimo = ontemStr(); guardar.salvar("diaSeq", s);
  setTimeout(() => aviso(`🧊 ${perdidos.length === 1 ? "Um protetor segurou" : perdidos.length + " protetores seguraram"} sua sequência de ${s.atual} dias!`, 3600, "conq"), 1200);
}
function marcarDia() {
  const s = guardar.ler("diaSeq", { atual: 0, melhor: 0, ultimo: null }), h = hojeStr();
  if (s.ultimo === h) return;
  s.atual = s.ultimo === ontemStr() ? (s.atual || 0) + 1 : 1;
  s.melhor = Math.max(s.melhor || 0, s.atual); s.ultimo = h;
  guardar.salvar("diaSeq", s);
  if (s.atual >= 7) desbloquear("fogo7");
  if (s.atual >= 30) desbloquear("fogo30");
  if (s.atual === 7) Moedas.ganhar("fogo7|" + h, 50, "7 dias seguidos 🔥");
  if (s.atual > 0 && s.atual % 30 === 0) Moedas.ganhar("fogo30|" + h, 300, s.atual + " dias seguidos 🔥");
}
// Medalhas guardadas como { "2026-12-16|solo": 1 } (1 = ouro, 2 = prata, 3 = bronze)
function contarMedalhas() {
  const m = guardar.ler("medalhas", {}), c = [0, 0, 0];
  for (const k in m) if (m[k] >= 1 && m[k] <= 3) c[m[k] - 1]++;
  return c;
}
function textoMedalhas(c) {
  if (!c || typeof c !== "object") return "";
  return ["🥇", "🥈", "🥉"].map((e, i) => c[i] > 0 ? e + c[i] : "").filter(Boolean).join(" ");
}

// ================== Estatísticas ==================
function statsDe(modo) { return guardar.ler("stats:" + modo, { jogos: 0, vitorias: 0, seq: 0, melhor: 0, dist: [], ultimoDia: null }); }
function registrarFim() {
  if (G.tipo === "tema") return Temas.registrar();
  if (G.tipo === "desafio") return Desafio.terminou();
  if (G.tipo !== "dia" && G.tipo !== "livre") return;
  const s = statsDe(G.modo);
  if (G.tipo === "dia") { if (s.ultimoDia === G.dia) return; s.ultimoDia = G.dia; } // a do dia conta uma vez só
  s.jogos++;
  const antes = s.melhor || 0;
  if (G.venceu) {
    s.vitorias++;
    s.seq = (s.seq || 0) + 1;
    if (s.seq === 1) s.base = antes; // recorde que valia quando esta sequência começou
    s.melhor = Math.max(s.melhor || 0, s.seq);
    // comemora com festa só no momento em que passa o recorde antigo
    if (s.melhor > antes && s.melhor >= 2) G.recorde = { valor: s.melhor, festa: s.seq === (s.base || 0) + 1 && (s.base || 0) >= 2 };
    const n = G.chutes.length; s.dist[n - 1] = (s.dist[n - 1] || 0) + 1;
  } else s.seq = 0;
  guardar.salvar("stats:" + G.modo, s);
  const h = guardar.ler("historico", []);
  h.unshift({ t: Date.now(), m: G.modo, tp: G.tipo, p: G.alvos.map(comAcento), ok: G.resolvido.map(x => x !== null), n: G.venceu ? G.chutes.length : 0, L: G.linhas, d: G.dificil ? 1 : 0 });
  guardar.salvar("historico", h.slice(0, 300));
  if (G.tipo === "livre" && G.venceu) Moedas.somarDia("livre|" + hojeStr(), 1, "Acertou no Jogar");
  if (G.tipo === "dia") Moedas.ganhar(`dia|${G.dia}|${G.modo}`, G.venceu ? 10 : 5, "Palavra do dia", true);
  if (G.recorde && G.recorde.festa) Moedas.ganhar(`rec|${G.modo}|${G.recorde.valor}`, 20, "Novo recorde", true);
  if (G.tipo === "dia") { marcarDia(); Ranking.enviar(G.modo, { venceu: G.venceu, tentativas: G.venceu ? G.chutes.length : 0, tempo: G.inicio ? Date.now() - G.inicio : 0 }); }
  Contador.jogo();
  Sync.agendar();
}
function htmlStats(modo, destaque) {
  const s = statsDe(modo), L = MODOS[modo].linhas;
  const seq = s.seq || 0;
  const pct = s.jogos ? Math.round(100 * s.vitorias / s.jogos) : 0;
  const max = Math.max(1, ...Array.from({ length: L }, (_, i) => s.dist[i] || 0));
  let dist = "";
  for (let i = 0; i < L; i++) {
    const v = s.dist[i] || 0;
    dist += `<div class="dl"><span style="width:1.2em">${i + 1}</span><i class="${destaque === i + 1 ? "h" : ""}" style="width:${Math.max(8, 100 * v / max)}%">${v}</i></div>`;
  }
  return `<div class="sg"><div><b>${s.jogos}</b><span>jogos</span></div><div><b>${pct}%</b><span>vitórias</span></div><div><b>${seq}</b><span>sequência</span></div><div><b>${s.melhor}</b><span>melhor sequência</span></div></div>
  <h3>Acertos por tentativa</h3><div class="dist">${dist}</div>`;
}

// ================== Diálogos ==================
let timerCd = null;
// Janelas: o botão "voltar" do celular (e do navegador) fecha a janela aberta em vez de sair do jogo
let dlgHist = false, ignorarPop = 0;
function abrirDlg(html) {
  $("dlgC").innerHTML = html; $("ov").hidden = false; document.documentElement.classList.add("comJanela"); $("dlgC").parentElement.scrollTop = 0;
  const f = $("dlgC").querySelector("input"); if (f) f.focus();
  if (!dlgHist) { try { history.pushState({ pcDlg: 1 }, ""); dlgHist = true; } catch (e) {} }
  atualizarFimBar();
}
function fecharDlg() {
  $("ov").hidden = true; document.documentElement.classList.remove("comJanela"); clearInterval(timerCd);
  // espera um instante: se outra janela abrir logo em seguida, ela aproveita o mesmo passo do histórico
  setTimeout(() => {
    if (!dlgHist || !$("ov").hidden) return;
    dlgHist = false; ignorarPop++; try { history.back(); } catch (e) { ignorarPop--; }
  }, 0);
  atualizarFimBar();
}
window.addEventListener("popstate", () => {
  if (ignorarPop > 0) { ignorarPop--; return; }
  if (dlgHist && !$("ov").hidden && Loja.voltar()) { try { history.pushState({ pcDlg: 1 }, ""); } catch (e) {} return; }
  if (dlgHist) { dlgHist = false; if (!$("ov").hidden) { $("ov").hidden = true; document.documentElement.classList.remove("comJanela"); clearInterval(timerCd); atualizarFimBar(); } }
});
// Barra de fim de partida: se a pessoa fechar a janela do resultado, ainda consegue ir para a próxima
function atualizarFimBar() {
  const b = $("fimBar"); if (!b) return;
  const mostrar = !!(G && G.fim && $("ov").hidden && !$("jogo").hidden && ["livre", "dia", "camp", "tema", "desafio"].includes(G.tipo));
  b.hidden = !mostrar;
  if (mostrar) { $("fbProx").hidden = G.tipo === "camp" || G.tipo === "desafio"; $("fbProx").textContent = G.tipo === "dia" ? "Continuar jogando ▶" : "Próxima palavra ▶"; }
}
$("fbVer").addEventListener("click", () => { if (G && G.fim) fimDeJogo(false); });
$("fbProx").addEventListener("click", async () => {
  if (!G || !G.fim || animando) return;
  const m = G.modo; $("fimBar").hidden = true; animando = true; await sumirTabuleiro(); animando = false; jogar(m, "livre");
});
// celular: com uma janela aberta, o dedo só rola a janela. Fora dela, ou quando ela já chegou no começo ou no fim,
// o arrasto é cancelado (senão, no iPhone, a página de trás "rouba" o dedo e a janela trava)
let toqueY = 0, toqueX = 0;
$("ov").addEventListener("touchstart", e => { toqueY = e.touches[0].clientY; toqueX = e.touches[0].clientX; }, { passive: true });
$("ov").addEventListener("touchmove", e => {
  if (!e.cancelable || e.touches.length !== 1) return;
  const d = $("dlgC").parentElement, dy = e.touches[0].clientY - toqueY, dx = e.touches[0].clientX - toqueX;
  if (!d.contains(e.target)) return e.preventDefault();
  if (e.target.closest("textarea,input,select") || Math.abs(dx) > Math.abs(dy)) return;
  const noComeco = d.scrollTop <= 0, noFim = d.scrollTop + d.clientHeight >= d.scrollHeight - 1;
  if ((noComeco && dy > 0) || (noFim && dy < 0)) e.preventDefault();
}, { passive: false });
$("bFechar").addEventListener("click", fecharDlg);
$("ov").addEventListener("click", e => { if (e.target === $("ov")) fecharDlg(); });

function abrirAjuda() {
  const ex = (pal, i, cls) => `<div class="ex">${pal.split("").map((l, j) => `<div class="tl ${j === i ? cls : ""}" style="--t:40px">${l}</div>`).join("")}</div>`;
  abrirDlg(`<h2 id="dlgT">Como jogar</h2>
  <p>Descubra a palavra certa. Cada palpite precisa ser uma palavra de 5 letras que existe. Depois de cada palpite, as letras mudam de cor:</p>
  ${ex("CARTA", 0, "c")}<p><b>C</b> está na palavra e na posição certa.</p>
  ${ex("NOITE", 2, "p")}<p><b>I</b> está na palavra, mas em outra posição.</p>
  ${ex("MUNDO", 3, "a")}<p><b>D</b> não está na palavra.</p>
  <p>Os acentos são preenchidos sozinhos e não contam nas dicas. Ç vale como C. Você pode clicar num quadrado para escrever nele, ou usar as setas.</p>
  <h3>Modos</h3>
  <p><b>Solo</b>: 6 tentativas. <b>Dueto</b>: 2 palavras, 7 tentativas. <b>Quarteto</b>: 4 palavras, 9 tentativas. <b>6 letras</b>: uma palavra maior, 6 tentativas. No teclado, cada tecla se divide em partes, uma para cada palavra.</p>
  <p><b>Online</b>: todos da sala buscam a mesma palavra. Salas de 2 a 4 pessoas. Quem acertar primeiro ganha o ponto; num duelo de 2, quem gastar as 6 tentativas dá o ponto ao oponente. Com 3 ou 4, se todos errarem, o ponto é de quem chegou mais perto. Quem fizer 3 pontos vence a partida e ganha um 🏆 no placar da sala. Mande reações com os emojis e use o fone 🎧 e o microfone 🎙️ para conversar por voz com a sala. Quem criou a sala (⭐) pode remover jogadores, e o 🚪 sai da sala. Vence quem fizer 3 pontos primeiro, então a partida pode acabar antes da 5ª rodada. No fim dá para pedir revanche. A lupa revela uma letra por rodada.</p>
  <p><b>Contra o relógio</b>: ${REL_MIN} minutos para acertar o máximo de palavras. Acertou ou errou, vem outra na hora.</p>
  <p><b>Sobrevivência</b>: você tem 3 vidas e perde uma a cada palavra que não acertar. Com 5 acertos as tentativas caem para 5, e com 10 caem para 4. Se sair no meio, continua de onde parou.</p>
  <p><b>Embaralhada</b>: monte a palavra com as letras misturadas. São ${EMB_MIN} minutos, e pular custa 5 segundos.</p>
  <p><b>Temas</b>: escolha Animais, Comidas, Lugares ou Futebol, ou deixe no Surpresa. Quem descobre todas as palavras de um tema ganha 100 moedas.</p>
  <p><b>Jogar com qualquer um</b>: o jogo procura outra pessoa que também quer jogar. Com desconhecidos não tem chat de voz, só reações, e dá para denunciar um nome no 🚩.</p>
  <p><b>Desafie um amigo</b>: escolha a palavra e mande o link. Quando a pessoa terminar, o jogo te avisa 💌 (na hora, se estiver aberto, ou quando você abrir).</p>
  <p><b>Ranking</b>: as palavras do dia e os modos da aba Desafio entram no ranking do dia (no troféu). Ganha quem acerta em menos tentativas; no empate, quem foi mais rápido. Os 3 primeiros de cada dia ganham medalha 🥇🥈🥉, que chega no dia seguinte.</p>
  <p><b>Semana</b>: as palavras do dia também somam pontos no ranking da semana (de segunda a domingo). Quanto menos tentativas, mais pontos. Jogar todo dia faz diferença.</p>
  <p><b>Sequência 🔥</b>: jogue pelo menos uma palavra do dia por dia para manter sua sequência. Se pular um dia, ela volta a zero.</p>
  <p><b>Mural</b>: os maiores recordes de todos os tempos de quem tem conta.</p>
  <p><b>Campeonatos 🏆</b>: de vez em quando aparece um campeonato no menu, com começo, fim e prêmio em moedas. Todo mundo joga as mesmas palavras, uma tentativa cada (ou um Contra o relógio relâmpago). O top 3 ganha o prêmio sozinho quando acaba. Precisa ter conta.</p>
  <p><b>Moedas 🪙 e Loja</b>: você ganha moedas jogando, ficando no topo do ranking e mantendo a sequência. Na Loja dá para trocar as cores e o estilo dos quadradinhos, a animação, a comemoração e o avatar, e comprar o protetor de sequência.</p>
  <p><b>Modo difícil</b> (nas Configurações, vale no Solo): as letras que você já descobriu precisam estar no próximo palpite.</p>
  <p>Em <b>Jogar</b>, cada partida tem uma palavra nova, sem limite e sem repetir. Em <b>Do dia</b>, a palavra é a mesma para todo mundo e muda à meia-noite.</p>`);
}

function abrirStats(modo = "solo") {
  const tabs = ["solo", "dueto", "quarteto", "seis"].map(m => `<button data-m="${m}" aria-pressed="${m === modo}">${MODOS[m].nome}</button>`).join("");
  abrirDlg(`<h2 id="dlgT">Estatísticas</h2><div class="tabs">${tabs}</div><div id="stC">${htmlStats(modo)}</div><p class="cd" style="margin-top:14px">Contam todas as partidas, menos as online. Sequência é quantas você acertou seguidas.</p>`);
  $("dlgC").querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => abrirStats(b.dataset.m)));
}

function abrirTrofeus(aba = "rec") {
  const tabs = `<div class="tabs trofT">${[["rec", "🏆", "Recordes"], ["rank", "📊", "Ranking"], ["conq", "🎖️", "Conquistas"], ["hist", "🕘", "Histórico"]].map(([a, e, n]) => `<button data-a="${a}" aria-pressed="${aba === a}"><span aria-hidden="true">${e}</span>${n}</button>`).join("")}</div>`;
  let corpo;
  if (aba === "rec") {
    const sd = seqDia(), c = contarMedalhas(), rr = guardar.ler("recorde:rel10s", 0), r2 = guardar.ler("recorde:relogio", 0);
    // uma linha por modo, separadas nos mesmos grupos (e cores) do menu
    const lin = (em, nome, extra, valor, un) => `<div class="rl ${valor ? "" : "zero"}"><span class="em" aria-hidden="true">${em}</span><span class="nm"><b>${nome}</b>${extra ? `<small>${extra}</small>` : ""}</span><span class="vl"><strong>${valor}</strong><small>${un}</small></span></div>`;
    const modo = (m, em) => { const s = statsDe(m), v = s.melhor || 0; return lin(em, MODOS[m].nome, s.seq ? `agora: ${s.seq}` : "", v, v === 1 ? "vitória seguida" : "vitórias seguidas"); };
    const pal = n => n === 1 ? "palavra" : "palavras";
    const grupo = (cls, nome, linhas) => `<section class="rg ${cls}" ${cls === "dia" || cls === grupoRec ? "" : "hidden"}><h3>${nome}</h3>${linhas}</section>`;
    const escolher = `<div class="rgT">${[["cla", "🟩", "Clássico"], ["des", "🔥", "Desafio"], ["tem", "🎨", "Temas"]].map(([c, e, n]) => `<button class="${c}" data-g="${c}" aria-pressed="${c === grupoRec}"><span aria-hidden="true">${e}</span> ${n}</button>`).join("")}</div>`;
    const sv = Pts.ler("sobrev").recorde, em = Pts.ler("emb").recorde;
    corpo = `<div class="meds3 faixa"><div><span>🥇</span><b>${c[0]}</b></div><div><span>🥈</span><b>${c[1]}</b></div><div><span>🥉</span><b>${c[2]}</b></div></div>
    <p class="cd medN"><small>Fique entre os 3 primeiros do ranking do dia e ganhe uma medalha no dia seguinte.</small></p>`
      + grupo("dia", "Palavra do dia", lin("📅", "Dias jogando", sd.atual ? `agora: ${sd.atual}` : "", sd.melhor, sd.melhor === 1 ? "dia seguido" : "dias seguidos"))
      + escolher + grupo("cla", "Clássico", modo("solo", "1️⃣") + modo("dueto", "2️⃣") + modo("quarteto", "4️⃣") + modo("seis", "6️⃣"))
      + grupo("des", "Desafio", lin("❤️", "Sobrevivência", "", sv, pal(sv)) + lin("🔀", "Embaralhada", `em ${EMB_MIN} minutos`, em, pal(em)) + lin("⏱️", "Contra o relógio", `em ${REL_MIN} minutos`, rr, pal(rr)) + (r2 ? lin("⏱️", "Relógio antigo", "em 2 minutos", r2, pal(r2)) : ""))
      + grupo("tem", "Temas", Object.keys(TEMAS).map(id => { const n = Temas.achadas(id).length; return lin(TEMAS[id].e, TEMAS[id].nome, "", n, `de ${TEMAS[id].palavras.length}`); }).join(""));
  } else if (aba === "rank") corpo = `<div id="rankArea"></div>`;
  else if (aba === "conq") {
    const c = guardar.ler("conquistas", {});
    const n = CONQUISTAS.filter(q => c[q[0]]).length;
    corpo = `<p class="cd">${n} de ${CONQUISTAS.length} desbloqueadas</p><div class="conqs">` + CONQUISTAS.map(([id, nome, desc, em]) => {
      const d = c[id] ? new Date(c[id]) : null;
      return `<div class="cq ${d ? "ok" : ""}"><span class="em">${em}</span><div><b>${nome}</b><span>${desc}</span>${d ? `<small>${d.toLocaleDateString("pt-BR")}</small>` : ""}</div></div>`;
    }).join("") + "</div>";
  } else {
    const h = guardar.ler("historico", []);
    corpo = !h.length ? `<p class="cd">Nenhuma partida ainda. Jogue uma e ela aparece aqui.</p>` : `<div class="hist">` + h.slice(0, 150).map(x => {
      const d = new Date(x.t);
      const quando = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const pal = x.p.map((w, i) => `<span class="${x.ok[i] ? "ok" : "no"}">${esc(w)}</span>`).join("");
      return `<div class="hr"><div class="hm"><b>${esc(MODOS[x.m] ? MODOS[x.m].nome : x.m)}${x.tp === "dia" ? " do dia" : ""}${x.d ? " · difícil" : ""}</b><small>${quando}</small></div><div class="hp">${pal}</div><b class="hn ${x.n ? "ok" : "no"}">${x.n ? x.n : "X"}/${x.L}</b></div>`;
    }).join("") + "</div>";
  }
  abrirDlg(`<h2 id="dlgT">Seus troféus</h2>${tabs}${corpo}`);
  $("dlgC").querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => abrirTrofeus(b.dataset.a)));
  $("dlgC").querySelectorAll("[data-g]").forEach(b => b.addEventListener("click", () => {
    grupoRec = b.dataset.g;
    $("dlgC").querySelectorAll("[data-g]").forEach(x => x.setAttribute("aria-pressed", x === b));
    $("dlgC").querySelectorAll(".rg:not(.dia)").forEach(x => { x.hidden = !x.classList.contains(grupoRec); });
  }));
  if (aba === "rank") Ranking.painel($("rankArea"), modoRank);
}
let modoRank = "solo", grupoRec = "cla"; // grupoRec: grupo aberto nos recordes

function abrirConfig() {
  const t = guardar.ler("tema", "light");
  const op = [["auto", "Automático"], ["light", "Claro"], ["dark", "Escuro"]].map(([v, n]) => `<button data-t="${v}" aria-pressed="${t === v}">${n}</button>`).join("");
  const an = animOn() ? "on" : "off";
  const opA = [["on", "Ligadas"], ["off", "Desligadas"]].map(([v, n]) => `<button data-a="${v}" aria-pressed="${an === v}">${n}</button>`).join("");
  const so = somOn() ? "on" : "off";
  const opS = [["on", "Ligado"], ["off", "Desligado"]].map(([v, n]) => `<button data-s="${v}" aria-pressed="${so === v}">${n}</button>`).join("");
  const di = guardar.ler("dificil", "off");
  const opD = [["off", "Normal"], ["on", "Difícil"]].map(([v, n]) => `<button data-d="${v}" aria-pressed="${di === v}">${n}</button>`).join("");
  abrirDlg(`<h2 id="dlgT">Configurações</h2><h3>Tema</h3><div class="seg">${op}</div><h3>Animações</h3><div class="seg">${opA}</div>
  <h3>Som</h3><div class="seg">${opS}</div>
  <h3>Dificuldade do Solo</h3><div class="seg">${opD}</div><p class="cd" style="text-align:left">No difícil, toda letra que você já descobriu tem que estar no próximo palpite. Vale a partir da próxima partida.</p>
  <h3>Conta</h3><div id="contaArea"></div>
  <h3>Sincronizar por código (sem conta)</h3><div id="syncArea"></div>
  <div class="col"><button class="bt s" id="bZerar">Zerar estatísticas</button></div>
  <p class="cd" style="margin-top:14px">Palavra Certa · versão 3.0.4 · <a href="#" id="cfgPix">💚 Apoiar com Pix</a><br>© 2026 Leonardo Borges · Todos os direitos reservados<br><small>Lista de palavras derivada de <a href="https://github.com/pythonprobr/palavras" target="_blank" rel="noopener">pythonprobr/palavras</a> (MPL-2.0), do corretor do LibreOffice. <a href="https://github.com/leonardoborges199519-tech/palavra-certa#cr%C3%A9ditos" target="_blank" rel="noopener">Créditos</a> · <a href="${SITE}sobre.html" target="_blank" rel="noopener">Sobre</a> · <a href="${SITE}privacidade.html" target="_blank" rel="noopener">Privacidade</a></small></p>`);
  Conta.painel($("contaArea"));
  Sync.painel($("syncArea"));
  $("cfgPix").addEventListener("click", e => { e.preventDefault(); Pix.abrir(); });
  $("dlgC").querySelectorAll(".seg button[data-t]").forEach(b => b.addEventListener("click", () => { guardar.salvar("tema", b.dataset.t); Sync.agendar(); aplicarTema(); abrirConfig(); }));
  $("dlgC").querySelectorAll(".seg button[data-a]").forEach(b => b.addEventListener("click", () => { guardar.salvar("anim", b.dataset.a); aplicarAnim(); abrirConfig(); }));
  $("dlgC").querySelectorAll(".seg button[data-s]").forEach(b => b.addEventListener("click", () => { guardar.salvar("som", b.dataset.s); desenharBotaoSom(); Som.tocar("tecla"); abrirConfig(); }));
  $("dlgC").querySelectorAll(".seg button[data-d]").forEach(b => b.addEventListener("click", () => { guardar.salvar("dificil", b.dataset.d); Sync.agendar(); abrirConfig(); }));
  $("bZerar").addEventListener("click", e => {
    if (e.currentTarget.dataset.ok) { ["solo", "dueto", "quarteto"].forEach(m => guardar.salvar("stats:" + m, null)); guardar.salvar("historico", []); aviso("Estatísticas zeradas"); fecharDlg(); }
    else { e.currentTarget.dataset.ok = 1; e.currentTarget.textContent = "Clique de novo para confirmar"; }
  });
}

function textoCompartilhar() {
  const cab = G.tipo === "dia" ? `Palavra Certa ${G.modo === "tema" ? "Tema do dia" : MODOS[G.modo].nome} #${G.num + 1}` : `Palavra Certa ${MODOS[G.modo].nome}`;
  const placar = G.alvos.map((_, b) => G.resolvido[b] !== null ? `${G.resolvido[b] + 1}/${G.linhas}` : `X/${G.linhas}`).join(" ");
  const em = { c: "🟩", p: "🟨", a: "⬛" };
  const grades = G.alvos.map((a, b) => {
    const ate = G.resolvido[b] !== null ? G.resolvido[b] : G.chutes.length - 1;
    return G.chutes.slice(0, ate + 1).map(c => avaliar(c, a).map(x => em[x]).join("")).join("\n");
  });
  return cab + " " + placar + "\n\n" + grades.join("\n\n");
}

function fimDeJogo() {
  if (!G) return;
  if (G.tipo === "camp") return Camp.fimPalavra();
  if (G.tipo === "tema") return Temas.fim();
  if (G.tipo === "desafio") return Desafio.fim();
  const pal = G.alvos.map((a, b) => quadroPalavra(comAcento(a), G.resolvido[b] !== null ? "ok" : "no")).join("");
  const titulo = G.venceu ? "Você acertou!" : "Não foi dessa vez";
  const extra = G.tipo === "dia"
    ? `${htmlStats(G.modo, G.venceu ? G.chutes.length : 0)}<h3>Ranking de hoje</h3><div id="rankFim"></div><div class="col"><div class="cd">Nova palavra do dia em<b id="cd">--:--:--</b></div><button class="bt" id="bDeNovo">Continuar jogando</button>`
    : `${htmlStats(G.modo, G.venceu ? G.chutes.length : 0)}<div class="col"><button class="bt" id="bDeNovo">Próxima palavra ⏎</button>`;
  abrirDlg(`<h2 id="dlgT">${titulo}</h2><p class="cd">${G.alvos.length > 1 ? "As palavras eram" : "A palavra era"}</p><div class="palavras">${pal}</div>${dicaSignificado()}
  ${G.moedas ? `<p class="moedasFim">🪙 +${G.moedas} moeda${G.moedas === 1 ? "" : "s"} · saldo ${Moedas.saldo()} · <button class="lk" id="fimLoja">Ir à loja</button></p>` : ""}
  ${G.recorde ? `<p class="recordeFim">🏆 ${G.recorde.festa ? "Novo recorde" : "Recorde"}: ${G.recorde.valor} vitórias seguidas no ${MODOS[G.modo].nome}</p>` : ""}
  ${G.tipo === "dia" && seqDia().atual ? `<p class="cd fogoFim">🔥 ${seqDia().atual} dia${seqDia().atual === 1 ? "" : "s"} seguido${seqDia().atual === 1 ? "" : "s"} jogando a palavra do dia</p>` : ""}
  <p class="cd estranha" id="estranha"><button class="lk" id="bEstranha">🚩 Achou alguma palavra estranha?</button></p>
  ${extra}<button class="bt s" id="bComp">Copiar resultado</button><button class="bt s" id="bMenu2">Voltar ao menu</button></div>`);
  $("bComp").addEventListener("click", async () => {
    const txt = textoCompartilhar();
    try { await navigator.clipboard.writeText(txt); aviso("Resultado copiado!"); }
    catch (e) { const ta = document.createElement("textarea"); ta.className = "sh"; ta.value = txt; ta.readOnly = true; $("bComp").replaceWith(ta); ta.select(); }
  });
  $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
  if ($("fimLoja")) $("fimLoja").addEventListener("click", () => Loja.abrir());
  if (G.recorde && G.recorde.festa && !G.recordeFesta) { G.recordeFesta = true; setTimeout(() => { Som.tocar("campeao"); confete(220); }, 300); }
  $("bEstranha").addEventListener("click", () => {
    const modo = G.modo, ps = G.alvos.map(comAcento);
    if (ps.length === 1) { avisarPalavra(ps[0], modo); $("estranha").textContent = "Obrigado pelo aviso!"; return; }
    $("estranha").innerHTML = "Qual? " + ps.map(p => `<button class="lk" data-p="${esc(p)}">${esc(p)}</button>`).join(" ");
    $("estranha").querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => { avisarPalavra(b.dataset.p, modo); b.disabled = true; b.textContent += " ✓"; }));
  });
  if ($("bDeNovo")) $("bDeNovo").addEventListener("click", async () => { const m = G.modo; fecharDlg(); animando = true; await sumirTabuleiro(); animando = false; jogar(m, "livre"); });
  if (G.tipo === "dia") Ranking.painel($("rankFim"), G.modo, true);
  if (G.tipo === "dia") {
    const tick = () => {
      const agora = new Date(), meia = new Date(agora); meia.setHours(24, 0, 0, 0);
      const s = Math.max(0, Math.floor((meia - agora) / 1000));
      if ($("cd")) $("cd").textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, "0")).join(":");
      if (s === 0) { clearInterval(timerCd); }
    };
    tick(); timerCd = setInterval(tick, 1000);
  }
}

// ================== Começar ==================
// Palavras novas para o modo livre, sem repetir as que já saíram (até acabar a lista)
// campeonatos que começam depois da limpeza da lista já usam só as palavras boas
const campLimpo = c => !!c && c.inicio >= Date.UTC(2026, 11, 31, 3);
function sortearNovas(modo) {
  let vistas = guardar.ler("vistas:" + modo, []);
  const n = MODOS[modo].n;
  const todas = modo === "seis" ? SEIS : BOAS;
  let livres = todas.filter(w => !vistas.includes(w));
  if (livres.length < n) { vistas = []; livres = todas.slice(); }
  const out = [];
  while (out.length < n) { const w = livres[Math.floor(Math.random() * livres.length)]; if (!out.includes(w)) out.push(w); }
  guardar.salvar("vistas:" + modo, vistas.concat(out));
  return out;
}
function jogar(modo, tipo) {
  if (modo === "relogio") return Relogio.comecar();
  if (modo === "sobrev") return Sobrev.comecar();
  if (modo === "emb") return Emb.comecar();
  if (modo === "tema" && tipo !== "dia") return Temas.jogar(tipo === "livre" ? null : tipo);
  if (tipo === "dia") {
    const s = guardar.ler("dia:" + modo, null);
    const alvos = palavrasDoDia(modo);
    novoJogo(modo, "dia", alvos, s && s.dia === hojeStr() && (s.chutes || []).every(c => c.length === alvos[0].length) ? s : null, modo === "tema" ? { sub: "Tema do dia" } : {});
  } else {
    const s = guardar.ler("livre:" + modo, null);
    if (s && !s.fim && Array.isArray(s.alvos) && s.alvos.length === MODOS[modo].n) return novoJogo(modo, "livre", s.alvos, s);
    novoJogo(modo, "livre", sortearNovas(modo));
    salvarJogo();
  }
}

function voltarMenu() {
  if (G && G.tipo === "online") Duelo.sair();
  Relogio.parar(); Emb.parar();
  if (G && G.tipo === "desafio") Desafio.largar();
  const terminou = G && G.fim;
  G = null; tela("menu");
  if (terminou && guardar.ler("visita", 0)) Conta.convidar(); // quem começou pela explicação vê o convite só depois da primeira partida
}

// ================== Primeira visita: explicação rápida e já cai numa partida ==================
const primeiraVisita = () => !guardar.ler("visita", 0) && !guardar.ler("conta:convite", 0) && !guardar.ler("livre:solo", null) && !guardar.ler("dia:solo", null) && !/#./.test(location.hash);
function boasVindas() {
  guardar.salvar("visita", Date.now());
  const faceis = ["AMIGO", "PRAIA", "FESTA", "LIVRO", "PORTA", "CAMPO", "BARCO", "TEMPO", "VERDE", "SONHO", "CARRO", "PLACA"].filter(w => BOAS.includes(w));
  novoJogo("solo", "livre", [faceis[Math.floor(Math.random() * faceis.length)]]); salvarJogo();
  const linha = (pal, i, cls, txt) => `<div class="bvL"><span class="bvP">${[...pal].map((l, j) => `<span class="tl" ${j === i ? `data-cor="${cls}"` : ""}>${l}</span>`).join("")}</span><span>${txt}</span></div>`;
  abrirDlg(`<h2 id="dlgT">Descubra a palavra!</h2>
    <p class="cd">São 5 letras e 6 tentativas. A cada palpite, as cores dão a dica:</p>
    ${linha("CARTA", 0, "c", "<b>Verde:</b> letra certa, no lugar certo.")}
    ${linha("NOITE", 2, "p", "<b>Amarelo:</b> tem na palavra, em outro lugar.")}
    ${linha("MUNDO", 3, "a", "<b>Cinza:</b> não tem na palavra.")}
    <div class="col"><button class="bt" id="bvJogar">Jogar agora</button><button class="bt s" id="bvMenu">Já sei jogar, ver o menu</button></div>`);
  $("dlgC").querySelectorAll("[data-cor]").forEach((t, i) => setTimeout(() => {
    if (!animOn() || !t.animate) return t.classList.add(t.dataset.cor);
    t.animate([{ transform: "perspective(300px) rotateX(0)" }, { transform: "perspective(300px) rotateX(-90deg)" }], { duration: 170, easing: "ease-in" }).onfinish = () => {
      t.classList.add(t.dataset.cor); t.animate([{ transform: "perspective(300px) rotateX(90deg)" }, { transform: "perspective(300px) rotateX(0)" }], { duration: 200, easing: "ease-out" });
    };
  }, animOn() ? 500 + i * 450 : 0));
  $("bvJogar").addEventListener("click", () => { fecharDlg(); aviso("Digite uma palavra de 5 letras e toque em ENTER", 3500); });
  $("bvMenu").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
}

document.querySelectorAll("[data-jogar]").forEach(b => b.addEventListener("click", e => { e.currentTarget.blur(); entrarModo(b.dataset.jogar, b.dataset.tipo, e); }));
$("bVoltar").addEventListener("click", voltarMenu);
$("bAjuda").addEventListener("click", abrirAjuda);
$("bStats").addEventListener("click", () => abrirStats(G && ["solo", "dueto", "quarteto", "seis"].includes(G.modo) ? G.modo : "solo"));
$("bConfig").addEventListener("click", abrirConfig);
$("bTrofeu").addEventListener("click", () => abrirTrofeus());
$("bSom").addEventListener("click", e => { guardar.salvar("som", somOn() ? "off" : "on"); desenharBotaoSom(); Som.tocar("tecla"); e.currentTarget.blur(); });
desenharBotaoSom();
// ================== Celular: instalar como app ==================
{
  const ua = navigator.userAgent;
  const ehElectron = /Electron/.test(ua);
  const ehIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const ehCelular = ehIOS || /Android|Mobi/.test(ua);
  const instalado = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  // só no site próprio (Firebase Hosting); na página do Claude e no .exe não faz sentido
  const siteProprio = /(^|\.)palavra-certa\.app\.br$|\.github\.io$|\.web\.app$|\.firebaseapp\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
  // versão para portais de jogos (itch.io, CrazyGames, Poki...): sem links externos nem Pix
  const portal = !!window.PALAVRA_PORTAL;
  if (portal) document.documentElement.classList.add("portal");
  $("baixar").hidden = ehElectron || ehCelular || portal;
  if (siteProprio && "serviceWorker" in navigator) { try { navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(reg => {
      // ao voltar para o jogo (app aberto há tempo), confere se saiu versão nova
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {}); } catch (e) {} }
  let pedido = null; // Android/Chrome: janela de instalação do próprio navegador
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); pedido = e; if (siteProprio && !instalado) $("instalar").hidden = false; });
  addEventListener("appinstalled", () => { $("instalar").hidden = true; aviso("Instalado! Procure o ícone na tela inicial."); });
  if (siteProprio && ehCelular && !instalado) $("instalar").hidden = false;
  $("bInstalar").addEventListener("click", async () => {
    if (pedido) { pedido.prompt(); try { await pedido.userChoice; } catch (e) {} pedido = null; return; }
    const comp = '<svg class="ico-ios" viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg>';
    abrirDlg(ehIOS
      ? `<h2 id="dlgT">Instalar no iPhone</h2><ol class="passos"><li>Abra este site no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> ${comp} na barra de baixo.</li><li>Role e toque em <b>Adicionar à Tela de Início</b>.</li><li>Toque em <b>Adicionar</b>. O ícone do Palavra Certa aparece junto com seus apps.</li></ol>`
      : `<h2 id="dlgT">Instalar no Android</h2><ol class="passos"><li>Abra este site no <b>Chrome</b>.</li><li>Toque no menu <b>⋮</b> no canto de cima.</li><li>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li><li>Confirme. O ícone do Palavra Certa aparece junto com seus apps.</li></ol>`);
  });
}
// ================== Apoiar com Pix ==================
// Pix "copia e cola" (BR Code do Banco Central) com a chave aleatória do criador.
// Sem valor, quem paga escolhe quanto quer mandar no app do banco.
const Pix = (() => {
  const CHAVE = "85fef67b-c2ab-4b50-89d8-f44564ef9b5b", NOME = "LEONARDO BORGES", CIDADE = "BRASIL";
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  function crc16(s) {
    let c = 0xFFFF;
    for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; }
    return c.toString(16).toUpperCase().padStart(4, "0");
  }
  function codigo(valor) {
    const s = campo("00", "01") + campo("26", campo("00", "br.gov.bcb.pix") + campo("01", CHAVE)) + campo("52", "0000") + campo("53", "986")
      + (valor ? campo("54", valor.toFixed(2)) : "") + campo("58", "BR") + campo("59", NOME) + campo("60", CIDADE) + campo("62", campo("05", "***")) + "6304";
    return s + crc16(s);
  }
  function qr(txt) {
    try { const q = qrcode(0, "M"); q.addData(txt); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: "QR Code do Pix" }); }
    catch (e) { return ""; }
  }
  async function copiar(txt, ok) { try { await navigator.clipboard.writeText(txt); aviso(ok); } catch (e) { aviso(txt, 6000); } }
  function abrir(valor = 0) {
    const cod = codigo(valor);
    const op = [[0, "Livre"], [2, "R$ 2"], [5, "R$ 5"], [10, "R$ 10"]].map(([v, n]) => `<button data-v="${v}" aria-pressed="${v === valor}">${n}</button>`).join("");
    abrirDlg(`<h2 id="dlgT">💚 Apoie o Palavra Certa</h2>
      <p class="cd">O jogo é grátis, sem anúncio no meio da partida, e feito por uma pessoa só. Se você curte, um Pix de qualquer valor ajuda a manter tudo no ar e a criar coisas novas. Obrigado!</p>
      <div class="seg" id="pxVal">${op}</div>
      <div class="pixQr">${qr(cod)}</div>
      <p class="cd">No app do banco, escolha “Pix › Ler QR Code”. No celular, use o “Pix copia e cola”.</p>
      <div class="col"><button class="bt" id="pxCopiar">Copiar Pix copia e cola</button><button class="bt s" id="pxChave">Copiar só a chave</button></div>
      <p class="cd"><small>Recebe: Leonardo Borges · chave aleatória</small></p>`);
    $("dlgC").querySelectorAll("#pxVal button").forEach(b => b.addEventListener("click", () => abrir(+b.dataset.v)));
    $("pxCopiar").addEventListener("click", () => copiar(cod, "Pix copiado! Cole no app do seu banco."));
    $("pxChave").addEventListener("click", () => copiar(CHAVE, "Chave Pix copiada!"));
  }
  return { abrir, codigo };
})();
$("bApoiar").addEventListener("click", () => Pix.abrir());
$("bOnline").addEventListener("click", () => { Rapida.parar(); Duelo.verAbertas(); tela("lobby"); $("sub").textContent = "Online"; $("nome").value = guardar.ler("nome", ""); $("lobbyNota").textContent = ""; });


// ================== Ranking do dia ==================
// Com conta, a pessoa aparece uma vez só no ranking, em qualquer aparelho (id "u_<conta>").
const idRank = () => (typeof Conta !== "undefined" && Conta.id()) || MEU_ID;
// Fica no Firebase em ranking/<dia>/<modo>/<id do jogador>.
const Ranking = (() => {
  const caminho = (modo, dia = hojeStr()) => `ranking/${dia}/${modo}`;
  async function enviar(modo, dados) {
    try {
      if (!await Nuvem.pronto()) return;
      const onde = `${caminho(modo)}/${idRank()}`;
      const atual = await Nuvem.ler(onde);
      const reg = Object.assign({ nome: nomeJogador() || "Jogador", t: Date.now() }, dados);
      if (Conta.ehAdmin()) reg.criador = true;
      const med = contarMedalhas(); if (med.some(Boolean)) reg.med = med;
      if (Visual.avatar()) reg.av = Visual.avatar();
      if (Visual.titulo()) reg.tit = Visual.titulo();
      if (atual) {
        // palavra do dia: vale só a primeira vez; relógio: vale o melhor do dia
        if (!ehPts(modo) || (atual.pontos || 0) >= (reg.pontos || 0)) return;
      }
      await Nuvem.gravar(onde, reg);
    } catch (e) {}
  }
  function ordenar(modo, lista) {
    if (ehPts(modo)) return lista.sort((a, b) => (b.pontos || 0) - (a.pontos || 0) || (a.t || 0) - (b.t || 0));
    return lista.sort((a, b) => (b.venceu ? 1 : 0) - (a.venceu ? 1 : 0) || (a.tentativas || 99) - (b.tentativas || 99) || (a.tempo || 0) - (b.tempo || 0));
  }
  const fmtTempo = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + "s" : Math.floor(s / 60) + "min " + String(s % 60).padStart(2, "0") + "s"; };
  // o de 2 minutos fica à vista até acabar a semana em que mudou
  const MODOS_RK = ["solo", "dueto", "quarteto", "tema", "rel10s", "sobrev", "emb", ...(hojeStr() < "2027-01-04" ? ["relogio"] : [])], MURAL = ["solo", "dueto", "quarteto", "seis", "rel10s", "sobrev", "emb", "relogio", "dia"];
  const nomeMural = { solo: "Solo", dueto: "Dueto", quarteto: "Quarteto", seis: "6 letras", tema: "Tema do dia", sobrev: "Sobrevivência", emb: "Embaralhada", rel10s: "Relógio", relogio: "Relógio 2 min", dia: "🔥 Do dia" };
  const nomeSel = { rel10s: "Contra o relógio", relogio: "Relógio antigo (2 min)", dia: "Palavra do dia" }; // nomes na lista de escolher o modo
  let vista = "hoje";
  const nomeLinha = x => `${x.av ? esc(String(x.av).slice(0, 4)) + " " : ""}${esc(x.nome || "Jogador")}${x.criador ? " 👑" : ""}${textoMedalhas(x.med) ? ` <small class="md">${textoMedalhas(x.med)}</small>` : ""}${x.id === idRank() ? " (você)" : ""}${x.tit ? `<small class="tit">${esc(String(x.tit).slice(0, 24))}</small>` : ""}`;
  const pos3 = i => i < 3 ? ["🥇", "🥈", "🥉"][i] : (i + 1) + "º";
  const listaHtml = (lista, linha) => { const pos = lista.findIndex(x => x.id === idRank()); return `<div class="rks">${lista.slice(0, 10).map(linha).join("")}${pos >= 10 ? `<div class="rk-sep">…</div>` + linha(lista[pos], pos) : ""}</div>`; };

  async function htmlHoje(m) {
    const v = await Nuvem.ler(caminho(m));
    const lista = ordenar(m, Object.keys(v || {}).map(id => Object.assign({ id }, v[id])));
    const pos = lista.findIndex(x => x.id === idRank());
    if (pos >= 0 && pos < 3 && lista.length >= 3) desbloquear("podio");
    const linha = (x, i) => `<div class="rk ${x.id === idRank() ? "eu" : ""}"><b class="ps">${pos3(i)}</b><span class="nm">${nomeLinha(x)}</span><span class="vl">${ehPts(m) ? (x.pontos || 0) + " palavra" + ((x.pontos || 0) === 1 ? "" : "s") : (x.venceu ? x.tentativas + "/" + MODOS[m].linhas : "não acertou")}</span><small>${!ehPts(m) && x.venceu ? fmtTempo(x.tempo || 0) : ""}</small></div>`;
    return lista.length
      ? listaHtml(lista, linha) + `<p class="cd">${lista.length} jogador${lista.length === 1 ? "" : "es"} hoje · os 3 primeiros ganham medalha amanhã</p>`
      : `<p class="cd">Ninguém entrou no ranking ${ehRel(m) ? "do Contra o relógio" : ehPts(m) ? "da " + MODOS[m].nome : "dessa palavra do dia"} hoje ainda. Seja o primeiro!</p>`;
  }

  // Semana de segunda a domingo. Palavra do dia: acertar com o mínimo de tentativas vale 7,
  // cada tentativa a mais vale 1 a menos; jogar e não acertar vale 1. Relógio: soma as palavras.
  const pontosDia = (m, x) => ehPts(m) ? (x.pontos || 0) : x.venceu ? Math.max(2, MODOS[m].linhas - (x.tentativas || MODOS[m].linhas) + 2) : 1;
  function inicioSemana(d = new Date()) { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; }
  async function somaSemana(m, ini) {
    const dias = [];
    for (let i = 0; i < 7; i++) { const d = new Date(ini); d.setDate(d.getDate() + i); if (hojeStr(d) > hojeStr()) break; dias.push(hojeStr(d)); }
    const vs = await Promise.all(dias.map(d => Nuvem.ler(caminho(m, d)).catch(() => null)));
    const tot = {};
    vs.forEach(v => { for (const id in v || {}) {
      const x = v[id], t = tot[id] || (tot[id] = { id, nome: x.nome, pontos: 0, dias: 0 });
      t.pontos += pontosDia(m, x); t.dias++; t.nome = x.nome || t.nome;
      if (x.med) t.med = x.med; if (x.criador) t.criador = true;
    } });
    return Object.values(tot).sort((a, b) => b.pontos - a.pontos || b.dias - a.dias);
  }
  async function htmlSemana(m) {
    const ini = inicioSemana(), antes = new Date(ini); antes.setDate(antes.getDate() - 7);
    const fim = new Date(ini); fim.setDate(fim.getDate() + 6);
    const [lista, passada] = await Promise.all([somaSemana(m, ini), somaSemana(m, antes)]);
    const dm = d => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const camp = passada[0];
    const linha = (x, i) => `<div class="rk ${x.id === idRank() ? "eu" : ""}"><b class="ps">${pos3(i)}</b><span class="nm">${nomeLinha(x)}</span><span class="vl">${x.pontos} pts</span><small>${x.dias} dia${x.dias === 1 ? "" : "s"}</small></div>`;
    return (camp ? `<div class="campeao">🏆 Campeão da semana passada: <b>${nomeLinha(camp)}</b> · ${camp.pontos} pts</div>` : "")
      + `<p class="cd">Semana de ${dm(ini)} a ${dm(fim)}</p>`
      + (lista.length ? listaHtml(lista, linha) : `<p class="cd">Ninguém pontuou nesta semana ainda.</p>`)
      + `<p class="cd esq"><small>${ehPts(m) ? "Soma as palavras da sua melhor partida de cada dia." : "Cada palavra do dia dá pontos: acertar com o mínimo de tentativas vale 7, e cada tentativa a mais vale 1 a menos. Jogou e não acertou vale 1. Quem joga todo dia soma mais."}</small></p>`;
  }

  // Mural: maiores recordes de todos os tempos, de quem tem conta (recordes/<modo>/u_<conta>)
  async function htmlMural(m) {
    const v = (await Nuvem.ler("recordes/" + m)) || {};
    const lista = Object.keys(v).map(id => Object.assign({ id }, v[id])).filter(x => (x.valor || 0) > 0).sort((a, b) => b.valor - a.valor || (a.t || 0) - (b.t || 0));
    const un = ehPts(m) ? ["palavra", "palavras"] : m === "dia" ? ["dia", "dias"] : ["seguida", "seguidas"];
    const linha = (x, i) => `<div class="rk ${x.id === idRank() ? "eu" : ""}"><b class="ps">${pos3(i)}</b><span class="nm">${nomeLinha(x)}</span><span class="vl">${x.valor} ${un[x.valor === 1 ? 0 : 1]}</span><small></small></div>`;
    const tit = m === "sobrev" ? "Mais palavras numa Sobrevivência" : m === "emb" ? `Mais palavras na Embaralhada, em ${EMB_MIN} minutos` : ehPts(m) ? `Mais palavras em ${m === "rel10s" ? REL_MIN : 2} minutos` : m === "dia" ? "Mais dias seguidos jogando a palavra do dia" : `Maiores sequências de vitórias no ${MODOS[m].nome}`;
    return `<p class="cd"><strong>${tit}</strong> · todos os tempos</p>`
      + (lista.length ? listaHtml(lista.slice(0, 20), linha) : `<p class="cd">O mural ainda está vazio. Seja o primeiro!</p>`)
      + (Conta.id() ? "" : `<p class="cd esq"><small>Só entra no mural quem tem conta. <button class="lk" id="rkConta">Entrar ou criar conta</button></small></p>`);
  }

  async function painel(el, modo, compacto) {
    if (!el) return;
    if (!await Nuvem.pronto()) { el.innerHTML = `<p class="cd">O ranking funciona no site <b>palavra-certa.app.br</b> e no app.</p>`; return; }
    const desenhar = async m => {
      const v = compacto ? "hoje" : vista;
      const modos = v === "recordes" ? MURAL : MODOS_RK;
      if (!modos.includes(m)) m = "solo";
      if (MODOS_RK.includes(m)) modoRank = m;
      const vistas = compacto ? "" : `<div class="seg vistas">${[["hoje", "Hoje"], ["semana", "Semana"], ["recordes", "Mural"]].map(([x, n]) => `<button data-v="${x}" aria-pressed="${x === v}">${n}</button>`).join("")}</div>`;
      const abas = compacto ? "" : vistas + `<label class="escM"><span>Modo</span><select data-rs>${[["Clássico", ["solo", "dueto", "quarteto", "seis"]], ["Desafio", ["sobrev", "emb", "rel10s", "relogio"]], ["Todo dia", ["tema", "dia"]]].map(([g, ms]) => `<optgroup label="${g}">${ms.filter(x => modos.includes(x)).map(x => `<option value="${x}" ${x === m ? "selected" : ""}>${nomeSel[x] || nomeMural[x]}</option>`).join("")}</optgroup>`).join("")}</select></label>`;
      el.innerHTML = abas + `<p class="cd">Carregando…</p>`;
      let html;
      try { html = v === "hoje" ? await htmlHoje(m) : v === "semana" ? await htmlSemana(m) : await htmlMural(m); }
      catch (e) { html = `<p class="cd">Não deu para carregar agora.</p>`; }
      if (!el.isConnected) return;
      html += `<div class="nomeRk"><label for="rkNome">Seu nome no ranking</label><div class="linhaNome"><input id="rkNome" maxlength="14" value="${esc(nomeJogador())}" placeholder="Jogador" autocomplete="off"><button class="bt s" id="rkSalvar">Salvar</button></div></div>`;
      el.innerHTML = abas + html;
      if (el.querySelector("[data-rs]")) el.querySelector("[data-rs]").addEventListener("change", e => desenhar(e.target.value));
      el.querySelectorAll("[data-v]").forEach(b => b.addEventListener("click", () => { vista = b.dataset.v; desenhar(m); }));
      if (el.querySelector("#rkConta")) el.querySelector("#rkConta").addEventListener("click", () => Conta.abrir());
      el.querySelector("#rkSalvar").addEventListener("click", async () => {
        const nome = el.querySelector("#rkNome").value.trim().slice(0, 14);
        if (!nome) return aviso("Digite um nome");
        guardar.salvar("nome", nome);
        // atualiza o nome nas entradas de hoje
        for (const mm of MODOS_RANK) {
          try { const a = await Nuvem.ler(`${caminho(mm)}/${idRank()}`); if (a) await Nuvem.gravar(`${caminho(mm)}/${idRank()}/nome`, nome); } catch (e) {}
        }
        Sync.agendar();
        aviso("Nome salvo");
        desenhar(m);
      });
    };
    desenhar(modo);
  }
  return { enviar, painel, ordenar, somaSemana, inicioSemana };
})();

// ================== Contra o relógio ==================
const Relogio = (() => {
  let fimEm = 0, pontos = 0, timer = null, ativo = false, palavras = [], camp = null, rndCamp = null, usadas = [];
  const restante = () => Math.max(0, fimEm - Date.now());
  // no campeonato relâmpago, todos recebem as mesmas palavras na mesma ordem
  function proxima() {
    if (!rndCamp) return sortearNovas("relogio");
    let w; do { w = RESP[Math.floor(rndCamp() * RESP.length)]; } while (usadas.includes(w) || (campLimpo(camp) && NAO.has(w)));
    usadas.push(w); return [w];
  }
  function comecar(op) {
    pontos = 0; palavras = []; ativo = true; usadas = [];
    camp = op && op.camp || null; rndCamp = camp ? aleatorio(camp.seed) : null;
    fimEm = Date.now() + (camp ? 2 : REL_MIN) * 60e3;
    novoJogo("relogio", "relogio", proxima());
    if (camp) $("sub").textContent = "⚡ Campeonato · " + camp.nome;
    clearInterval(timer); timer = setInterval(tick, 250);
  }
  function desenhar() {
    if (!G || G.tipo !== "relogio") return;
    const s = Math.ceil(restante() / 1000);
    $("placar").innerHTML = `<div class="pl relo ${s <= 10 && ativo ? "urg" : ""}"><span class="n">Tempo</span><span class="p">${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</span></div><div class="pl"><span class="n">Acertos</span><span class="p">${pontos}</span></div>${camp ? `<div class="pl"><span class="n">Valendo</span><span class="p rec">🏆</span></div>` : `<div class="pl"><span class="n">Recorde</span><span class="p rec">${guardar.ler("recorde:rel10s", 0)}</span></div>`}`;
  }
  function tick() {
    if (!ativo) return;
    desenhar();
    if (restante() <= 0) acabar();
  }
  function aoTerminarPalavra(ganhou) {
    if (!ativo || !G) return;
    const alvo = comAcento(G.alvos[0]);
    palavras.push({ p: alvo, ok: ganhou });
    if (ganhou) { pontos++; Som.tocar("vitoria"); aviso("+1 · " + alvo, 1000); }
    else { Som.tocar("derrota"); aviso("Era " + alvo, 1500); }
    desenhar();
    setTimeout(() => { if (ativo && restante() > 0 && G && G.tipo === "relogio") { novoJogo("relogio", "relogio", proxima()); if (camp) $("sub").textContent = "⚡ Campeonato · " + camp.nome; } }, ganhou ? 650 : 1200);
  }
  function acabar() {
    ativo = false; clearInterval(timer);
    if (!G || G.tipo !== "relogio") return;
    G.fim = true; desenharAtual(); desenhar();
    if (camp) { const c = camp; camp = null; rndCamp = null; return Camp.fimRelogio(c, pontos, palavras); }
    const rec = guardar.ler("recorde:rel10s", 0), novo = pontos > rec;
    if (novo) guardar.salvar("recorde:rel10s", pontos);
    const st = guardar.ler("stats:rel10s", { jogos: 0, total: 0 });
    st.jogos++; st.total += pontos; guardar.salvar("stats:rel10s", st);
    if (pontos) Moedas.somarDia("relogio|" + hojeStr(), pontos, "Contra o relógio");
    if (novo && pontos > 0) Moedas.ganhar(`rec|rel10s|${pontos}`, 20, "Novo recorde", true);
    if (pontos >= 5) desbloquear("relogio5");
    if (pontos >= 10) desbloquear("relogio10");
    Ranking.enviar("rel10s", { pontos });
    Contador.jogo();
    Sync.agendar();
    if (novo && pontos > 0) { Som.tocar("campeao"); confete(220); } else Som.tocar("derrota");
    const lista = palavras.map(x => quadroPalavra(x.p, x.ok ? "ok" : "no")).join("");
    setTimeout(() => {
      abrirDlg(`<h2 id="dlgT">${novo && pontos > 0 ? "Novo recorde! 🏆" : "Tempo esgotado!"}</h2>
      <p class="cd grande">Você acertou <b>${pontos}</b> palavra${pontos === 1 ? "" : "s"} em ${REL_MIN} minutos.</p>
      ${lista ? `<div class="palavras pq">${lista}</div>` : ""}
      <p class="cd">Recorde: <b>${Math.max(rec, pontos)}</b> · partidas jogadas: ${st.jogos}</p>
      ${pontos ? `<p class="moedasFim">🪙 +${pontos + (novo ? 20 : 0)} moedas · saldo ${Moedas.saldo()}</p>` : ""}
      <h3>Ranking de hoje</h3><div id="rankFim"></div>
      <div class="col"><button class="bt" id="bDeNovo">Jogar de novo ⏎</button><button class="bt s" id="bComp">Copiar resultado</button><button class="bt s" id="bMenu2">Voltar ao menu</button></div>`);
      Ranking.painel($("rankFim"), "rel10s", true);
      $("bDeNovo").addEventListener("click", () => { fecharDlg(); comecar(); });
      $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
      $("bComp").addEventListener("click", async () => {
        const txt = `Palavra Certa · Contra o relógio ⏱\nAcertei ${pontos} palavra${pontos === 1 ? "" : "s"} em ${REL_MIN} minutos!\npalavra-certa.app.br`;
        try { await navigator.clipboard.writeText(txt); aviso("Resultado copiado!"); } catch (e) { aviso(txt, 4000); }
      });
    }, 500);
  }
  function parar() {
    // saiu no meio do relâmpago: vale o que já tinha feito
    if (ativo && camp) { const c = camp; camp = null; rndCamp = null; Camp.fimRelogio(c, pontos, palavras, true); }
    ativo = false; clearInterval(timer);
  }
  return { comecar, aoTerminarPalavra, desenhar, parar };
})();

// ================== Modos por pontos (Sobrevivência e Embaralhada) ==================
const EMB_MIN = 3;
const Pts = {
  ler: m => Object.assign({ recorde: 0, jogos: 0 }, guardar.ler("pts:" + m, null)),
  // guarda recorde, moedas, conquistas e ranking, e abre a janela do resultado
  terminar(m, pontos, palavras, o) {
    const st = Pts.ler(m), rec = st.recorde, novo = pontos > rec;
    guardar.salvar("pts:" + m, { recorde: Math.max(rec, pontos), jogos: st.jogos + 1 });
    if (o.moedas) Moedas.somarDia(m + "|" + hojeStr(), o.moedas, MODOS[m].nome);
    if (novo) Moedas.ganhar(`rec|${m}|${pontos}`, 20, "Novo recorde", true);
    if (pontos) Ranking.enviar(m, { pontos });
    Contador.jogo(); Sync.agendar();
    if (novo) { Som.tocar("campeao"); confete(220); } else Som.tocar("derrota");
    const lista = palavras.map(x => quadroPalavra(x.p, x.ok ? "ok" : "no")).join(""), total = o.moedas + (novo ? 20 : 0);
    setTimeout(() => {
      if (!G || G.tipo !== m) return;
      abrirDlg(`<h2 id="dlgT">${novo ? "Novo recorde! 🏆" : o.titulo}</h2>
      <p class="cd grande">${o.frase}</p>
      ${lista ? `<div class="palavras pq">${lista}</div>` : ""}
      <p class="cd">Recorde: <b>${Math.max(rec, pontos)}</b> · partidas jogadas: ${st.jogos + 1}</p>
      ${total ? `<p class="moedasFim">🪙 +${total} moeda${total === 1 ? "" : "s"} · saldo ${Moedas.saldo()}</p>` : ""}
      <h3>Ranking de hoje</h3><div id="rankFim"></div>
      <div class="col"><button class="bt" id="bDeNovo">Jogar de novo ⏎</button><button class="bt s" id="bComp">Copiar resultado</button><button class="bt s" id="bMenu2">Voltar ao menu</button></div>`);
      Ranking.painel($("rankFim"), m, true);
      $("bDeNovo").addEventListener("click", () => { fecharDlg(); jogar(m); });
      $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
      $("bComp").addEventListener("click", async () => { try { await navigator.clipboard.writeText(o.copiar); aviso("Resultado copiado!"); } catch (e) { aviso(o.copiar, 4000); } });
    }, 500);
  }
};

// ================== Sobrevivência: 3 vidas, e as tentativas vão diminuindo ==================
const Sobrev = (() => {
  let E = null; // { vidas, pontos, palavras, alvo, chutes }
  const linhas = p => p < 5 ? 6 : p < 10 ? 5 : 4;
  const salvar = () => { if (E && G && G.tipo === "sobrev") { E.chutes = G.chutes; guardar.salvar("sobrev:atual", E); } };
  function abrir(chutes) { novoJogo("sobrev", "sobrev", [E.alvo], chutes ? { chutes } : null, { linhas: E.linhas, sub: "Sobrevivência" }); }
  function comecar() {
    const s = guardar.ler("sobrev:atual", null); // saiu no meio: continua de onde parou
    if (s && s.vidas > 0 && s.alvo && VALIDA.has(s.alvo) && (s.chutes || []).length < s.linhas && !(s.chutes || []).includes(s.alvo)) {
      E = s; abrir(s.chutes || []); if (s.pontos || (s.chutes || []).length || s.vidas < 3) aviso("Continuando de onde você parou", 1800); return;
    }
    E = { vidas: 3, pontos: 0, palavras: [], alvo: sortearNovas("sobrev")[0], linhas: 6, chutes: [] };
    abrir(); salvar();
  }
  function desenhar() {
    if (!E || !G || G.tipo !== "sobrev") return;
    const f = (E.linhas === 6 ? 5 : 10) - E.pontos, frase = E.linhas === 4 ? "Dificuldade máxima: 4 tentativas" : `Falta${f === 1 ? "" : "m"} ${f} acerto${f === 1 ? "" : "s"} para ficar mais difícil`;
    $("placar").innerHTML = `<div class="pl vidas" aria-label="${E.vidas} vidas">${[1, 2, 3].map(i => `<span class="${i <= E.vidas ? "" : "foi"}">❤️</span>`).join("")}</div><div class="pl"><span class="n">Acertos</span><span class="p">${E.pontos}</span></div><div class="pl"><span class="n">Recorde</span><span class="p rec">${Pts.ler("sobrev").recorde}</span></div><span class="nota plN">${frase}</span>`;
  }
  function aoTerminarPalavra(ganhou) {
    if (!E || !G) return;
    const alvo = comAcento(G.alvos[0]);
    E.palavras.push({ p: alvo, ok: ganhou });
    if (ganhou) { E.pontos++; Som.tocar("vitoria"); aviso("+1 · " + alvo, 1100); }
    else { E.vidas--; Som.tocar("derrota"); aviso(`💔 Era ${alvo}`, 1700); }
    if (E.pontos >= 10) desbloquear("sobrev10");
    if (E.pontos >= 25) desbloquear("sobrev25");
    if (E.vidas > 0) {
      const antes = E.linhas; E.linhas = linhas(E.pontos); E.alvo = sortearNovas("sobrev")[0]; E.chutes = [];
      guardar.salvar("sobrev:atual", E); desenhar();
      if (E.linhas < antes) setTimeout(() => aviso(`Ficou mais difícil: agora são ${E.linhas} tentativas`, 2400), 900);
      setTimeout(() => { if (G && G.tipo === "sobrev") abrir(); }, ganhou ? 800 : 1500);
      return;
    }
    desenhar(); guardar.salvar("sobrev:atual", null);
    const n = E.pontos, ps = E.palavras;
    Pts.terminar("sobrev", n, ps.slice(-40), { moedas: n, titulo: "Acabaram as vidas!", frase: `Você acertou <b>${n}</b> palavra${n === 1 ? "" : "s"}.`, copiar: `Palavra Certa · Sobrevivência ❤️\nAcertei ${n} palavra${n === 1 ? "" : "s"} com 3 vidas!\npalavra-certa.app.br` });
  }
  return { comecar, desenhar, salvar, aoTerminarPalavra };
})();

// ================== Embaralhada: monte a palavra com as letras misturadas ==================
const Emb = (() => {
  let fimEm = 0, pontos = 0, palavras = [], timer = null, ativo = false, letras = [], travado = false;
  const restante = () => Math.max(0, fimEm - Date.now());
  function misturar(w) { let l; do { l = [...w].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]); } while (VALIDA.has(l.join(""))); return l; }
  function proxima() {
    let w; do { w = sortearNovas("emb")[0]; } while (new Set(w).size < 4); // muita letra repetida fica sem graça
    letras = misturar(w); travado = false;
    novoJogo("emb", "emb", [w], null, { sub: "Embaralhada" });
  }
  function comecar() { pontos = 0; palavras = []; ativo = true; fimEm = Date.now() + EMB_MIN * 60e3; proxima(); clearInterval(timer); timer = setInterval(tick, 250); }
  function desenhar() {
    if (!G || G.tipo !== "emb") return;
    const s = Math.ceil(restante() / 1000);
    $("placar").innerHTML = `<div class="pl relo ${s <= 10 && ativo ? "urg" : ""}"><span class="n">Tempo</span><span class="p">${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}</span></div><div class="pl"><span class="n">Acertos</span><span class="p">${pontos}</span></div><div class="pl"><span class="n">Recorde</span><span class="p rec">${Pts.ler("emb").recorde}</span></div>`;
  }
  function tick() { if (!ativo) return; desenhar(); if (restante() <= 0) acabar(); }
  // quais letras ainda não foram usadas (a do quadrado atual vai ser trocada, então volta a valer)
  function pode(k) { const usadas = G.atual.filter((x, i) => x === k && i !== G.cur).length; return usadas < letras.filter(x => x === k).length; }
  function marcar() {
    const resto = G.atual.filter(Boolean);
    document.querySelectorAll("#teclado .embL").forEach((b, i) => { const j = resto.indexOf(letras[i]); b.classList.toggle("usada", j >= 0); b.disabled = j >= 0; if (j >= 0) resto.splice(j, 1); });
  }
  function montarLetras(kb) {
    kb.innerHTML = `<p class="nota embN">Monte a palavra com estas letras</p><div class="embLs">${letras.map(l => `<button class="embL" data-l="${l}">${l}</button>`).join("")}</div>
      <div class="embBts"><button class="bt s" id="embMix">🔀 Misturar</button><button class="bt s" id="embDel" aria-label="Apagar">⌫</button><button class="bt s" id="embPula">Pular · −5 s</button></div>`;
    kb.querySelectorAll(".embL").forEach(b => b.addEventListener("click", () => { b.blur(); tecla(b.dataset.l); }));
    $("embMix").addEventListener("click", e => { e.currentTarget.blur(); if (!ativo) return; letras = misturar(letras.join("")); montarLetras(kb); marcar(); });
    $("embDel").addEventListener("click", e => { e.currentTarget.blur(); tecla("⌫"); });
    $("embPula").addEventListener("click", e => { e.currentTarget.blur(); if (!ativo || travado) return; travado = true; fimEm -= 5e3; const p = comAcento(G.alvos[0]); palavras.push({ p, ok: false }); aviso("Era " + p, 1100); setTimeout(() => { if (ativo && G && G.tipo === "emb") proxima(); }, 700); });
  }
  function conferir() {
    if (!ativo || travado || !G) return;
    const w = G.atual.join(""); // vale qualquer palavra que existe com essas letras
    if (!VALIDA.has(w)) { tremer(); G.atual = Array(G.L).fill(""); G.cur = 0; travado = true; setTimeout(() => { travado = false; if (ativo && G && G.tipo === "emb") desenharAtual(); }, 380); return; }
    travado = true; pontos++; palavras.push({ p: comAcento(w), ok: true });
    for (let c = 0; c < G.L; c++) {
      const q = $(`t0-0-${c}`); q.textContent = comAcento(w)[c]; q.className = "tl c";
      if (animOn() && q.animate) q.animate([{ transform: "translateY(0)" }, { transform: "translateY(-25%)", offset: .4 }, { transform: "translateY(0)" }], { duration: 380, delay: c * 45 });
    }
    Som.tocar("vitoria"); desenhar(); if (pontos >= 10) desbloquear("emb10");
    setTimeout(() => { if (ativo && restante() > 0 && G && G.tipo === "emb") proxima(); }, 750);
  }
  function acabar() {
    ativo = false; clearInterval(timer);
    if (!G || G.tipo !== "emb") return;
    G.fim = true; desenhar();
    const n = pontos;
    Pts.terminar("emb", n, palavras, { moedas: Math.floor(n / 2), titulo: "Tempo esgotado!", frase: `Você montou <b>${n}</b> palavra${n === 1 ? "" : "s"} em ${EMB_MIN} minutos.`, copiar: `Palavra Certa · Embaralhada 🔀\nMontei ${n} palavra${n === 1 ? "" : "s"} em ${EMB_MIN} minutos!\npalavra-certa.app.br` });
  }
  function parar() { ativo = false; clearInterval(timer); }
  return { comecar, desenhar, pode, preso: () => travado || !ativo, marcar, montarLetras, conferir, parar };
})();

// ================== Temas ==================
const Temas = (() => {
  let escolha = null, atual = null; // escolha: id do tema ou "surpresa"
  const achadas = id => (guardar.ler("temas", {})[id] || []).filter(w => TEMAS[id].palavras.includes(w));
  const doDia = () => { const ids = Object.keys(TEMAS); return TEMAS[ids[numeroDoDia() % ids.length]]; };
  function jogar(id) {
    const ids = Object.keys(TEMAS);
    escolha = id || escolha || "surpresa";
    atual = TEMAS[escolha] ? escolha : ids.filter(x => x !== atual)[Math.floor(Math.random() * (ids.length - (ids.includes(atual) ? 1 : 0)))];
    let vistas = guardar.ler("vistas:tema:" + atual, []);
    let livres = TEMAS[atual].palavras.filter(w => !vistas.includes(w));
    if (!livres.length) { guardar.salvar("vistas:tema:" + atual, []); livres = TEMAS[atual].palavras; }
    novoJogo("tema", "tema", [livres[Math.floor(Math.random() * livres.length)]], null, { sub: "Temas" });
    G.tema = atual; desenhar();
  }
  function desenhar() {
    if (!G || G.modo !== "tema") return;
    const x = G.tipo === "dia" ? doDia() : TEMAS[G.tema || atual];
    $("placar").innerHTML = `<div class="pl temaP"><span aria-hidden="true">${x.e}</span> ${esc(x.nome)}</div>`;
  }
  function registrar() {
    const w = G.alvos[0], id = G.tema;
    const v = guardar.ler("vistas:tema:" + id, []); guardar.salvar("vistas:tema:" + id, v.concat(w));
    if (G.venceu) {
      const t = guardar.ler("temas", {}), antes = achadas(id).length;
      t[id] = [...new Set((t[id] || []).concat(w))].sort(); guardar.salvar("temas", t);
      Moedas.somarDia("tema|" + hojeStr(), 1, "Acertou nos Temas");
      if (antes < TEMAS[id].palavras.length && achadas(id).length === TEMAS[id].palavras.length) { desbloquear("tema1"); Moedas.ganhar("temaTudo|" + id, 100, `Completou ${TEMAS[id].nome}`, true); }
    }
    Contador.jogo(); Sync.agendar();
  }
  function fim() {
    const id = G.tema, x = TEMAS[id], n = achadas(id).length, tot = x.palavras.length;
    abrirDlg(`<h2 id="dlgT">${G.venceu ? "Você acertou!" : "Não foi dessa vez"}</h2><p class="cd">A palavra era</p><div class="palavras">${quadroPalavra(comAcento(G.alvos[0]), G.venceu ? "ok" : "no")}</div>${dicaSignificado()}
      ${G.venceu ? `<p class="moedasFim">🪙 +1 moeda · saldo ${Moedas.saldo()}</p>` : ""}
      <p class="cd">${x.e} ${esc(x.nome)}: você já descobriu <b>${n} de ${tot}</b></p><div class="barra"><i style="width:${100 * n / tot}%"></i></div>${n < tot ? `<p class="cd"><small>Quem descobre todas ganha 🪙 100.</small></p>` : ""}
      <div class="col"><button class="bt" id="bDeNovo">Próxima palavra ⏎</button><button class="bt s" id="bMenu2">Voltar ao menu</button></div>`);
    $("bDeNovo").addEventListener("click", () => { fecharDlg(); jogar(); });
    $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
  }
  function desenharMenu() {
    const el = $("temasLista"); if (!el) return;
    el.innerHTML = Object.keys(TEMAS).map(id => { const x = TEMAS[id], n = achadas(id).length, tot = x.palavras.length; return `<button class="modo temaB" data-tema="${id}"><span class="tmE" aria-hidden="true">${x.e}</span><b>${esc(x.nome)}</b><span class="barra"><i style="width:${100 * n / tot}%"></i></span><small>${n} de ${tot} descobertas</small></button>`; }).join("")
      + `<button class="modo temaB largo" data-tema="surpresa"><span class="tmE" aria-hidden="true">🎲</span><span><b>Surpresa</b><small>O tema muda a cada palavra</small></span></button>`;
    el.querySelectorAll("[data-tema]").forEach(b => b.addEventListener("click", e => entrarModo("tema", b.dataset.tema, e)));
  }
  return { jogar, desenhar, desenharMenu, registrar, fim, doDia, achadas };
})();

// ================== Desafie um amigo: a palavra vai escondida no link ==================
const Desafio = (() => {
  let quem = "", atual = null; // atual: o desafio aberto, { w, nome, id, ok, n }
  const XOR = b => b.map((x, i) => x ^ (90 + i % 7));
  // só números e letras de a até f, e em "?d=": alguns aplicativos cortam o que vem depois do #
  const cod = (w, nome, id) => XOR([...new TextEncoder().encode(w + "|" + nome + "|" + id)]).map(x => x.toString(16).padStart(2, "0")).join("");
  const bytes = c => /^([0-9a-f]{2}){5,}$/.test(c) ? c.match(/../g).map(x => parseInt(x, 16)) : [...atob(c.replace(/-/g, "+").replace(/_/g, "/"))].map(x => x.charCodeAt(0));
  function ler(c) {
    try {
      const [w, nome, id] = new TextDecoder().decode(new Uint8Array(XOR(bytes(c)))).split("|");
      return /^[A-Z]{5,6}$/.test(w) && VALIDA.has(w) ? { w, nome: String(nome || "").slice(0, 14), id: /^[a-z0-9]{12}$/.test(id) ? id : "" } : null;
    } catch (e) { return null; }
  }

  // ---- aviso para quem mandou: o resultado de cada amigo fica em salas_v2/D_<id>/res/<aparelho> ----
  const DIAS = 30 * 864e5, caminho = id => `salas_v2/D_${id}`;
  const meus = () => guardar.ler("desafios", {}); // id -> { w, t, v: { aparelho: 1 } } (v = já avisei)
  const recentes = () => Object.entries(meus()).filter(([, d]) => Date.now() - d.t < DIAS).sort((a, b) => b[1].t - a[1].t).slice(0, 20);
  const ouvindo = {}, res = {}; let fila = [], falando = false;
  async function acompanhar() {
    try {
      if (!await Nuvem.pronto()) return;
      for (const [id] of recentes()) {
        if (ouvindo[id]) continue; ouvindo[id] = true;
        Nuvem.ouvir(caminho(id) + "/res", v => { res[id] = v || {}; novidades(id); }).catch(() => { ouvindo[id] = false; });
      }
    } catch (e) {}
  }
  function novidades(id) {
    const todos = meus(), d = todos[id]; if (!d) return;
    let espera = false; // quem ainda não disse o nome tem uns segundos para dizer, antes do aviso
    const novos = Object.entries(res[id]).filter(([k, r]) => { if (!r || !r.t || (d.v || {})[k]) return false; if (!r.nome && Math.abs(Date.now() - r.t) < 25e3) { espera = true; return false; } return true; });
    if (espera) setTimeout(() => novidades(id), 6e3);
    if (!novos.length) { if ($("dfLista")) listar(); return; }
    d.v = Object.assign({}, d.v); novos.forEach(([k]) => { d.v[k] = 1; }); guardar.salvar("desafios", todos); Sync.agendar();
    guardar.salvar("desafiosNovos", guardar.ler("desafiosNovos", []).concat(novos.map(([k, r]) => ({ id, k, w: d.w, nome: String(r.nome || "").slice(0, 14), ok: !!r.ok, n: r.n | 0 }))).slice(-20));
    desenharCartao(); novos.forEach(([, r]) => fila.push({ d, r })); falar(); if ($("dfLista")) listar();
  }
  // cartão no menu: fica até a pessoa tocar no ✕ ou em Desafiar de novo
  function desenharCartao() {
    const el = $("cartaoD"); if (!el) return;
    const l = guardar.ler("desafiosNovos", []); el.hidden = !l.length; if (!l.length) { el.innerHTML = ""; return; }
    const linha = x => `<p>${x.ok ? "✅" : "❌"} <b>${esc((res[x.id] && res[x.id][x.k] && String(res[x.id][x.k].nome || "").slice(0, 14)) || x.nome || "Seu amigo")}</b> ${x.ok ? `descobriu sua palavra <b>${esc(comAcento(x.w))}</b> em ${x.n}/6!` : `não descobriu sua palavra <b>${esc(comAcento(x.w))}</b>`}</p>`;
    el.innerHTML = `<button class="cdX" aria-label="Fechar o aviso">✕</button><h2>💌 Resultado do desafio</h2>${l.slice(-5).reverse().map(linha).join("")}${l.length > 5 ? `<p><small>e mais ${l.length - 5}</small></p>` : ""}<button class="bt zap cdDe">Desafiar de novo</button>`;
    const fechar = () => { guardar.salvar("desafiosNovos", null); desenharCartao(); };
    el.querySelector(".cdX").addEventListener("click", fechar);
    el.querySelector(".cdDe").addEventListener("click", () => { fechar(); criar(); });
  }
  // um aviso de cada vez, e só depois da abertura do jogo
  function falar() {
    if (falando || !fila.length) return; falando = true;
    const ir = () => {
      if ($("abertura") || document.visibilityState === "hidden") return setTimeout(ir, 700);
      const { d, r } = fila.shift(), nome = String(r.nome || "Seu amigo").slice(0, 14), w = comAcento(d.w);
      Som.tocar(r.ok ? "conquista" : "tecla");
      if (G) aviso(r.ok ? `💌 ${nome} descobriu sua palavra ${w} em ${r.n}/6!` : `💌 ${nome} não descobriu sua palavra ${w}!`, 4200); // no meio de uma partida: aviso rápido em cima. No menu, o cartão já mostra
      setTimeout(() => { falando = false; falar(); }, 5600);
    };
    ir();
  }
  function listar() {
    const el = $("dfLista"); if (!el) return;
    const l = recentes(); el.hidden = !l.length; if (!l.length) return;
    el.innerHTML = `<h3>Seus desafios</h3>` + l.slice(0, 8).map(([id, d]) => { const rs = Object.values(res[id] || {}).filter(r => r && r.t).sort((a, b) => a.t - b.t); return `<div class="dfL"><b>${esc(comAcento(d.w))}</b><span>${rs.length ? rs.map(r => `${r.ok ? "✅" : "❌"} ${esc(String(r.nome || "Seu amigo").slice(0, 14))}${r.ok ? ` ${r.n}/6` : ""}`).join("<br>") : "⏳ ninguém terminou ainda"}</span></div>`; }).join("");
  }
  // o amigo terminou: manda o resultado (vale só a primeira vez)
  async function mandarResultado(nome) {
    const a = atual; if (!a || !a.id || meus()[a.id]) return;
    try {
      if (!await Nuvem.pronto()) return;
      const onde = `${caminho(a.id)}/res/${MEU_ID}`, ja = await Nuvem.ler(onde);
      if (ja) { if (nome) await Nuvem.gravar(onde + "/nome", nome); return; }
      await Nuvem.gravar(onde, { nome: nome || nomeJogador() || "", ok: a.ok, n: a.n, t: Date.now() });
    } catch (e) {}
  }
  const zap = txt => "https://wa.me/?text=" + encodeURIComponent(txt);
  function criar() {
    abrirDlg(`<h2 id="dlgT">Desafie um amigo</h2><p class="cd">Escolha uma palavra de 5 letras. Seu amigo recebe um link e tenta descobrir.</p>
      <div class="desf"><label for="dfP">Palavra secreta</label><input id="dfP" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="EX.: PRAIA"><label for="dfN">Seu nome</label><input id="dfN" maxlength="14" autocomplete="off" value="${esc(nomeJogador())}" placeholder="Jogador"></div>
      <p class="cd" id="dfNota" aria-live="polite"></p><div class="col" id="dfBts"><button class="bt" id="dfOk">Criar o link</button><button class="bt s" id="dfSort">🎲 Sortear uma palavra</button></div><div id="dfLista" hidden></div>`);
    listar(); acompanhar();
    $("dfSort").addEventListener("click", () => { $("dfP").value = comAcento(BOAS[Math.floor(Math.random() * BOAS.length)]); $("dfNota").textContent = ""; });
    const ok = () => {
      const w = tirarAcento($("dfP").value.trim()), nome = $("dfN").value.trim().replace(/\|/g, "").slice(0, 14);
      if (!/^[A-Z]{5}$/.test(w)) { $("dfNota").textContent = "A palavra precisa ter 5 letras."; return; }
      if (!VALIDA.has(w)) { $("dfNota").textContent = "Essa palavra não está na lista do jogo. Tente outra."; return; }
      if (nome && !nomeJogador()) guardar.salvar("nome", nome);
      const id = Array.from({ length: 12 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
      const todos = Object.fromEntries(recentes()); todos[id] = { w, t: Date.now() }; guardar.salvar("desafios", todos); Sync.agendar(); acompanhar(); listar();
      const url = "https://palavra-certa.app.br/?d=" + cod(w, nome, id), txt = `${nome ? nome + " te desafiou" : "Você foi desafiado"} no Palavra Certa! 🟩🟨 Será que você descobre a palavra? ${url}`;
      $("dfBts").innerHTML = `<p class="cd">Link pronto! A palavra é <b>${esc(comAcento(w))}</b>Quando a pessoa terminar, o jogo te avisa 💌</p><a class="bt zap" id="dfZap" href="${esc(zap(txt))}" target="_blank" rel="noopener">Mandar no WhatsApp</a>${navigator.share ? `<button class="bt s" id="dfShare">Mandar por outro app</button>` : ""}<button class="bt s" id="dfCopia">Copiar o link</button><button class="bt s" id="dfOutra">Fazer outro desafio</button>`;
      $("dfNota").textContent = ""; $("dlgC").querySelector(".desf").hidden = true;
      if ($("dfShare")) $("dfShare").addEventListener("click", () => navigator.share({ text: txt }).catch(() => {}));
      $("dfCopia").addEventListener("click", async () => { try { await navigator.clipboard.writeText(url); aviso("Link copiado"); } catch (e) { $("dfNota").textContent = url; } });
      $("dfOutra").addEventListener("click", criar);
    };
    $("dfOk").addEventListener("click", ok);
    for (const id of ["dfP", "dfN"]) $(id).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ok(); } });
  }
  // abriu um link de desafio: cai direto no jogo, sem nenhuma janela na frente, mesmo quem nunca jogou
  function receber() {
    const m = /[?&]d=([\w-]+)/.exec(location.search) || /#(?:desafio|d)=([\w-]+)/.exec(location.hash);
    let d = null, chutes = null;
    if (m) {
      try { history.replaceState(history.state, "", location.pathname + location.search.replace(/([?&])d=[\w-]+&?/, "$1").replace(/[?&]$/, "") + (/^#(desafio|d)=/.test(location.hash) ? "" : location.hash)); } catch (e) {}
      d = ler(m[1]);
      if (!d) {
        setTimeout(() => { abrirDlg(`<h2 id="dlgT">O link veio cortado</h2><p class="cd">Peça para a pessoa copiar e mandar o desafio de novo.</p><div class="col"><button class="bt" id="dfVai">Jogar enquanto isso</button></div>`); $("dfVai").addEventListener("click", fecharDlg); }, 0);
        return false;
      }
    } else if (!G) { // a página recarregou no meio do desafio: continua
      try { const s = JSON.parse(sessionStorage.getItem("pc2:desafio") || "null"); if (s && VALIDA.has(s.w)) { d = s; chutes = (s.chutes || []).filter(c => c.length === s.w.length); } } catch (e) {}
    }
    if (!d) return false;
    if (G && G.tipo === "online") { aviso("Saia da sala para abrir o desafio", 2600); return false; }
    fecharDlg(); if (G) voltarMenu();
    guardar.salvar("visita", guardar.ler("visita", 0) || Date.now());
    atual = { w: d.w, nome: d.nome, id: d.id || "" }; quem = d.nome;
    novoJogo("desafio", "desafio", [d.w], chutes ? { chutes } : null, { sub: quem ? "Desafio de " + quem : "Desafio" });
    salvar();
    return true;
  }
  function salvar() { try { if (atual && G && G.tipo === "desafio" && !G.fim) sessionStorage.setItem("pc2:desafio", JSON.stringify(Object.assign({ chutes: G.chutes }, atual))); else sessionStorage.removeItem("pc2:desafio"); } catch (e) {} }
  function desenhar() {
    if (!G || G.tipo !== "desafio") return;
    $("placar").innerHTML = `<div class="pl temaP"><span aria-hidden="true">💌</span> ${quem ? esc(quem) + " te desafiou!" : "Você foi desafiado!"}</div><span class="nota plN dfCores"><i class="c"></i> lugar certo <i class="p"></i> outro lugar <i class="a"></i> não tem</span>`;
  }
  function terminou() { atual.ok = G.venceu; atual.n = G.chutes.length; salvar(); mandarResultado(); Contador.jogo(); }
  function fim() {
    const g = textoCompartilhar().split("\n\n").slice(1).join("\n"), n = G.chutes.length;
    const txt = (G.venceu ? `Descobri a palavra${quem ? " de " + quem : ""} em ${n}/6! 😎` : `A palavra${quem ? " de " + quem : ""} me venceu 😅`) + `\n${g}\nhttps://palavra-certa.app.br`;
    abrirDlg(`<h2 id="dlgT">${G.venceu ? "Desafio vencido! 🏆" : "Não foi dessa vez"}</h2><p class="cd">A palavra${quem ? " de " + esc(quem) : ""} era</p><div class="palavras">${quadroPalavra(comAcento(G.alvos[0]), G.venceu ? "ok" : "no")}</div>${dicaSignificado()}
      ${atual && atual.id && quem && !meus()[atual.id] ? nomeJogador() ? `<p class="cd">${esc(quem)} vai receber o aviso do seu resultado 💌</p>` : `<div class="nomeRk" id="dfQuem"><label for="dfMeu">Seu nome, para ${esc(quem)} saber que foi você</label><div class="linhaNome"><input id="dfMeu" maxlength="14" placeholder="Seu nome" autocomplete="off"><button class="bt s" id="dfDizer">Enviar</button></div></div>` : ""}
      <div class="col"><button class="bt" id="dfVolta">Desafiar de volta</button><a class="bt s" href="${esc(zap(txt))}" target="_blank" rel="noopener">Mandar o resultado no WhatsApp</a><button class="bt s" id="bMenu2">Ver os outros modos</button></div>`);
    $("dfVolta").addEventListener("click", criar);
    if ($("dfDizer")) $("dfDizer").addEventListener("click", () => {
      const nome = $("dfMeu").value.trim().slice(0, 14); if (!nome) return aviso("Digite seu nome");
      guardar.salvar("nome", nome); mandarResultado(nome); $("dfQuem").innerHTML = `<p class="cd">Enviado! ${esc(quem)} vai ver seu resultado 💌</p>`;
    });
    $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
  }
  addEventListener("hashchange", receber);
  // saiu do desafio pelo botão de voltar: não reabre sozinho depois
  const largar = () => { atual = null; try { sessionStorage.removeItem("pc2:desafio"); } catch (e) {} };
  return { criar, receber, fim, desenhar, salvar, terminou, acompanhar, desenharCartao, largar };
})();

// ================== Sincronizar aparelhos ==================
// Um código de 12 letras guarda estatísticas, conquistas e histórico no Firebase (sync/<código>).
// Quem tem o código vê e muda esses dados, então ele funciona como uma senha.
const Sync = (() => {
  const ALF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const MODOS_ST = ["solo", "dueto", "quarteto"];
  const conf = () => guardar.ler("sync", null);
  // texto padrão de um valor, para comparar: ignora vazios e a ordem das chaves (o Firebase apaga vazios e pode trocar lista por objeto)
  function txt(v) {
    if (v === null || v === undefined) return "";
    if (typeof v !== "object") return JSON.stringify(v);
    const ks = Object.keys(v).sort().map(k => [k, txt(v[k])]).filter(x => x[1]);
    return ks.length ? "{" + ks.map(([k, x]) => JSON.stringify(k) + ":" + x).join(",") + "}" : "";
  }
  const lista = v => Array.isArray(v) ? v : Object.assign([], v || {});
  // escolhe um dos dois pela nota; no empate a escolha é sempre a mesma em qualquer aparelho (senão um ficaria trocando o do outro)
  function maior(x, y, nota) { if (!x || !y) return x || y || null; const a = nota(x), b = nota(y); return a !== b ? (a > b ? x : y) : txt(x) >= txt(y) ? x : y; }
  const semDup = l => { const v = new Map(); l.forEach(h => { if (!h) return; const k = h.t + "|" + h.m; v.set(k, maior(v.get(k), h, () => 0)); }); return [...v.values()].sort((a, b) => b.t - a.t || (a.m < b.m ? -1 : 1)); };
  // preferências que acompanham a pessoa: vale a mudança mais recente
  const PREFS = ["visual", "nome", "tema", "dificil"];
  function prefsLocais() {
    const reg = guardar.ler("prefs", {}), r = {}; let mudou = false;
    for (const k of PREFS) {
      const v = k === "nome" ? nomeJogador() : guardar.ler(k, null); if (v === null || v === "") continue;
      if (!reg[k]) { reg[k] = { x: txt(v), t: 1 }; mudou = true; } else if (reg[k].x !== txt(v)) { reg[k] = { x: txt(v), t: Date.now() }; mudou = true; }
      r[k] = { v, t: reg[k].t };
    }
    if (mudou) guardar.salvar("prefs", reg);
    return r;
  }
  const prefsDe = p => p.prefs || Object.fromEntries(["visual", "nome"].filter(k => p[k]).map(k => [k, { v: p[k], t: 1 }])); // versões antigas só tinham estes dois
  const notaPref = p => p.t * 100 + (p.v && typeof p.v === "object" ? Object.values(p.v).filter(x => typeof x === "string" && !/:(padrao|nenhum)$/.test(x)).length : 0);
  // palavra do dia: a mais nova; no mesmo dia, a terminada; senão, a que tem mais palpites
  const notaDia = d => [d.dia || "", d.fim ? 1 : 0, String(lista(d.chutes).length).padStart(2, "0")].join("|");
  function pacoteLocal() {
    const stats = {}; MODOS_ST.forEach(m => stats[m] = statsDe(m));
    return {
      v: 1, t: Date.now(), stats,
      relogio: { recorde: guardar.ler("recorde:relogio", 0), stats: guardar.ler("stats:relogio", { jogos: 0, total: 0 }) },
      rel10s: { recorde: guardar.ler("recorde:rel10s", 0), stats: guardar.ler("stats:rel10s", { jogos: 0, total: 0 }) },
      desafios: guardar.ler("desafios", {}),
      extras: { seis: statsDe("seis"), tema: statsDe("tema"), dtema: guardar.ler("dia:tema", null), temas: guardar.ler("temas", {}), sobrev: Pts.ler("sobrev"), emb: Pts.ler("emb") },
      conquistas: guardar.ler("conquistas", {}),
      historico: guardar.ler("historico", []).slice(0, 150),
      diaSeq: guardar.ler("diaSeq", null),
      carteira: guardar.ler("carteira", null),
      visual: guardar.ler("visual", null),
      medalhas: guardar.ler("medalhas", {}),
      nome: nomeJogador(),
      prefs: prefsLocais(),
      dias: Object.fromEntries(MODOS_ST.map(m => [m, guardar.ler("dia:" + m, null)]).filter(x => x[1]))
    };
  }
  function mesclar(a, b) {
    a = a || {}; b = b || {};
    const r = { v: 1, t: Date.now(), stats: {}, relogio: {}, conquistas: {}, prefs: {}, dias: {} }, jogos = x => x.jogos || 0;
    for (const m of MODOS_ST) r.stats[m] = maior((a.stats || {})[m], (b.stats || {})[m], jogos) || { jogos: 0 };
    for (const k of ["relogio", "rel10s"]) {
      const x = a[k] || {}, y = b[k] || {}, zero = { jogos: 0, total: 0 };
      r[k] = { recorde: Math.max(x.recorde || 0, y.recorde || 0), stats: maior(x.stats || zero, y.stats || zero, jogos) };
    }
    r.desafios = {};
    for (const src of [a.desafios || {}, b.desafios || {}]) for (const id in src) { const o = r.desafios[id]; r.desafios[id] = { w: src[id].w, t: src[id].t, v: Object.assign({}, o && o.v, src[id].v) }; }
    r.desafios = Object.fromEntries(Object.entries(r.desafios).sort((x, y) => y[1].t - x[1].t || (x[0] < y[0] ? -1 : 1)).slice(0, 20));
    const xa = a.extras || {}, xb = b.extras || {}, x = r.extras = {};
    for (const k of ["seis", "tema"]) x[k] = maior(xa[k], xb[k], jogos) || { jogos: 0 };
    for (const k of ["sobrev", "emb"]) { const p = xa[k] || {}, q = xb[k] || {}; x[k] = { recorde: Math.max(p.recorde || 0, q.recorde || 0), jogos: Math.max(p.jogos || 0, q.jogos || 0) }; }
    x.dtema = maior(xa.dtema, xb.dtema, notaDia) || null;
    x.temas = {}; for (const id of new Set([...Object.keys(xa.temas || {}), ...Object.keys(xb.temas || {})])) x.temas[id] = [...new Set([...lista((xa.temas || {})[id]), ...lista((xb.temas || {})[id])])].sort();
    for (const src of [b.conquistas || {}, a.conquistas || {}]) for (const k in src) r.conquistas[k] = r.conquistas[k] ? Math.min(r.conquistas[k], src[k]) : src[k];
    r.historico = semDup([...lista(a.historico), ...lista(b.historico)]).slice(0, 150);
    // sequência do dia: vale a mais recente (e a maior, se for do mesmo dia); recorde é o maior dos dois
    const da = a.diaSeq || null, db = b.diaSeq || null;
    if (da || db) {
      const x = da || db, y = db || da;
      const melhor = (x.ultimo || "") > (y.ultimo || "") ? x : (y.ultimo || "") > (x.ultimo || "") ? y : ((x.atual || 0) >= (y.atual || 0) ? x : y);
      r.diaSeq = { atual: melhor.atual || 0, ultimo: melhor.ultimo || null, melhor: Math.max(x.melhor || 0, y.melhor || 0) };
    }
    r.medalhas = Object.assign({}, a.medalhas || {}); for (const k in b.medalhas || {}) r.medalhas[k] = maior(r.medalhas[k], b.medalhas[k], () => 0);
    if (a.carteira || b.carteira) r.carteira = Moedas.juntar(a.carteira, b.carteira);
    const pa = prefsDe(a), pb = prefsDe(b);
    for (const k of PREFS) { const x = maior(pa[k], pb[k], notaPref); if (x) r.prefs[k] = x; }
    for (const m of MODOS_ST) { const x = maior((a.dias || {})[m], (b.dias || {})[m], notaDia); if (x) r.dias[m] = x; }
    r.nome = (r.prefs.nome || {}).v || ""; r.visual = (r.prefs.visual || {}).v || null; // para as versões antigas
    return r;
  }
  function aplicar(p) {
    for (const m of MODOS_ST) if (p.stats && p.stats[m]) guardar.salvar("stats:" + m, Object.assign({ dist: [] }, p.stats[m], { dist: lista(p.stats[m].dist) }));
    for (const k of ["relogio", "rel10s"]) if (p[k]) { guardar.salvar("recorde:" + k, p[k].recorde || 0); if (p[k].stats) guardar.salvar("stats:" + k, p[k].stats); }
    if (p.desafios) { const antes = Object.keys(guardar.ler("desafios", {})).length; guardar.salvar("desafios", p.desafios); if (Object.keys(p.desafios).length !== antes) Desafio.acompanhar(); }
    if (p.extras) {
      for (const k of ["seis", "tema"]) if (p.extras[k]) guardar.salvar("stats:" + k, Object.assign({ vitorias: 0, seq: 0, melhor: 0, dist: [] }, p.extras[k], { dist: lista(p.extras[k].dist) }));
      for (const k of ["sobrev", "emb"]) if (p.extras[k]) guardar.salvar("pts:" + k, p.extras[k]);
      guardar.salvar("temas", p.extras.temas || {});
    }
    guardar.salvar("conquistas", p.conquistas || {});
    guardar.salvar("historico", semDup([...guardar.ler("historico", []), ...(p.historico || [])]).slice(0, 300));
    if (p.diaSeq) guardar.salvar("diaSeq", p.diaSeq);
    if (p.medalhas) guardar.salvar("medalhas", p.medalhas);
    if (p.carteira) { guardar.salvar("carteira", p.carteira); if ($("saldo")) $("saldo").textContent = Moedas.saldo(); }
    const reg = guardar.ler("prefs", {}), mudou = [];
    for (const k of PREFS) {
      const x = (p.prefs || {})[k]; if (!x) continue;
      if (txt(guardar.ler(k, null)) !== txt(x.v)) { guardar.salvar(k, x.v); mudou.push(k); }
      reg[k] = { x: txt(x.v), t: x.t };
    }
    guardar.salvar("prefs", reg);
    if (mudou.includes("tema")) aplicarTema();
    if (mudou.includes("visual")) Visual.aplicar();
    for (const m of MODOS_DIA) {
      const d = m === "tema" ? (p.extras || {}).dtema : (p.dias || {})[m]; if (!d || d.dia !== hojeStr()) continue;
      const novo = { dia: d.dia, chutes: lista(d.chutes), fim: !!d.fim, venceu: !!d.venceu, inicio: d.inicio || null };
      if (txt(novo) !== txt(guardar.ler("dia:" + m, null))) guardar.salvar("dia:" + m, novo);
      // a mesma palavra do dia está aberta aqui e andou no outro aparelho: continua de lá
      if (G && G.tipo === "dia" && G.modo === m && G.dia === d.dia && !G.fim && !animando && notaDia(novo) > notaDia({ dia: G.dia, chutes: G.chutes })) {
        jogar(m, "dia"); aviso(novo.fim ? "Você terminou esta no outro aparelho" : "Continuando do outro aparelho", 2600);
      }
    }
  }
  // Sincronização ao vivo: escuta o caminho na nuvem, junta com o que tem aqui e grava só as partes que mudaram
  function motor(aoGravar) {
    let caminho = null, parar = null, remoto, tinha = false, timer = null, grava = 0, minuto = 0;
    const partes = (m, r) => Object.fromEntries(Object.keys(m).filter(k => k !== "t" && k !== "v" && txt(m[k]) !== txt((r || {})[k])).map(k => [k, txt(m[k]) ? m[k] : null]));
    function juntar() {
      const aqui = mesclar(pacoteLocal(), null), m = mesclar(aqui, remoto);
      if (Object.keys(partes(m, aqui)).length) { aplicar(m); if (!G) atualizarMenu(); if (typeof Loja !== "undefined") Loja.atualizar(); }
      return partes(m, remoto);
    }
    async function enviar() {
      clearTimeout(timer); timer = null;
      if (!caminho || remoto === undefined) return false;
      const c = caminho, p = juntar();
      if (Object.keys(p).length) { await Nuvem.atualizar(c, Object.assign({ v: 1, t: Date.now() }, limpo(p))); if (aoGravar && c === caminho) aoGravar(true); }
      else if (aoGravar) aoGravar(false);
      return true;
    }
    const depois = ms => { clearTimeout(timer); timer = setTimeout(() => enviar().catch(() => {}), ms); };
    function chegou(v) {
      if (v === null && tinha) return; // apagaram os dados da conta: não escreve de novo por conta própria
      tinha = tinha || v !== null; remoto = v;
      if (!Object.keys(juntar()).length) { if (aoGravar) aoGravar(false); return; }
      // trava de segurança: no máximo 20 gravações automáticas por minuto
      const min = Math.floor(Date.now() / 6e4); if (min !== minuto) { minuto = min; grava = 0; }
      if (++grava <= 20) depois(1500);
    }
    return {
      async ligar(c) {
        if (caminho === c && parar) return;
        this.desligar(); caminho = c;
        const p = await Nuvem.ouvir(c, v => { if (caminho === c) chegou(v); });
        if (caminho === c) parar = p; else p();
      },
      desligar() { clearTimeout(timer); timer = null; if (parar) parar(); parar = null; caminho = null; remoto = undefined; tinha = false; },
      agendar() { if (caminho) depois(1200); },
      descarregar() { if (timer) enviar().catch(() => {}); },
      async agora() { for (let i = 0; i < 40 && caminho && remoto === undefined; i++) await new Promise(r => setTimeout(r, 200)); return enviar(); }
    };
  }
  // o Firebase não aceita "undefined": passa pelo JSON
  const limpo = v => JSON.parse(JSON.stringify(v));
  const cod = motor(() => { const c = conf(); if (c) guardar.salvar("sync", { codigo: c.codigo, t: Date.now() }); });
  async function sincronizar() {
    const c = conf(); if (!c) { cod.desligar(); return false; }
    try { if (!await Nuvem.pronto()) return false; await cod.ligar("sync/" + c.codigo); return await cod.agora(); } catch (e) { return false; }
  }
  function agendar() { if (typeof Conta !== "undefined") Conta.agendar(); if (conf()) cod.agendar(); }
  // saindo do jogo: manda na hora o que estava esperando; voltando: confere
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") { cod.descarregar(); if (typeof Conta !== "undefined") Conta.descarregar(); }
    else agendar();
  });
  const fmt = c => c.match(/.{1,4}/g).join("-");
  function novoCodigo() {
    const a = new Uint32Array(12);
    (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => a[i] = Math.random() * 1e9);
    return Array.from(a, x => ALF[x % 32]).join("");
  }
  async function painel(el) {
    if (!el) return;
    if (!await Nuvem.pronto()) { el.innerHTML = `<p class="cd esq">A sincronização funciona no site <b>palavra-certa.app.br</b> e no app.</p>`; return; }
    if (!el.isConnected) return;
    const c = conf();
    if (c) {
      el.innerHTML = `<p class="cd esq">Este aparelho está sincronizado. Para jogar em outro aparelho com os mesmos dados, use este código lá:</p>
      <div class="codigoSync">${fmt(c.codigo)}</div>
      <p class="cd">${c.t ? "Última sincronização: " + new Date(c.t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""}</p>
      <p class="cd esq"><small>Guarde o código como uma senha: quem tiver ele vê e muda seus dados do jogo.</small></p>
      <div class="col"><button class="bt s" id="syCopiar">Copiar código</button><button class="bt s" id="syAgora">Sincronizar agora</button><button class="bt s" id="sySair">Desligar neste aparelho</button></div>`;
      el.querySelector("#syCopiar").addEventListener("click", async () => { try { await navigator.clipboard.writeText(fmt(c.codigo)); aviso("Código copiado"); } catch (e) { aviso(fmt(c.codigo), 4000); } });
      el.querySelector("#syAgora").addEventListener("click", async () => { aviso(await sincronizar() ? "Sincronizado!" : "Não deu para sincronizar agora"); painel(el); });
      el.querySelector("#sySair").addEventListener("click", () => { guardar.salvar("sync", null); cod.desligar(); aviso("Sincronização desligada neste aparelho"); painel(el); });
    } else {
      el.innerHTML = `<p class="cd esq">Jogue no celular e no PC com as mesmas estatísticas, conquistas e histórico.</p>
      <div class="bts"><button class="bt s" id="syCriar">Criar código</button></div>
      <div class="linhaNome"><input id="syCod" maxlength="16" placeholder="Já tenho um código" autocomplete="off" autocapitalize="characters"><button class="bt s" id="syUsar">Usar</button></div>
      <p class="cd" id="syNota"></p>`;
      const nota = t => { el.querySelector("#syNota").textContent = t; };
      el.querySelector("#syCriar").addEventListener("click", async () => {
        nota("Criando…");
        guardar.salvar("sync", { codigo: novoCodigo() });
        if (await sincronizar()) { aviso("Código criado!"); painel(el); }
        else { guardar.salvar("sync", null); nota("Não deu para criar agora. Confira a internet."); }
      });
      el.querySelector("#syUsar").addEventListener("click", async () => {
        const cod = el.querySelector("#syCod").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (cod.length !== 12) return nota("O código tem 12 letras e números.");
        nota("Procurando…");
        let existe = null;
        try { existe = await Nuvem.ler("sync/" + cod); } catch (e) { return nota("Não deu para conectar. Confira a internet."); }
        if (!existe) return nota("Código não encontrado.");
        guardar.salvar("sync", { codigo: cod });
        if (await sincronizar()) { aviso("Aparelhos sincronizados!"); painel(el); }
        else nota("Não deu para sincronizar agora.");
      });
    }
  }
  return { agendar, sincronizar, painel, pacoteLocal, mesclar, aplicar, motor };
})();

// ================== Conta (opcional) ==================
// Login com Google ou e-mail (Firebase Authentication). O progresso fica em usuarios/<uid>/dados.
// No app de Windows o Google não deixa entrar dentro do app: abrimos o site no navegador,
// a pessoa entra lá e o site devolve o login para o app por um código de uso único (vinculos/<código>).
const Conta = (() => {
  let usuario = null, admin = false, iniciou = false, pararVinculo = null, pararPresentes = null;
  const noApp = /Electron/i.test(navigator.userAgent);
  const ERROS = {
    "auth/invalid-email": "E-mail inválido.",
    "auth/missing-email": "Digite o e-mail.",
    "auth/missing-password": "Digite a senha.",
    "auth/weak-password": "A senha precisa ter pelo menos 6 letras ou números.",
    "auth/email-already-in-use": "Já existe conta com esse e-mail. Toque em Entrar.",
    "auth/invalid-credential": "E-mail ou senha errados.",
    "auth/invalid-login-credentials": "E-mail ou senha errados.",
    "auth/wrong-password": "E-mail ou senha errados.",
    "auth/user-not-found": "Não achei conta com esse e-mail.",
    "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo.",
    "auth/network-request-failed": "Sem internet. Confira a conexão.",
    "auth/popup-closed-by-user": "A janela do Google foi fechada antes de terminar.",
    "auth/cancelled-popup-request": "A janela do Google foi fechada antes de terminar.",
    "auth/account-exists-with-different-credential": "Esse e-mail já tem conta com outra forma de entrar.",
    "auth/requires-recent-login": "Por segurança, saia e entre de novo na conta, depois repita."
  };
  const msgErro = e => ERROS[e && e.code] || "Não deu certo agora. Tente de novo.";
  const id = () => usuario ? "u_" + usuario.uid : null;
  const ehAdmin = () => !!(usuario && admin);
  const nomeConta = () => usuario ? (usuario.displayName || (usuario.email || "").split("@")[0] || "Jogador") : "";
  const quando = t => new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  function codigo(n) {
    const ALF = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", a = new Uint32Array(n);
    crypto.getRandomValues(a); return Array.from(a, x => ALF[x % ALF.length]).join("");
  }
  function googleProv() { const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return p; }

  const vivo = Sync.motor(gravou => {
    guardar.salvar("conta:sinc", Date.now());
    const e = $("cQuando"); if (e) e.textContent = "✓ Tudo em dia · " + quando(Date.now());
    if (!gravou || !usuario) return;
    Nuvem.atualizar("usuarios/" + usuario.uid + "/perfil", { nome: nomeJogador() || nomeConta().slice(0, 14), visto: Date.now() }).catch(() => {});
    Mural.publicar();
  });
  async function sincronizar() {
    if (!usuario) return false;
    try { await vivo.ligar("usuarios/" + usuario.uid + "/dados"); return await vivo.agora(); } catch (e) { return false; }
  }
  const agendar = () => vivo.agendar(), descarregar = () => vivo.descarregar();

  async function iniciar() {
    if (iniciou) return; iniciou = true;
    if (!await Nuvem.pronto()) return;
    let auth; try { auth = await Nuvem.auth(); } catch (e) { return; }
    let primeiraVez = true;
    auth.onAuthStateChanged(async u => {
      const era = usuario;
      usuario = u; admin = false;
      if (!u) vivo.desligar();
      if (primeiraVez) { primeiraVez = false; if (!u) convidar(); }
      if (u && !era && $("cDepois")) { fecharDlg(); } // entrou pelo convite: fecha e segue o jogo
      if (u) {
        try { admin = (await Nuvem.ler("admins/" + u.uid)) === true; } catch (e) {}
        // presente de 1.000 moedas para a conta de admin (uma vez só; a chave impede repetir)
        if (admin) setTimeout(() => {
          // cada presente tem sua chave: entra uma vez só, mesmo abrindo em vários aparelhos
          Moedas.ganhar("adm|presente|2026-12-17", 1000, "Presente do criador 🎁");
          setTimeout(() => Moedas.ganhar("adm|presente|2026-12-17b", 2000, "Presente do criador 🎁"), 2200);
        }, 2500);
        await sincronizar();
        // só usa o nome do Google se a pessoa ainda não escolheu nenhum, em nenhum aparelho
        if (!nomeJogador() && nomeConta()) { guardar.salvar("nome", nomeConta().split(" ")[0].slice(0, 14)); agendar(); }
        if (usuario) Nuvem.atualizar("usuarios/" + u.uid + "/perfil", { nome: nomeJogador() || nomeConta().slice(0, 14), visto: Date.now() }).catch(() => {});
      }
      Medalhas.verificar();
      Camp.desenharMenu(); Camp.premios();
      ouvirPresentes();
      desenharMenu();
      if ($("contaArea")) painel($("contaArea"));
    });
    try { await auth.getRedirectResult(); } catch (e) {}
    const v = /#vincular=([A-Za-z0-9]{20})/.exec(location.hash);
    if (v && !noApp) setTimeout(() => telaVincular(v[1]), 700);
  }

  // Moedas que o criador manda pelo painel (presentes/<uid>/<chave>); cada chave entra uma vez só
  async function ouvirPresentes() {
    if (pararPresentes) { pararPresentes(); pararPresentes = null; }
    if (!usuario) return;
    try {
      pararPresentes = await Nuvem.ouvir("presentes/" + usuario.uid, v => {
        let total = 0, tirado = 0, msg = "", msgT = "";
        for (const [k, p] of Object.entries(v || {})) {
          if (!p || !p.v || !isFinite(p.v)) continue;
          const val = Math.round(p.v);
          const ganho = Moedas.ganhar("pres|" + k, val, val > 0 ? (p.msg ? "🎁 " + String(p.msg).slice(0, 60) : "Presente do criador 🎁") : (p.msg ? "Ajuste: " + String(p.msg).slice(0, 60) : "Ajuste do criador"), true);
          if (ganho > 0) { total += ganho; msg = p.msg || msg; }
          if (ganho < 0) { tirado += -ganho; msgT = p.msg || msgT; }
        }
        if (total) setTimeout(() => { Som.tocar("conquista"); confete(140); aviso(`🎁 Você ganhou 🪙 ${total} moedas${msg ? ": " + String(msg).slice(0, 60) : " do criador!"}`, 4200, "conq"); }, 800);
        if (tirado) setTimeout(() => aviso(`🪙 −${tirado} moedas · ajuste do criador${msgT ? ": " + String(msgT).slice(0, 60) : ""}`, 4200), 900);
      });
    } catch (e) {}
  }

  function desenharMenu() {
    const el = $("contaLinha"); if (!el) return;
    el.hidden = false;
    el.innerHTML = usuario
      ? `👤 ${esc(nomeConta())}${ehAdmin() ? " 👑" : ""} · <button class="lk" id="cLnk">Sua conta</button>${ehAdmin() ? ` · <a href="${SITE}admin.html" target="_blank" rel="noopener">Painel</a>` : ""}`
      : `👤 <button class="lk" id="cLnk">Entrar ou criar conta</button><br><small>para guardar seu progresso no celular e no PC</small>`;
    $("cLnk").addEventListener("click", abrir);
  }
  function abrir() { abrirDlg(`<h2 id="dlgT">Sua conta</h2><div id="contaArea"></div>`); painel($("contaArea")); }

  // Convite na primeira vez que a pessoa abre o jogo (uma vez por aparelho). Continua opcional.
  async function convidar() {
    if (guardar.ler("conta:convite", 0) || /#vincular=/.test(location.hash)) return;
    const pausa = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 40 && $("abertura"); i++) await pausa(150); // espera a animação de abertura
    await pausa(500);
    if (usuario || G || !$("ov").hidden) return; // já entrou, já está jogando ou tem outra janela aberta
    guardar.salvar("conta:convite", Date.now());
    abrirDlg(`<h2 id="dlgT">Bem-vindo ao Palavra Certa!</h2><p class="cd">Crie sua conta para guardar seu progresso e jogar no celular e no PC com as mesmas estatísticas e conquistas. É grátis.</p><div id="contaArea"></div><div class="col"><button class="bt s" id="cDepois">Agora não, jogar sem conta</button></div>`);
    await painel($("contaArea"));
    const intro = $("contaArea") && $("contaArea").querySelector(".intro"); if (intro) intro.remove();
    if (!$("cDepois")) return;
    $("cDepois").addEventListener("click", () => { fecharDlg(); aviso("Se mudar de ideia, a conta fica no fim do menu", 2600); });
  }

  async function entrarGoogle(nota) {
    if (noApp) return vincularApp(nota);
    const auth = await Nuvem.auth();
    try { await auth.signInWithPopup(googleProv()); aviso("Bem-vindo!"); }
    catch (e) {
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(e.code || "")) {
        try { await auth.signInWithRedirect(googleProv()); } catch (e2) { nota(msgErro(e2)); }
      } else nota(msgErro(e));
    }
  }

  // App de Windows: abre o site no navegador e espera o login voltar
  async function vincularApp(nota) {
    if (pararVinculo) pararVinculo();
    const k = codigo(20), caminho = "vinculos/" + k;
    nota("Abrimos o navegador. Entre com o Google lá; o app entra sozinho em seguida.");
    window.open("https://palavra-certa.app.br/#vincular=" + k, "_blank");
    let parar = () => {}, tempo = 0;
    const fim = () => { parar(); clearTimeout(tempo); pararVinculo = null; Nuvem.apagar(caminho).catch(() => {}); };
    pararVinculo = fim;
    tempo = setTimeout(fim, 10 * 60 * 1000);
    parar = await Nuvem.ouvir(caminho, async v => {
      if (!v || !v.token) return;
      fim();
      try {
        await (await Nuvem.auth()).signInWithCredential(firebase.auth.GoogleAuthProvider.credential(v.token));
        aviso("Bem-vindo!");
      } catch (e) { nota(msgErro(e)); }
    });
  }

  // Site aberto pelo app: a pessoa entra aqui e o login vai para o app
  function telaVincular(k) {
    abrirDlg(`<h2 id="dlgT">Entrar no app de Windows</h2><p class="cd esq">Entre com o Google aqui. Depois é só voltar para o app: ele entra sozinho na mesma conta.</p><div class="col"><button class="bt" id="vGoogle">Entrar com Google</button></div><p class="cd" id="vNota"></p>`);
    const nota = t => { if ($("vNota")) $("vNota").textContent = t; };
    $("vGoogle").addEventListener("click", async () => {
      try {
        const auth = await Nuvem.auth();
        const r = await auth.signInWithPopup(googleProv());
        const token = r.credential && r.credential.idToken;
        if (!token) return nota("Não deu para pegar o login. Tente de novo.");
        await Nuvem.gravar("vinculos/" + k, { token, t: Date.now() });
        history.replaceState(null, "", location.pathname);
        $("dlgC").innerHTML = `<h2 id="dlgT">Pronto!</h2><p class="cd">Pode voltar para o app de Windows. Ele já está entrando na sua conta.</p><div class="col"><button class="bt s" id="vFechar">Fechar</button></div>`;
        $("vFechar").addEventListener("click", fecharDlg);
      } catch (e) { nota(msgErro(e)); }
    });
  }

  async function painel(el) {
    if (!el) return;
    if (!await Nuvem.pronto()) { el.innerHTML = `<p class="cd esq">A conta funciona no site <b>palavra-certa.app.br</b> e no app.</p>`; return; }
    if (!el.isConnected) return;
    if (usuario) {
      const t = guardar.ler("conta:sinc", 0);
      el.innerHTML = `<p class="cd esq">Você está na conta <strong>${esc(nomeConta())}</strong>${usuario.email ? ` (${esc(usuario.email)})` : ""}${ehAdmin() ? " 👑" : ""}. Suas estatísticas, conquistas e histórico ficam guardados nela e aparecem em qualquer aparelho em que você entrar.</p>
      <p class="cd esq">🔄 <b>Sincronização automática ligada.</b> O que você faz aqui aparece na hora no celular, no PC e no navegador que estiverem nesta mesma conta.</p>
      <p class="cd" id="cQuando">${t ? "✓ Última: " + quando(t) : ""}</p>
      <div class="col"><button class="bt s" id="cSinc">Sincronizar agora</button>${ehAdmin() ? `<a class="bt s lkbt" href="${SITE}admin.html" target="_blank" rel="noopener">Abrir painel de admin</a>` : ""}<button class="bt s" id="cSair">Sair da conta</button><button class="bt s perigo" id="cExcluir">Excluir minha conta</button></div><p class="cd" id="cNota"></p>`;
      const nota = x => { if (el.querySelector("#cNota")) el.querySelector("#cNota").textContent = x; };
      el.querySelector("#cSinc").addEventListener("click", async () => { aviso(await sincronizar() ? "Sincronizado!" : "Não deu para sincronizar agora"); painel(el); });
      el.querySelector("#cSair").addEventListener("click", async () => { await (await Nuvem.auth()).signOut(); aviso("Você saiu da conta. O progresso continua neste aparelho."); });
      el.querySelector("#cExcluir").addEventListener("click", async e => {
        const b = e.currentTarget;
        if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = "Tem certeza? Clique de novo para excluir"; return; }
        const ult = Date.parse((usuario.metadata || {}).lastSignInTime || 0) || 0;
        if (Date.now() - ult > 5 * 60 * 1000) return nota("Por segurança, saia da conta, entre de novo e depois exclua.");
        nota("Excluindo…"); vivo.desligar();
        const uid = usuario.uid;
        try {
          for (const m of MODOS_RANK) { try { await Nuvem.apagar(`ranking/${hojeStr()}/${m}/u_${uid}`); } catch (e2) {} }
          await Nuvem.apagar("usuarios/" + uid);
          await usuario.delete();
          aviso("Conta excluída. O progresso continua só neste aparelho.", 3000);
        } catch (e2) { nota(msgErro(e2)); }
      });
    } else {
      el.innerHTML = `<p class="cd esq intro">É opcional. Com uma conta, seu progresso fica guardado e aparece no celular e no PC.</p>
      <div class="col"><button class="bt" id="cGoogle">Entrar com Google</button></div>
      <p class="cd">ou com e-mail e senha</p>
      <div class="formConta"><input id="cEmail" type="email" placeholder="E-mail" autocomplete="email" autocapitalize="off"><input id="cSenha" type="password" placeholder="Senha (6 ou mais)" autocomplete="current-password"></div>
      <div class="bts"><button class="bt s" id="cEntrar">Entrar</button><button class="bt s" id="cCriar">Criar conta</button></div>
      <p class="cd"><button class="lk" id="cEsqueci">Esqueci a senha</button></p>
      <p class="cd" id="cNota"></p>
      <p class="cd esq"><small>Guardamos só o e-mail, o nome e o progresso do jogo. Você pode excluir a conta quando quiser. Veja a <a href="${SITE}privacidade.html" target="_blank" rel="noopener">Privacidade</a>.</small></p>`;
      const nota = x => { if (el.querySelector("#cNota")) el.querySelector("#cNota").textContent = x; };
      const email = () => el.querySelector("#cEmail").value.trim(), senha = () => el.querySelector("#cSenha").value;
      el.querySelector("#cGoogle").addEventListener("click", () => entrarGoogle(nota));
      el.querySelector("#cEntrar").addEventListener("click", async () => {
        nota("Entrando…");
        try { await (await Nuvem.auth()).signInWithEmailAndPassword(email(), senha()); aviso("Bem-vindo!"); } catch (e) { nota(msgErro(e)); }
      });
      el.querySelector("#cCriar").addEventListener("click", async () => {
        nota("Criando a conta…");
        try { await (await Nuvem.auth()).createUserWithEmailAndPassword(email(), senha()); aviso("Conta criada!"); } catch (e) { nota(msgErro(e)); }
      });
      el.querySelector("#cEsqueci").addEventListener("click", async () => {
        if (!email()) return nota("Digite o e-mail acima e toque de novo.");
        try { await (await Nuvem.auth()).sendPasswordResetEmail(email()); nota("Mandamos um e-mail para trocar a senha. Veja também o spam."); } catch (e) { nota(msgErro(e)); }
      });
      el.querySelector("#cSenha").addEventListener("keydown", e => { if (e.key === "Enter") el.querySelector("#cEntrar").click(); });
    }
  }
  return { iniciar, convidar, descarregar, agendar, sincronizar, painel, abrir, id, ehAdmin };
})();

// ================== Mural dos recordes e medalhas ==================
const Mural = {
  valores() {
    return { solo: statsDe("solo").melhor || 0, dueto: statsDe("dueto").melhor || 0, quarteto: statsDe("quarteto").melhor || 0,
      relogio: guardar.ler("recorde:relogio", 0), rel10s: guardar.ler("recorde:rel10s", 0), seis: statsDe("seis").melhor || 0, sobrev: Pts.ler("sobrev").recorde, emb: Pts.ler("emb").recorde, dia: seqDia().melhor || 0 };
  },
  // grava os recordes de quem tem conta, só quando mudam
  async publicar() {
    const id = Conta.id(); if (!id) return;
    try {
      if (!await Nuvem.pronto()) return;
      const env = guardar.ler("muralEnv", {}), nome = nomeJogador() || "Jogador", vs = Mural.valores(), med = contarMedalhas();
      const medTxt = med.join(",") + "|" + Visual.avatar() + "|" + Visual.titulo();
      for (const m in vs) {
        if (!vs[m]) continue;
        const k = env[m];
        if (k && k.id === id && k.v >= vs[m] && k.n === nome && k.md === medTxt) continue;
        const reg = { nome, valor: vs[m], t: Date.now() };
        if (med.some(Boolean)) reg.med = med;
        if (Visual.avatar()) reg.av = Visual.avatar();
        if (Visual.titulo()) reg.tit = Visual.titulo();
        if (Conta.ehAdmin()) reg.criador = true;
        await Nuvem.gravar(`recordes/${m}/${id}`, reg);
        env[m] = { id, v: vs[m], n: nome, md: medTxt };
      }
      guardar.salvar("muralEnv", env);
    } catch (e) {}
  }
};
// Medalhas: no dia seguinte, o jogo confere os rankings dos últimos dias e entrega 🥇🥈🥉 a quem ficou no top 3
const Medalhas = (() => {
  let rodando = false;
  // Top 3 da semana passada ganha moedas (confere uma vez por semana)
  async function semana(ids) {
    const ini = Ranking.inicioSemana(), passada = new Date(ini); passada.setDate(passada.getDate() - 7);
    const chave = hojeStr(passada);
    if (guardar.ler("semanaAte", null) === chave) return;
    let total = 0, melhor = null;
    for (const m of MODOS_RANK) {
      const lista = (await Ranking.somaSemana(m, passada)).filter(x => x.pontos > 0);
      const pos = lista.findIndex(x => ids.has(x.id));
      if (pos >= 0 && pos < 3) {
        const v = [200, 120, 80][pos];
        if (Moedas.ganhar(`sem|${chave}|${m}`, v, "Top 3 da semana", true)) { total += v; if (!melhor || pos < melhor[1]) melhor = [m, pos]; }
      }
    }
    guardar.salvar("semanaAte", chave);
    if (total) setTimeout(() => { Som.tocar("campeao"); confete(200); aviso(`🏆 Você ficou em ${melhor[1] + 1}º na semana passada (${MODOS[melhor[0]].nome})! · 🪙 +${total}`, 4600, "conq"); }, 6000);
  }
  async function verificar() {
    if (rodando) return; rodando = true;
    try {
      if (!await Nuvem.pronto()) return;
      const ate = guardar.ler("medalhasAte", null), ids = new Set([MEU_ID, idRank()]);
      try { await semana(ids); } catch (e) {}
      const dias = [];
      for (let i = 7; i >= 1; i--) { const d = new Date(); d.setDate(d.getDate() - i); const s = hojeStr(d); if (!ate || s > ate) dias.push(s); }
      if (!dias.length) return;
      const med = guardar.ler("medalhas", {}), novas = [];
      const pedidos = [];
      for (const d of dias) for (const m of MODOS_RANK) pedidos.push([d, m]);
      const vs = await Promise.all(pedidos.map(([d, m]) => Nuvem.ler(`ranking/${d}/${m}`).catch(() => null)));
      vs.forEach((v, i) => {
        if (!v) return;
        const [d, m] = pedidos[i];
        const lista = Ranking.ordenar(m, Object.keys(v).map(id => Object.assign({ id }, v[id]))).filter(x => ehPts(m) ? (x.pontos || 0) > 0 : x.venceu);
        const pos = lista.findIndex(x => ids.has(x.id));
        if (pos >= 0 && pos < 3 && !med[d + "|" + m]) { med[d + "|" + m] = pos + 1; novas.push([d, m, pos + 1]); }
      });
      novas.forEach(([d, m, p]) => Moedas.ganhar(`med|${d}|${m}`, [50, 30, 20][p - 1], "Medalha do dia", true));
      guardar.salvar("medalhas", med);
      guardar.salvar("medalhasAte", dias[dias.length - 1]);
      if (!novas.length) return;
      novas.sort((a, b) => a[2] - b[2]);
      const [d, m, p] = novas[0];
      const dt = d.slice(8) + "/" + d.slice(5, 7);
      const totalMed = novas.reduce((a, x) => a + [50, 30, 20][x[2] - 1], 0);
      setTimeout(() => {
        Som.tocar("campeao"); confete(160);
        aviso(`${["🥇", "🥈", "🥉"][p - 1]} Você ficou em ${p}º no ${MODOS[m].nome} do dia ${dt}!${novas.length > 1 ? ` (+${novas.length - 1} medalha${novas.length > 2 ? "s" : ""})` : ""} · 🪙 +${totalMed}`, 4200, "conq");
      }, 1500);
      desbloquear("podio");
      if (novas.some(x => x[2] === 1)) desbloquear("ouro");
      if (contarMedalhas().reduce((a, b) => a + b, 0) >= 10) desbloquear("med10");
      Sync.agendar();
      if (!G) atualizarMenu();
    } catch (e) {} finally { rodando = false; }
  }
  return { verificar };
})();

// ================== Campeonatos ==================
// O admin cria em campeonatos/<id>. Resultados em camp_res/<id>/u_<conta>/r/<n>: cada palavra
// é marcada ao começar ({ini}) e completada ao terminar ({fim, ok, tent} ou {fim, pts}); as regras não deixam refazer.
const Camp = (() => {
  let lista = {}, ligado = false, relogioMenu = null;
  const MED = ["🥇", "🥈", "🥉"];
  const agora = () => Date.now();
  const estado = c => agora() < c.inicio ? "breve" : agora() <= c.fim ? "ativo" : "fim";
  const palavras = c => sortear((c.qtd || 1) * MODOS[c.modo].n, aleatorio(c.seed || 1), campLimpo(c));
  const pontosPalavra = (c, x) => !x || !x.fim ? 0 : c.tipo === "relampago" ? (x.pts || 0) : x.ok ? Math.max(2, MODOS[c.modo].linhas - (x.tent || MODOS[c.modo].linhas) + 2) : 0;
  function resumo(c, reg) {
    const r = (reg && reg.r) || {}; let pts = 0, feitas = 0, tempo = 0, ult = 0;
    for (const i in r) if (r[i] && r[i].fim) { feitas++; pts += pontosPalavra(c, r[i]); tempo += Math.max(0, r[i].fim - (r[i].ini || r[i].fim)); ult = Math.max(ult, r[i].fim); }
    return { pts, feitas, tempo, ult };
  }
  async function classificacao(c) {
    const v = (await Nuvem.ler("camp_res/" + c.id)) || {};
    return Object.keys(v).map(id => Object.assign({ id, nome: v[id].nome, av: v[id].av }, resumo(c, v[id])))
      .filter(x => x.feitas > 0)
      .sort((a, b) => b.pts - a.pts || (c.tipo === "relampago" ? a.ult - b.ult : a.tempo - b.tempo));
  }
  const falta = t => { let s = Math.max(0, Math.round((t - agora()) / 1000)); const d = Math.floor(s / 86400); s %= 86400; const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}min` : `${Math.max(1, m)}min`; };
  const dataHora = t => new Date(t).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const premioTxt = c => (c.premios || []).map((v, i) => v > 0 ? `${MED[i]} ${v}` : "").filter(Boolean).join(" · ");
  const tipoTxt = c => c.tipo === "relampago" ? "⚡ Relâmpago: Contra o relógio com as mesmas palavras para todos · 1 tentativa" : `${c.qtd} palavra${c.qtd === 1 ? "" : "s"} do ${MODOS[c.modo].nome}, iguais para todos · uma tentativa cada`;
  const visiveis = () => Object.entries(lista).map(([id, c]) => Object.assign({ id }, c))
    .filter(c => c && c.nome && c.inicio && c.fim && c.fim > agora() - 3 * 864e5)
    .sort((a, b) => ({ ativo: 0, breve: 1, fim: 2 })[estado(a)] - ({ ativo: 0, breve: 1, fim: 2 })[estado(b)] || a.inicio - b.inicio)
    .slice(0, 2);

  async function iniciar() {
    if (ligado) return; ligado = true;
    try {
      if (!await Nuvem.pronto()) return;
      await Nuvem.ouvir("campeonatos", v => { lista = v || {}; desenharMenu(); premios(); });
      clearInterval(relogioMenu); relogioMenu = setInterval(() => { if (!G) desenharMenu(true); }, 30000);
    } catch (e) { ligado = false; }
  }

  function desenharMenu(soTempo) {
    const el = $("camps"); if (!el) return;
    const cs = visiveis();
    if (!cs.length) { el.hidden = true; el.innerHTML = ""; return; }
    if (soTempo) { cs.forEach(c => { const q = el.querySelector(`[data-quando="${c.id}"]`); if (q) q.textContent = quandoTxt(c); }); return; }
    el.hidden = false;
    el.innerHTML = cs.map(c => {
      const st = estado(c);
      const bt = st === "ativo"
        ? (Conta.id() ? `<button class="bt camp-j" data-cjogar="${c.id}" id="cj-${c.id}">Jogar</button>` : `<button class="bt camp-j" data-centrar="1">Entrar para participar</button>`)
        : "";
      return `<div class="campCard ${st}"><div class="ctag">🏆 CAMPEONATO${st === "ativo" ? " · VALENDO" : st === "breve" ? " · EM BREVE" : " · ENCERRADO"}</div>
        <h2>${esc(c.nome)}</h2>${c.desc ? `<p class="cdesc">${esc(c.desc)}</p>` : ""}
        <p class="ctipo">${tipoTxt(c)}</p>
        <p class="cquando" data-quando="${c.id}">${quandoTxt(c)}</p>
        ${premioTxt(c) ? `<p class="cpremio">Prêmio: ${premioTxt(c)} moedas 🪙</p>` : ""}
        <p class="cprog" id="cprog-${c.id}"></p>
        <div class="bts">${bt}<button class="bt s" data-cver="${c.id}">Ranking</button></div></div>`;
    }).join("");
    el.querySelectorAll("[data-cjogar]").forEach(b => b.addEventListener("click", () => jogar(b.dataset.cjogar)));
    el.querySelectorAll("[data-cver]").forEach(b => b.addEventListener("click", () => abrirRanking(b.dataset.cver)));
    el.querySelectorAll("[data-centrar]").forEach(b => b.addEventListener("click", () => Conta.abrir()));
    cs.forEach(c => progresso(c));
  }
  const quandoTxt = c => { const st = estado(c); return st === "breve" ? `Começa em ${falta(c.inicio)} · ${dataHora(c.inicio)}` : st === "ativo" ? `Termina em ${falta(c.fim)} · ${dataHora(c.fim)}` : `Encerrado em ${dataHora(c.fim)}`; };

  async function progresso(c) {
    const el = $("cprog-" + c.id); if (!el) return;
    try {
      if (estado(c) === "fim") {
        const cl = await classificacao(c);
        el.innerHTML = cl.length ? `Campeão: <b>${cl[0].av ? esc(cl[0].av) + " " : ""}${esc(cl[0].nome || "Jogador")}</b> · ${cl[0].pts} pts` : "Ninguém jogou.";
        return;
      }
      const me = Conta.id(); if (!me) return;
      const s = resumo(c, await Nuvem.ler(`camp_res/${c.id}/${me}`));
      const terminou = c.tipo === "relampago" ? s.feitas >= 1 : s.feitas >= c.qtd;
      el.textContent = c.tipo === "relampago"
        ? (terminou ? `✓ Você já jogou: ${s.pts} palavra${s.pts === 1 ? "" : "s"}` : "")
        : (s.feitas ? `${terminou ? "✓ Terminou! " : ""}Você jogou ${s.feitas}/${c.qtd} · ${s.pts} pts` : "");
      const b = $("cj-" + c.id);
      if (b && terminou) { b.disabled = true; b.textContent = "Já jogou ✓"; }
      else if (b && s.feitas) b.textContent = "Continuar";
    } catch (e) {}
  }

  async function jogar(id) {
    const c0 = lista[id]; if (!c0) return;
    const c = Object.assign({ id }, c0);
    if (estado(c) !== "ativo") return aviso("Este campeonato não está valendo agora");
    const me = Conta.id(); if (!me) return Conta.abrir();
    let reg;
    try { reg = (await Nuvem.ler(`camp_res/${id}/${me}`)) || {}; } catch (e) { return aviso("Sem internet. O campeonato precisa de conexão."); }
    const r = reg.r || {};
    try {
      const perfil = { nome: nomeJogador() || "Jogador" }; if (Visual.avatar()) perfil.av = Visual.avatar();
      await Nuvem.atualizar(`camp_res/${id}/${me}`, perfil);
      if (c.tipo === "relampago") {
        if (r[0] && r[0].fim) return aviso("Você já jogou este campeonato");
        if (r[0]) { // começou e saiu sem terminar: vale zero
          await Nuvem.atualizar(`camp_res/${id}/${me}/r/0`, { fim: Date.now(), pts: 0 });
          aviso("Você já tinha começado este campeonato e saiu antes de terminar.", 3200); desenharMenu(); return;
        }
        await Nuvem.gravar(`camp_res/${id}/${me}/r/0`, { ini: Date.now() });
        Relogio.comecar({ camp: c });
        return;
      }
      let i = 0; while (i < c.qtd && r[i] && r[i].fim) i++;
      if (i >= c.qtd) return aviso("Você já jogou todas as palavras!");
      const n = MODOS[c.modo].n, alvos = palavras(c).slice(i * n, (i + 1) * n);
      const salvo = guardar.ler("camp:" + id, null);
      if (!r[i]) await Nuvem.gravar(`camp_res/${id}/${me}/r/${i}`, { ini: Date.now() });
      novoJogo(c.modo, "camp", alvos, salvo && salvo.i === i && !salvo.fim ? salvo : null);
      G.camp = { id, i, c };
      $("sub").textContent = `🏆 ${c.nome} · palavra ${i + 1} de ${c.qtd}`;
      salvarJogo();
    } catch (e) { aviso("Não deu para entrar no campeonato agora. Tente de novo.", 2600); }
  }

  async function salvarResultado(c, i, campos) {
    const me = Conta.id(); if (!me) return false;
    try { await Nuvem.atualizar(`camp_res/${c.id}/${me}/r/${i}`, Object.assign({ fim: Date.now() }, campos)); return true; }
    catch (e) { aviso("Não deu para salvar o resultado. Confira a internet.", 3000); return false; }
  }
  function htmlTop(cl, c, limite = 10) {
    const me = Conta.id();
    if (!cl.length) return `<p class="cd">Ninguém pontuou ainda. Seja o primeiro!</p>`;
    const pos = cl.findIndex(x => x.id === me);
    const linha = (x, i) => `<div class="rk ${x.id === me ? "eu" : ""}"><b class="ps">${i < 3 ? MED[i] : (i + 1) + "º"}</b><span class="nm">${x.av ? esc(x.av) + " " : ""}${esc(x.nome || "Jogador")}${x.id === me ? " (você)" : ""}</span><span class="vl">${x.pts} pts</span><small>${i < 3 && c.premios && c.premios[i] ? "🪙 " + c.premios[i] : c.tipo === "relampago" ? "" : x.feitas + "/" + c.qtd}</small></div>`;
    return `<div class="rks">${cl.slice(0, limite).map(linha).join("")}${pos >= limite ? `<div class="rk-sep">…</div>` + linha(cl[pos], pos) : ""}</div>`;
  }
  async function fimPalavra() {
    const { id, i, c } = G.camp;
    const ok = G.venceu, tent = ok ? G.chutes.length : 0;
    const salvou = await salvarResultado(c, i, { ok, tent });
    guardar.salvar("camp:" + id, null);
    const pts = pontosPalavra(c, { fim: 1, ok, tent });
    let cl = [], meu = { pts: 0, feitas: 0 };
    try { cl = await classificacao(c); meu = cl.find(x => x.id === Conta.id()) || meu; } catch (e) {}
    const tem = i + 1 < c.qtd && estado(c) === "ativo";
    const pal = G.alvos.map((a, b) => quadroPalavra(comAcento(a), G.resolvido[b] !== null ? "ok" : "no")).join("");
    abrirDlg(`<h2 id="dlgT">${ok ? "Acertou! +" + pts + " pts" : "Não foi dessa vez"}</h2>
      <p class="cd">${G.alvos.length > 1 ? "As palavras eram" : "A palavra era"}</p><div class="palavras">${pal}</div>${dicaSignificado()}
      <p class="campRes">🏆 ${esc(c.nome)} · palavra ${i + 1} de ${c.qtd} · seu total: <b>${meu.pts} pts</b></p>
      ${salvou ? "" : `<p class="cd">⚠️ O resultado não foi salvo. Confira a internet.</p>`}
      <h3>Classificação</h3>${htmlTop(cl, c, 5)}
      <div class="col">${tem ? `<button class="bt" id="bDeNovo">Próxima palavra ⏎</button>` : `<p class="cd">${i + 1 >= c.qtd ? "Você terminou todas as palavras! O prêmio chega quando o campeonato acabar." : "O campeonato acabou."}</p>`}<button class="bt s" id="bMenu2">Voltar ao menu</button></div>`);
    if ($("bDeNovo")) $("bDeNovo").addEventListener("click", () => { fecharDlg(); jogar(id); });
    $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
  }
  async function fimRelogio(c, pontos, lista2, saiu) {
    await salvarResultado(c, 0, { pts: pontos });
    if (saiu) return;
    Som.tocar(pontos ? "campeao" : "derrota"); if (pontos) confete(160);
    let cl = []; try { cl = await classificacao(c); } catch (e) {}
    const pos = cl.findIndex(x => x.id === Conta.id());
    const pl = lista2.map(x => `<span class="${x.ok ? "ok" : "no"}">${esc(x.p)}</span>`).join("");
    setTimeout(() => {
      abrirDlg(`<h2 id="dlgT">⚡ Tempo esgotado!</h2><p class="cd grande">Você acertou <b>${pontos}</b> palavra${pontos === 1 ? "" : "s"}.</p>
        ${pl ? `<div class="palavras pq">${pl}</div>` : ""}
        <p class="campRes">🏆 ${esc(c.nome)}${pos >= 0 ? ` · você está em <b>${pos + 1}º</b>` : ""}</p>
        <h3>Classificação</h3>${htmlTop(cl, c, 5)}
        <p class="cd">O prêmio chega quando o campeonato acabar.</p>
        <div class="col"><button class="bt s" id="bMenu2">Voltar ao menu</button></div>`);
      $("bMenu2").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
    }, 500);
  }
  async function abrirRanking(id) {
    const c0 = lista[id]; if (!c0) return;
    const c = Object.assign({ id }, c0);
    abrirDlg(`<h2 id="dlgT">🏆 ${esc(c.nome)}</h2><p class="cd">${tipoTxt(c)}</p><p class="cd">${quandoTxt(c)}</p>
      ${premioTxt(c) ? `<p class="cpremio">Prêmio: ${premioTxt(c)} moedas 🪙</p>` : ""}<div id="campRk"><p class="cd">Carregando…</p></div>
      <p class="cd esq"><small>${c.tipo === "relampago" ? "Vale quantas palavras você acerta em 2 minutos. No empate, ganha quem terminou primeiro." : "Cada palavra vale até 7 pontos: quanto menos tentativas, mais pontos. Errar vale 0. No empate, ganha quem gastou menos tempo."} O prêmio em moedas chega sozinho para o top 3 quando o campeonato acaba. Só participa quem tem conta.</small></p>`);
    try { const cl = await classificacao(c); if ($("campRk")) $("campRk").innerHTML = htmlTop(cl, c, 20); }
    catch (e) { if ($("campRk")) $("campRk").innerHTML = `<p class="cd">Não deu para carregar.</p>`; }
  }
  // entrega o prêmio do top 3 depois que o campeonato acaba (15 min de folga para os últimos)
  async function premios() {
    const me = Conta.id(); if (!me) return;
    for (const [id, c0] of Object.entries(lista)) {
      const c = Object.assign({ id }, c0);
      if (!c.fim || agora() < c.fim + 15 * 60000 || agora() > c.fim + 30 * 864e5) continue;
      if (guardar.ler("campVisto:" + id, null)) continue;
      try {
        const cl = await classificacao(c), pos = cl.findIndex(x => x.id === me);
        const v = pos >= 0 && pos < 3 ? (c.premios || [])[pos] || 0 : 0;
        if (v > 0 && Moedas.ganhar("camp|" + id, v, "Campeonato: " + c.nome, true)) {
          setTimeout(() => { Som.tocar("campeao"); confete(240); aviso(`${MED[pos]} Você ficou em ${pos + 1}º no campeonato ${c.nome}! · 🪙 +${v}`, 5000, "conq"); }, 2500);
        }
        guardar.salvar("campVisto:" + id, Date.now());
      } catch (e) {}
    }
  }
  return { iniciar, desenharMenu, premios, jogar, fimPalavra, fimRelogio, abrirRanking, palavras, classificacao, resumo };
})();

// ================== Loja ==================
const Loja = (() => {
  // categorias, na ordem e nos grupos da tela inicial da loja: [id, nome, figura, explicação]
  const GRUPOS = [
    ["O app", [["app", "Cores do app", "🎨", "Muda a cor do aplicativo inteiro, no claro e no escuro."], ["fundo", "Fundo", "🖼️", "O desenho atrás do jogo."], ["tec", "Teclado", "⌨️", "O estilo das teclas."], ["som", "Som das teclas", "🎵", "Toque na figura para ouvir."]]],
    ["As letras", [["cores", "Cores das letras", "🟩", "A cor da letra certa e da que está em outro lugar."], ["estilo", "Quadradinhos", "🔲", "O formato dos quadradinhos."], ["anim", "Animação", "🔄", "Como a letra vira. Toque na prévia para ver."], ["conf", "Comemoração", "🎉", "O que chove quando você acerta. Toque na figura para ver."]]],
    ["Você", [["av", "Avatar", "😎", "Aparece do lado do seu nome."], ["tit", "Título", "🏷️", "Aparece com o seu nome no ranking e no mural."], ["reac", "Reações", "😂", "Mais emojis para o botão 😀 da sala online."], ["esp", "Protetor", "🧊", "Para não perder a sua sequência 🔥."]]]
  ];
  const CATS = [...GRUPOS.flatMap(g => g[1]), ["ganhar", "Ganhar moedas", "🪙", ""]];
  const FORMATO = { app: "tela", fundo: "tela", tec: "duas", cores: "duas", estilo: "duas", anim: "duas", conf: "tres", av: "quatro", som: "lista", tit: "lista", reac: "lista", esp: "lista" };
  const FIG = { padrao: "🎊", estrelas: "⭐", coracoes: "💖", letras: "🔤", festa: "🎉", neve: "❄️", dinheiro: "💸", fogos: "🎆", flores: "🌸", frutas: "🍓", bichos: "🐶", baloes: "🎈", bola: "⚽", doces: "🍭" };
  const CLASSICO = "--bg:light-dark(#e9dcc9,#1b1712);--bar:light-dark(#dfd1b8,#241f18);--tile:light-dark(#fffaf0,#2a241c);--line:light-dark(#c2b280,#4d4233);--key:light-dark(#d3c5ab,#3a3226);--card:light-dark(#f5ebd7,#241f18)";
  let aba = null;
  const usando = it => Visual.atual()[Visual.campo(it.cat)] === it.id;
  const tem = it => it.preco === 0 || Moedas.temItem(it.id);
  const chave = it => it.id.split(":")[1];
  const tl = (l, c) => `<span class="tl ${c}">${l}</span>`;
  // telinha do jogo em miniatura
  const telinha = (cls, attrs, teclas) => `<div class="prev telinha ${cls}" ${attrs}><i class="tpB"></i><span class="tpL">${tl("C", "c")}${tl("E", "p")}${tl("R", "a")}${tl("T", "c")}${tl("A", "a")}</span><span class="tpL">${tl("", "")}${tl("", "")}${tl("", "")}${tl("", "")}${tl("", "")}</span>${teclas || `<i class="tpK"></i><i class="tpK"></i>`}</div>`;
  function previa(it) {
    const c = chave(it);
    if (it.cat === "app") { const cor = it.id === "app:meu" ? Visual.atual().appCor : it.tom; return telinha("appPrev", `style="${cor ? Paleta.css(cor) : CLASSICO}"`); }
    if (it.cat === "fundo") return telinha("fundoPrev", `data-fundo="${c}"`);
    if (it.cat === "cores") return `<div class="prev" style="--certa:${it.v[0] || "light-dark(#538d4e,#5c9b55)"};--quase:${it.v[1] || "light-dark(#b59f3b,#c2a640)"}">${tl("C", "c")}${tl("O", "p")}${tl("R", "a")}${tl("E", "p")}${tl("S", "c")}</div>`;
    if (it.cat === "estilo") return `<div class="prev medio" data-estilo="${c}">${tl("L", "c")}${tl("O", "p")}${tl("J", "a")}${tl("A", "c")}</div>`;
    if (it.cat === "anim") return `<div class="prev medio" data-anim="${c}" role="button" tabindex="0" aria-label="Ver ${esc(it.nome)}">${tl("V", "c")}${tl("E", "p")}${tl("R", "a")}<b class="play">▶</b></div>`;
    if (it.cat === "tec") return `<div class="prev tecPrev" data-teclado="${c}">${["QWERTY", "ASDFGH"].map(f => `<span class="tpF">${[...f].map(l => `<span class="k">${l}</span>`).join("")}</span>`).join("")}</div>`;
    if (it.cat === "conf") return `<div class="prev figura" data-conf="${c}" role="button" tabindex="0" aria-label="Ver ${esc(it.nome)}">${FIG[c]}</div>`;
    if (it.cat === "av") return `<div class="prev figura">${it.e || "—"}</div>`;
    if (it.cat === "som") return `<div class="prev figura" data-som="${c}" role="button" tabindex="0" aria-label="Ouvir ${esc(it.nome)}">${it.e}</div>`;
    if (it.cat === "esp") return `<div class="prev figura">🧊</div>`;
    return "";
  }
  function botao(it) {
    if (it.id === "prot") {
      const n = Moedas.protetores();
      if (n >= 2) return `<span class="emUso">✓ Você tem 2</span>`;
    } else {
      if (it.cat === "reac" && tem(it)) return `<span class="emUso">✓ Liberado</span>`;
      if (usando(it)) return `<span class="emUso">✓ Em uso</span>`;
      if (tem(it)) return `<button class="pp usar" data-usar="${it.id}">Usar</button>`;
    }
    const falta = it.preco - Moedas.saldo();
    return falta > 0 ? `<button class="pp falta" data-falta="${falta}" aria-label="Custa ${it.preco} moedas, faltam ${falta}">🪙 ${it.preco}</button>` : `<button class="pp" data-comprar="${it.id}" aria-label="Comprar por ${it.preco} moedas">🪙 ${it.preco}</button>`;
  }
  function cartao(it) {
    const f = FORMATO[it.cat], on = usando(it) || (it.cat === "reac" && tem(it));
    const novo = it.novo && !tem(it) ? `<i class="nv">novo</i>` : "";
    const cls = `item ${on ? "on" : ""}`;
    if (f === "lista") {
      const meio = it.cat === "tit" ? `<b>${it.t ? esc(it.t) : "Sem título"}</b>` : it.cat === "reac" ? `<b>${esc(it.nome)}</b><span class="emj">${it.r.join(" ")}</span>` : `<b>${esc(it.nome)}</b>${it.desc ? `<small>${esc(it.desc)}</small>` : ""}`;
      return `<div class="${cls}">${previa(it)}<span class="meio">${meio}</span>${novo}${botao(it)}</div>`;
    }
    const nome = it.cat === "av" ? "" : `<b class="nome">${esc(it.nome)}</b>`;
    const cor = it.id === "app:meu" ? `<label class="apCor">Escolher cor <input type="color" id="apCor" value="${esc(Visual.atual().appCor)}" aria-label="Escolher a cor do app"></label>` : "";
    return `<div class="${cls} ${it.id === "app:meu" ? "largo" : ""}">${novo}${previa(it)}<div class="pe">${nome}${cor}${botao(it)}</div></div>`;
  }
  function htmlGanhar() {
    const linhas = [["Acertar uma palavra no Jogar", "1"], ["Cada palavra no Contra o relógio, na Sobrevivência e nos Temas", "1"], ["A cada 2 palavras na Embaralhada", "1"], ["Descobrir todas as palavras de um tema", "100"], ["Terminar uma palavra do dia (acertando)", "5 (10)"],
      ["Medalha do ranking do dia 🥇🥈🥉", "50 · 30 · 20"], ["Top 3 da semana", "200 · 120 · 80"], ["7 dias seguidos na palavra do dia 🔥", "50"],
      ["Cada 30 dias seguidos 🔥", "300"], ["Bater um recorde", "20"], ["Vencer uma partida online", "15"], ["Cada conquista nova", "25"]];
    const log = (Moedas.ler().log || []).slice(0, 10);
    return `<table class="tabGanhar">${linhas.map(([a, b]) => `<tr><td>${a}</td><td>🪙 ${b}</td></tr>`).join("")}</table>
      <p class="cd">As medalhas e o prêmio da semana chegam no dia seguinte, quando você abre o jogo.</p>
      ${log.length ? `<h3>Últimas moedas</h3><div class="extrato">${log.map(x => `<div><span>${esc(x.m)}</span><b class="${x.v < 0 ? "neg" : ""}">${x.v > 0 ? "+" : ""}${x.v || ""}</b></div>`).join("")}</div>` : ""}
      ${Conta.id() ? "" : `<p class="cd esq"><small>Sem conta, as moedas ficam só neste aparelho. <button class="lk" id="ljConta">Entrar ou criar conta</button></small></p>`}`;
  }
  function inicio() {
    const v = Visual.atual(), nome = esc(nomeJogador() || "Você");
    const teclas = `<span class="tecPrev" data-teclado="${chave({ id: v.tec })}">${["QWERTYUIOP", "ASDFGHJKL"].map(f => `<span class="tpF">${[...f].map(l => `<span class="k">${l}</span>`).join("")}</span>`).join("")}</span>`;
    const conta = c => { const its = ITENS.filter(i => i.cat === c && i.preco > 0); return c === "esp" ? `você tem ${Moedas.protetores()}` : its.some(tem) ? `${its.filter(tem).length} de ${its.length} seus` : `${its.length} itens`; };
    return `<div class="meuVisual"><div class="mvNome">${Visual.avatar() ? `<span class="mvAv">${Visual.avatar()}</span>` : ""}<span><b>${nome}</b>${Visual.titulo() ? `<small class="tit">${esc(Visual.titulo())}</small>` : `<small class="tit">Seu visual agora</small>`}</span></div>
      <div data-estilo="${chave({ id: v.est })}">${telinha("fundoPrev grandona", `data-fundo="${chave({ id: v.fundo })}"`, teclas)}</div></div>
      ${GRUPOS.map(([g, cs]) => `<h3>${g}</h3><div class="cats">${cs.map(([c, n, f]) => `<button class="cat" data-aba="${c}"><span class="cf" aria-hidden="true">${f}</span><span><b>${n}</b><small>${conta(c)}</small></span></button>`).join("")}</div>`).join("")}
      <button class="cat ganhe" data-aba="ganhar"><span class="cf" aria-hidden="true">🪙</span><span><b>Como ganhar moedas</b><small>Veja quanto vale cada coisa e o seu extrato</small></span></button>`;
  }
  function desenhar() {
    const el = $("lojaArea"); if (!el) return;
    const cat = CATS.find(c => c[0] === aba);
    const topo = `<div class="ljTopo">${cat ? `<button class="ljVolta" id="ljVolta" aria-label="Voltar para a loja">‹</button>` : ""}<h2 id="dlgT">${cat ? esc(cat[1]) : "Loja"}</h2><span class="sld">🪙 <b>${Moedas.saldo()}</b></span><button class="ljX" id="ljX" aria-label="Fechar">✕</button></div>`;
    let corpo;
    if (!cat) corpo = inicio();
    else if (aba === "ganhar") corpo = htmlGanhar();
    else {
      // primeiro o que está em uso, depois o que já é seu, depois do mais barato para o mais caro ("Do seu jeito" fica no alto)
      const peso = it => it.id === "app:meu" ? 0 : usando(it) ? 1 : tem(it) ? 2 : 3;
      const its = ITENS.filter(i => i.cat === aba).map((it, i) => ({ it, i })).sort((a, b) => peso(a.it) - peso(b.it) || a.it.preco - b.it.preco || a.i - b.i);
      corpo = `<p class="ljExp">${cat[3]}</p><div class="itens f-${FORMATO[aba]} c-${aba}">${its.map(x => cartao(x.it)).join("")}</div>`;
    }
    el.innerHTML = topo + corpo;
    const ir = a => { aba = a; desenhar(); $("dlgC").parentElement.scrollTop = 0; entrada(false); };
    $("ljX").addEventListener("click", fecharDlg);
    if ($("ljVolta")) $("ljVolta").addEventListener("click", () => ir(null));
    el.querySelectorAll("[data-aba]").forEach(b => b.addEventListener("click", () => ir(b.dataset.aba)));
    el.querySelectorAll("[data-usar]").forEach(b => b.addEventListener("click", () => { Visual.usar(b.dataset.usar); Som.tocar("tecla"); desenhar(); atualizarMenu(); }));
    el.querySelectorAll("[data-falta]").forEach(b => b.addEventListener("click", () => aviso(`Faltam ${b.dataset.falta} moedas. Veja em "Como ganhar moedas"`, 2400)));
    el.querySelectorAll("[data-comprar]").forEach(b => b.addEventListener("click", () => comprar(b)));
    if (el.querySelector("#ljConta")) el.querySelector("#ljConta").addEventListener("click", () => Conta.abrir());
    if ($("apCor")) $("apCor").addEventListener("input", e => {
      Visual.corApp(e.target.value); // só muda o app se o item estiver em uso; senão, muda a prévia
      e.target.closest(".item").querySelector(".appPrev").style.cssText = Paleta.css(e.target.value);
    });
    const toque = (sel, f) => el.querySelectorAll(sel).forEach(p => { p.addEventListener("click", () => f(p)); p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); f(p); } }); });
    toque(".prev[data-som]", p => Som.teste(p.dataset.som));
    toque(".prev[data-anim]", mostrarAnim);
    toque(".prev[data-conf]", p => confete(120, p.dataset.conf));
  }
  function mostrarAnim(p) {
    if (!p.animate) return;
    const tipo = p.dataset.anim, salvo = guardar.ler("visual", {});
    // usa os quadros da animação daquele item só para a prévia
    const antes = Visual.atual().anim; const tmp = Object.assign({}, salvo, { anim: "anim:" + tipo });
    guardar.salvar("visual", tmp); const [ida, volta] = Visual.virada(); guardar.salvar("visual", Object.assign({}, salvo, { anim: antes }));
    p.querySelectorAll(".tl").forEach((t, i) => setTimeout(() => { const a = t.animate(ida, { duration: 250, easing: "ease-in", fill: "forwards" }); a.onfinish = () => { t.animate(volta, { duration: 250, easing: "ease-out" }); a.cancel(); }; }, i * 180));
  }
  function comprar(b) {
    const it = ITENS.find(i => i.id === b.dataset.comprar); if (!it) return;
    if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = "Comprar?"; b.classList.add("confirma"); setTimeout(() => { if (b.isConnected && b.dataset.ok) desenhar(); }, 4000); return; }
    const chave = it.id === "prot" ? "prot|" + Date.now() : "item|" + it.id;
    if (!Moedas.gastar(chave, it.preco, it.id === "prot" ? "🧊 Protetor de sequência" : "Comprou: " + it.nome)) { aviso("Moedas insuficientes"); desenhar(); return; }
    Som.tocar("conquista"); confete(70);
    if (it.id !== "prot" && it.cat !== "reac") Visual.usar(it.id);
    aviso(it.cat === "reac" ? "Reações liberadas! Elas aparecem no botão 😀 da sala online." : it.id === "prot" ? "🧊 Protetor guardado! Ele age sozinho se você esquecer um dia." : `Pronto! ${it.cat === "av" ? "Avatar " + it.e : it.cat === "tit" ? "Título “" + it.t + "”" : it.nome} já está em uso.`, 2600);
    desenhar(); atualizarMenu();
  }
  // entrada da loja: a janela sobe, as letras caem e os cartões chegam um por um (só com as animações ligadas)
  function entrada(abrindo) {
    const el = $("lojaArea"); if (!el || !animOn() || !el.animate) return;
    const SUAVE = "cubic-bezier(.22,.8,.26,1)";
    const vai = (e, quadros, duration, delay, easing) => { if (e) e.animate(quadros, { duration, delay, easing: easing || SUAVE, fill: "backwards" }); };
    let t0 = 0;
    if (abrindo) {
      t0 = 620;
      vai($("ov"), [{ opacity: 0 }, { opacity: 1 }], 600, 0);
      vai(el.closest(".dlg"), [{ transform: "translateY(100vh)" }, { transform: "none" }], 1150, 0, "cubic-bezier(.45,.05,.2,1)");
      vai(el.querySelector(".ljTopo .sld"), [{ transform: "scale(.7)", opacity: 0 }, { transform: "none", opacity: 1 }], 700, 800);
    }
    const mv = el.querySelector(".meuVisual");
    if (mv) {
      vai(mv, [{ transform: "translateY(18px)", opacity: 0 }, { transform: "none", opacity: 1 }], 700, t0);
      vai(mv.querySelector(".mvAv"), [{ transform: "scale(.3) rotate(-20deg)", opacity: 0 }, { transform: "none", opacity: 1 }], 800, t0 + 250);
      mv.querySelectorAll(".tpL:not(.tpL ~ .tpL) .tl").forEach((e, i) => vai(e, [{ transform: "translateY(-40px) rotate(-14deg)", opacity: 0 }, { transform: "none", opacity: 1 }], 750, t0 + 300 + i * 130));
    }
    // só os primeiros cartões esperam a vez; os que ficam fora da tela já aparecem prontos
    // dentro das categorias é um pouco mais curto, para não cansar quem está passeando
    const passo = abrindo ? 95 : 55, dura = abrindo ? 750 : 550;
    el.querySelectorAll(".cat,.item,h3").forEach((e, i) => {
      if (i > 15) return;
      const d = t0 + (mv ? 200 : 0) + i * passo;
      if (e.tagName === "H3") return vai(e, [{ opacity: 0 }, { opacity: 1 }], dura, d);
      vai(e, [{ transform: "translateY(30px) scale(.94)", opacity: 0 }, { transform: "none", opacity: 1 }], dura, d);
      vai(e.querySelector(".cf"), [{ transform: "scale(.6) rotate(-12deg)" }, { transform: "none" }], dura, d + 120);
    });
  }
  function abrir(qual) {
    aba = qual || null;
    guardar.salvar("lojaVista", ITENS.length); if ($("lojaNovo")) $("lojaNovo").hidden = true;
    abrirDlg(`<div id="lojaArea"></div>`);
    desenhar(); entrada(true);
  }
  // botão "voltar" do celular: dentro de uma categoria, volta para o começo da loja
  function voltar() {
    if (!$("lojaArea") || !aba) return false;
    aba = null; desenhar(); $("dlgC").parentElement.scrollTop = 0; entrada(false); return true;
  }
  return { abrir, voltar, atualizar: () => { if ($("lojaArea")) desenhar(); } };
})();

// ================== Recado do criador, contador e avisos ==================
// O recado fica "ao vivo": quando o criador publica, troca ou tira, muda na hora para quem está no menu.
const Recado = (() => {
  let ligado = false;
  function desenhar(r) {
    const el = $("recado"); if (!el) return;
    const texto = r && typeof r.texto === "string" ? r.texto.trim() : "";
    if (!texto) { el.hidden = true; el.textContent = ""; return; }
    el.innerHTML = `<span class="ri" aria-hidden="true">📣</span><span class="rt"></span>`;
    el.querySelector(".rt").textContent = texto;
    el.hidden = false;
  }
  async function mostrar() {
    if (ligado) return; ligado = true;
    try {
      if (!await Nuvem.pronto()) return;
      await Nuvem.ouvir("config/recado", desenhar);
    } catch (e) { ligado = false; }
  }
  return { mostrar };
})();
const Contador = {
  // conta partidas e aparelhos por dia (sem dado pessoal: só o código aleatório do aparelho)
  async jogo() {
    try {
      if (!await Nuvem.pronto()) return;
      const d = hojeStr();
      await Nuvem.somar(`contagem/${d}/jogos`);
      await Nuvem.gravar(`contagem/${d}/jogadores/${MEU_ID}`, true);
    } catch (e) {}
  }
};
async function avisarPalavra(p, modo) {
  try {
    if (!await Nuvem.pronto()) return aviso("Funciona no site e no app");
    await Nuvem.gravar(`avisos/${tirarAcento(p)}/${MEU_ID}`, { quando: Date.now(), modo });
    aviso("Obrigado! Vamos revisar essa palavra.", 2200);
  } catch (e) { aviso("Não deu para enviar agora"); }
}

// ================== Duelo online ==================
const Duelo = (() => {
  let srv = null, con = null, cod = "", sala = null, jogadores = [], todos = [], rodadaVista = 0, seedVista = 0, fimMostrado = 0, meusRes = {}, minhaEntrada = 0;
  // só conta quem deu sinal de vida nos últimos 2,5 minutos (o jogo avisa a cada 1 minuto)
  const VIVO = 150e3;
  const filtrarVivos = () => { jogadores = todos.filter(j => j.id === meuId || Date.now() - (j.visto || 0) < VIVO); };
  // dono da sala: quem criou; se ele saiu, passa para quem entrou primeiro entre os que estão lá
  function donoAtual() {
    if (sala && sala.dono && jogadores.some(j => j.id === sala.dono)) return sala.dono;
    const ord = jogadores.slice().sort((a, b) => ((a.entrou || 9e15) - (b.entrou || 9e15)) || (a.id < b.id ? -1 : 1));
    return ord.length ? ord[0].id : null;
  }
  const meuId = MEU_ID;
  const nota = t => { $("lobbyNota").textContent = t; };
  const codigoNovo = () => Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
  const meuNome = () => ($("nome").value.trim() || "Jogador").slice(0, 14);

  async function pegarServidor() {
    nota("Conectando…");
    srv = srv || await Online.servidor();
    if (!srv) { nota("Não deu para conectar ao modo online aqui. Confira sua internet."); return null; }
    return srv;
  }

  async function criar() {
    if (!await pegarServidor()) return;
    guardar.salvar("nome", meuNome());
    const c = codigoNovo();
    try { await srv.criar(c, { seed: sementeBoa(Math.floor(Math.random() * 1e9)), rodada: 1, inicio: 1, meta: 3, criado: Date.now(), dono: meuId, aberta: $("salaAberta").checked || null }); }
    catch (e) { return nota(srv.nome === "claude" ? "Sem permissão para criar sala. Peça ao dono da página acesso para interagir." : "Não foi possível criar a sala."); }
    entrarNa(c);
  }

  async function entrar(qual) {
    const c = (typeof qual === "string" ? qual : $("codigo").value).trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (c.length < 4) return nota("Digite o código da sala.");
    if (!await pegarServidor()) return;
    guardar.salvar("nome", meuNome());
    let ok = false;
    try { ok = await srv.existe(c); } catch (e) {}
    if (!ok) return nota("Sala não encontrada.");
    try {
      const outros = (await srv.jogadoresDe(c)).filter(j => j.id !== meuId && Date.now() - (j.visto || 0) < 10 * 60e3);
      if (outros.length >= 4) return nota("Sala cheia: o máximo é 4 pessoas.");
    } catch (e) {}
    entrarNa(c);
  }

  // salas abertas: quem está na sala renova o aviso a cada minuto; some da lista quando enche ou esvazia
  function anunciar() {
    if (!con || !sala || !sala.aberta || donoAtual() !== meuId || typeof Fila === "undefined") return;
    Fila.anunciar(cod, { dono: meuId, nome: meuNomeSalvo(), av: Visual.avatar() || null, n: Math.max(1, jogadores.length) }).catch(() => {});
  }
  const meuNomeSalvo = () => (guardar.ler("nome", "") || "Jogador").slice(0, 14);
  let pararLista = null;
  async function verAbertas(ligar = true) {
    if (pararLista) { pararLista(); pararLista = null; }
    const el = $("abertas"); if (!ligar || !el) return;
    el.innerHTML = `<p class="nota">Procurando salas…</p>`;
    try {
      if (!await Nuvem.pronto()) { el.innerHTML = `<p class="nota">As salas abertas funcionam no site e no app.</p>`; return; }
      const p = await Fila.ouvirAbertas(lista => {
        if ($("lobby").hidden) return;
        const ver = lista.filter(x => x.n < 4 && !Rapida.bloqueado(x.dono));
        el.innerHTML = ver.length ? ver.slice(0, 12).map(x => `<button class="salaAb" data-c="${esc(x.cod)}"><span>${x.av ? esc(String(x.av).slice(0, 4)) + " " : ""}<b>${esc(String(x.nome || "Jogador").slice(0, 14))}</b></span><span>${x.n}/4 · Entrar ▶</span></button>`).join("") : `<p class="nota">Nenhuma sala aberta agora. Crie a sua!</p>`;
        el.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => entrar(b.dataset.c)));
      });
      if ($("lobby").hidden) p(); else pararLista = p;
    } catch (e) { el.innerHTML = `<p class="nota">Não deu para ver as salas agora.</p>`; }
  }

  let anunciada = "";
  const comGente = () => sala && (sala.rapida || sala.robo || sala.aberta); // pode ter desconhecido (ou robô): sem voz
  async function entrarNa(c, servidor) {
    verAbertas(false); saiuOutro = false; tinhaOutro = false; anunciada = "";
    cod = c; sala = null; jogadores = []; todos = []; rodadaVista = 0; fimMostrado = 0; meusRes = {}; minhaEntrada = Date.now();
    try { srv = srv || await Online.servidor(); if (cod !== c) return; con = await (servidor || srv).conectar(cod, meuId, s => { sala = s; aoMudar(); }, j => { todos = j; filtrarVivos(); aoMudar(); }); }
    catch (e) { nota("Não foi possível entrar na sala."); aviso("Não deu para entrar na sala"); return false; }
    nota("");
    publicar(); // a primeira atualização pode chegar antes da conexão terminar
    clearInterval(batida); batida = setInterval(() => { publicar(); filtrarVivos(); aoMudar(); anunciar(); }, 60e3); // avisa que continua na sala e tira quem sumiu
  }
  let tinhaOutro = false, saiuOutro = false;
  let batida = null, minhaReacao = null, ultimaReacao = 0;
  const reacoesVistas = {};

  // a palavra sai da semente e da lista completa, para versões antigas e novas do jogo verem a mesma
  function palavraDa(seed) { return sortear(1, aleatorio(seed))[0]; }
  // procura, a partir de um número, uma semente que dê uma palavra boa e diferente da atual
  function sementeBoa(x, atual) {
    let s = x; do { s = Math.floor(aleatorio(s + 7919)() * 1e9); } while (NAO.has(palavraDa(s)) || palavraDa(s) === atual);
    return s;
  }

  function aoMudar() {
    if (!sala) return;
    if (sala.expulsos && sala.expulsos[meuId]) {
      sair(); fecharDlg(); G = null; tela("lobby");
      nota("Você foi removido da sala pelo dono.");
      return;
    }
    if (sala.rodada !== rodadaVista || (sala.seed !== seedVista && G && G.tipo === "online" && !G.chutes.length)) {
      rodadaVista = sala.rodada; seedVista = sala.seed;
      const eu = jogadores.find(j => j.id === meuId);
      if (eu && eu.res) meusRes = Object.assign({}, eu.res);
      fecharDlg();
      novoJogo("online", "online", [palavraDa(sala.seed)]);
      G.rodada = sala.rodada; G.dica = null; G.cores = [];
      $("sub").textContent = nomeSala() + " · rodada " + sala.rodada;
      publicar();
    }
    if (jogadores.length > 1) { tinhaOutro = true; saiuOutro = false; } else if (tinhaOutro) saiuOutro = true;
    const an = sala.aberta ? donoAtual() + "|" + jogadores.length : ""; if (an && an !== anunciada) { anunciada = an; anunciar(); }
    desenharPlacar();
    const d = decidir(sala.rodada);
    if (d && fimMostrado !== sala.rodada) { fimMostrado = sala.rodada; mostrarFimRodada(d); }
  }

  function publicar() {
    if (!con || !G || G.tipo !== "online") return;
    const eu = { nome: guardar.ler("nome", "Jogador"), rodada: G.rodada, cores: G.cores.join(","), res: meusRes, visto: Date.now(), reacao: minhaReacao, entrou: minhaEntrada };
    if (Conta.ehAdmin()) eu.criador = true;
    const med = contarMedalhas(); if (med.some(Boolean)) eu.med = med;
    if (Visual.avatar()) eu.av = Visual.avatar();
    con.eu(eu)
      .catch(() => aviso("Falha ao enviar. Confira a conexão."));
  }

  // Quem ganhou a rodada r?
  // Duelo (2 pessoas): o primeiro acontecimento decide. Acertou → ponto dele; esgotou → ponto do outro.
  // 3 ou 4 pessoas: ganha quem acertar primeiro; quem esgota espera os outros. Se todos esgotarem,
  // o ponto vai para quem chegou mais perto (empate total: ninguém pontua).
  function decidir(r) {
    const ev = [];
    for (const j of jogadores) { const x = j.res && j.res["r" + r]; if (x) ev.push({ id: j.id, r: x.r, t: x.t }); }
    if (!ev.length) return null;
    const g = ev.filter(e => e.r === "g").sort((a, b) => a.t - b.t)[0];
    const p = ev.filter(e => e.r === "p").sort((a, b) => a.t - b.t)[0];
    const naRodada = jogadores.filter(j => j.rodada >= r || (j.res && j.res["r" + r]));
    if (naRodada.length <= 2) {
      if (g && (!p || g.t <= p.t)) return { ganhadores: [g.id], motivo: "acertou", quem: g.id };
      if (naRodada.length < 2) return { ganhadores: [], motivo: "esgotou", quem: p.id };
      return { ganhadores: naRodada.filter(j => j.id !== p.id).map(j => j.id), motivo: "esgotou", quem: p.id };
    }
    if (g) return { ganhadores: [g.id], motivo: "acertou", quem: g.id };
    if (naRodada.every(j => j.res && j.res["r" + r])) {
      const perto = maisPerto(naRodada, r);
      return perto ? { ganhadores: [perto], motivo: "perto", quem: perto } : { ganhadores: [], motivo: "todos", quem: null };
    }
    return null;
  }
  // melhor palpite de cada um: mais letras certas (verdes), depois mais amarelas, depois quem conseguiu em menos tentativas
  function maisPerto(lista, r) {
    const notas = lista.filter(j => j.rodada === r).map(j => {
      const linhas = (j.cores || "").split(",").filter(Boolean);
      const n = linhas.map((l, i) => l.split("c").length * 1000 + l.split("p").length * 10 - i);
      return { id: j.id, n: Math.max(0, ...n) };
    }).sort((a, b) => b.n - a.n);
    if (!notas.length || !notas[0].n || (notas[1] && notas[1].n === notas[0].n)) return null;
    return notas[0].id;
  }

  function pontos() {
    const pts = {}; jogadores.forEach(j => pts[j.id] = 0);
    for (let r = (sala && sala.inicio) || 1; r <= (sala ? sala.rodada : 0); r++) {
      // rodada que já passou: vale o resultado gravado na sala (não muda se alguém sair)
      const g = r < sala.rodada && sala.hist && sala.hist["r" + r];
      if (g) { if (g in pts) pts[g]++; continue; }
      const d = decidir(r); if (d) d.ganhadores.forEach(id => { if (id in pts) pts[id]++; });
    }
    return pts;
  }
  function campeao() {
    const pts = pontos(), meta = (sala && sala.meta) || 3;
    return Object.keys(pts).find(id => pts[id] >= meta) || null;
  }

  // partidas vencidas nesta sala (continuam valendo na revanche)
  function vitorias() {
    const v = Object.assign({}, sala && sala.vit), c = sala && campeao();
    if (c) v[c] = (v[c] || 0) + 1;
    return v;
  }
  // grava quem ganhou a rodada atual e começa a próxima (nova = revanche)
  function avancar(nova) {
    const r = sala.rodada, d = decidir(r);
    // a próxima semente sai da atual: se dois tocarem juntos em "Próxima rodada", os dois mandam a mesma palavra
    const m = { rodada: r + 1, seed: sementeBoa(sala.seed, palavraDa(sala.seed)), ["hist/r" + r]: (d && d.ganhadores[0]) || "-" };
    if (nova) { m.inicio = r + 1; m.vit = vitorias(); }
    return con.sala(m);
  }

  // modo live: o código aparece como •••• (o botão de copiar continua copiando o código de verdade)
  const nomeSala = () => sala.robo ? "Contra o robô" : sala.rapida ? "Partida rápida" : "Online · sala " + codTela();
  const codEscondido = () => guardar.ler("esconderCod", false) === true;
  const codTela = () => codEscondido() ? "••••" : cod;
  let reacAberto = false;
  // fecha a lista de reações ao tocar fora dela
  document.addEventListener("click", ev => { if (reacAberto && !ev.target.closest(".reacWrap")) { reacAberto = false; desenharPlacar(); } });
  // ---- chat de voz: botão do fone (ouvir) e do microfone (falar) ----
  const ICO_MIC = '<path d="M12 14.5a3.2 3.2 0 0 0 3.2-3.2V5.6a3.2 3.2 0 0 0-6.4 0v5.7a3.2 3.2 0 0 0 3.2 3.2z" fill="currentColor"/><path d="M18.4 11.2a6.4 6.4 0 0 1-12.8 0M12 17.8V21M8.6 21h6.8" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>';
  const ICO_FONE = '<path d="M4.5 15.5V12a7.5 7.5 0 0 1 15 0v3.5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="3" y="13.6" width="5" height="7.4" rx="2" fill="currentColor"/><rect x="16" y="13.6" width="5" height="7.4" rx="2" fill="currentColor"/>';
  const CORTE = '<line x1="4" y1="3.5" x2="20" y2="20.5" stroke="var(--card)" stroke-width="5" stroke-linecap="round"/><line x1="4" y1="3.5" x2="20" y2="20.5" stroke="#d93025" stroke-width="2.4" stroke-linecap="round"/>';
  const icone = (ico, ligado) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${ico}${ligado ? "" : CORTE}</svg>`;
  function vozEstado() {
    const on = typeof Voz !== "undefined" && Voz.ativo();
    return { ouvir: on, falar: on && Voz.temMic() && !Voz.mudo() };
  }
  function vozBotao() {
    if (typeof Voz === "undefined" || !Voz.suportado() || !srv || srv.nome !== "firebase" || comGente()) return "";
    const e = vozEstado();
    const tF = e.ouvir ? "Fone ligado: você ouve a sala · toque para sair da voz" : "Fone desligado · toque para ouvir a sala";
    const tM = e.falar ? "Microfone ligado · toque para ficar mudo" : "Microfone desligado · toque para falar";
    return `<button class="olho vbtn ${e.ouvir ? "on" : "off"}" id="bFone" title="${tF}" aria-label="${tF}" aria-pressed="${e.ouvir}">${icone(ICO_FONE, e.ouvir)}</button>` +
           `<button class="olho vbtn ${e.falar ? "on" : "off"}" id="bMic" title="${tM}" aria-label="${tM}" aria-pressed="${e.falar}">${icone(ICO_MIC, e.falar)}</button>`;
  }
  let vozOcupada = false;
  async function clicarFone() {
    if (vozOcupada) return; vozOcupada = true;
    try {
      if (Voz.ativo()) { Voz.desligar(); aviso("Saiu da voz", 1200); }
      else { await Voz.ligar(cod, meuId, desenharPlacar, false); aviso("🎧 Ouvindo a sala", 1300); }
    } catch (e) { aviso("Não deu para ligar a voz aqui", 2200); }
    vozOcupada = false; desenharPlacar();
  }
  async function clicarMic() {
    if (vozOcupada) return; vozOcupada = true;
    try {
      const e = vozEstado();
      if (e.falar) { Voz.definirMudo(true); aviso("Microfone desligado", 1200); }
      else if (Voz.ativo() && Voz.temMic()) { Voz.definirMudo(false); aviso("🎙️ Microfone ligado", 1200); }
      else {
        if (Voz.ativo()) Voz.desligar(); // estava só ouvindo: entra de novo, agora com o microfone
                const mic = await Voz.ligar(cod, meuId, desenharPlacar, true);
        aviso(mic ? "🎙️ Microfone ligado" : "Sem acesso ao microfone: só ouvindo", mic ? 1200 : 2400);
      }
    } catch (e) { aviso("Não deu para ligar a voz aqui", 2200); }
    vozOcupada = false; desenharPlacar();
  }

  function confirmarSaida() {
    abrirDlg(`<h2 id="dlgT">Sair da sala?</h2><p class="cd">${sala && (sala.rapida || sala.robo) ? "Você sai da partida e volta para o menu." : `Você sai da sala ${esc(codTela())} e volta para o menu. Dá para entrar de novo com o código.`}</p>
      <div class="col"><button class="bt" id="bSimSair">Sair da sala</button><button class="bt s" id="bNaoSair">Continuar jogando</button></div>`);
    $("bSimSair").addEventListener("click", () => { fecharDlg(); voltarMenu(); aviso("Você saiu da sala", 1500); });
    $("bNaoSair").addEventListener("click", fecharDlg);
  }
  function confirmarExpulsao(id) {
    const j = jogadores.find(x => x.id === id); if (!j) return;
    const nome = esc(j.nome || "Jogador");
    abrirDlg(`<h2 id="dlgT">Remover ${nome}?</h2><p class="cd">${nome} sai da sala e não consegue mais entrar nela.</p>
      <div class="col"><button class="bt" id="bSimKick">Remover da sala</button><button class="bt s" id="bNaoKick">Cancelar</button></div>`);
    $("bSimKick").addEventListener("click", async () => {
      fecharDlg();
      if (donoAtual() !== meuId || !con) return;
      try { await con.sala({ ["expulsos/" + id]: true }); if (con.remover) await con.remover(id); aviso(nome.replace(/&[^;]+;/g, "") + " foi removido da sala", 1800); }
      catch (e) { aviso("Não deu para remover agora", 1800); }
    });
    $("bNaoKick").addEventListener("click", fecharDlg);
  }

  function desenharPlacar() {
    if (!G || G.tipo !== "online") return;
    const pts = pontos();
    const ord = jogadores.slice().sort((a, b) => (a.id === meuId ? -1 : b.id === meuId ? 1 : 0));
    const mini = j => {
      if (j.id === meuId || j.rodada !== sala.rodada) return "";
      const linhas = (j.cores || "").split(",").filter(Boolean);
      let h = "";
      for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) h += `<b class="${linhas[r] ? linhas[r][c] : ""}"></b>`;
      return `<span class="opo" aria-label="Progresso de ${esc(j.nome)}">${h}</span>`;
    };
    // cartão: avatar + nome (só o nome é cortado se for comprido), selos numa linha pequena, pontos e o progresso
    const dono = donoAtual(), souDono = dono === meuId, vit = vitorias();
    const cards = ord.map(j => {
      const selos = [j.id === dono ? "⭐" : "", j.criador ? "👑" : "", j.med && j.med[0] ? "🥇" + j.med[0] : ""].filter(Boolean).join(" ");
      return `<div class="pl jg ${j.id === meuId ? "eu" : ""}${typeof Voz !== "undefined" && Voz.naVoz(j.id) ? (Voz.mudoDe(j.id) ? " voz mudo" : " voz") : ""}" data-id="${esc(j.id)}" title="${esc(j.nome || "Jogador")}"><span class="n">${j.av ? esc(String(j.av).slice(0, 4)) + " " : ""}${esc(j.id === meuId ? "Você" : (j.nome || "Jogador"))}</span>${selos ? `<span class="bdg">${selos}</span>` : ""}${vit[j.id] ? `<span class="vit" title="Partidas vencidas nesta sala">🏆${vit[j.id]}</span>` : ""}<span class="p">${pts[j.id] || 0}</span>${mini(j)}${souDono && j.id !== meuId && !sala.rapida && !sala.robo ? `<button class="kick" data-kick="${esc(j.id)}" title="Remover da sala" aria-label="Remover ${esc(j.nome || "Jogador")} da sala">✕</button>` : ""}</div>`;
    }).join("");
    const usada = !!G.dica;
    // tudo compacto para sobrar altura para o tabuleiro no celular
    $("placar").innerHTML = `<div class="onl"><div class="onlTopo"><span class="codBox">${sala.rapida || sala.robo ? `<b class="sala">${sala.robo ? "🤖 Robô" : "⚡ Rápida"}</b>` : `<button class="sala" id="bCod" title="Copiar código · vence quem fizer 3">⧉ ${esc(codTela())}</button><button class="olho" id="bOlho" title="${codEscondido() ? "Mostrar o código" : "Esconder o código (para live)"}" aria-label="${codEscondido() ? "Mostrar o código" : "Esconder o código"}">${codEscondido() ? "🙈" : "👁️"}</button>`}${comGente() && !sala.robo && jogadores.length > 1 ? `<button class="olho" id="bDenun" title="Denunciar um nome" aria-label="Denunciar um nome">🚩</button>` : ""}<button class="olho sairB" id="bSairSala" title="Sair da sala" aria-label="Sair da sala">🚪</button></span><span class="onlDir">${vozBotao()}<span class="reacWrap"><button class="olho reacB ${reacAberto ? "on" : ""}" id="bReac" title="Reações" aria-label="Mandar reação" aria-expanded="${reacAberto}">😀</button><span class="reacoes pop" id="reacPop" ${reacAberto ? "" : "hidden"}>${minhasReacoes().map(e => `<button data-r="${e}" aria-label="Reagir ${e}">${e}</button>`).join("")}</span></span><button id="lupa" ${usada || G.fim ? "disabled" : ""}>🔍 Dica</button></span></div>
      <div class="jogs">${cards || '<div class="pl">Esperando…</div>'}</div>
      ${jogadores.length < 2 && sala.rapida ? `<span class="nota">${saiuOutro ? `O adversário saiu. <button class="lk" id="bOutro">Procurar outro</button>` : "Esperando o adversário entrar…"}</span>` : jogadores.length < 2 && !sala.robo ? '<span class="nota">' + (sala.aberta ? "Sala aberta: qualquer um pode entrar. " : "") + 'Mande o código <b>' + esc(codTela()) + '</b> para até 3 amigos' + (codEscondido() ? " (toque em ⧉ para copiar)" : "") + ' · vence quem fizer 3</span>' : ""}</div>`;
    $("placar").querySelectorAll("[data-r]").forEach(b => b.addEventListener("click", () => reagir(b.dataset.r)));
    $("bReac").addEventListener("click", ev => { ev.stopPropagation(); reacAberto = !reacAberto; desenharPlacar(); });
    $("bSairSala").addEventListener("click", confirmarSaida);
    $("placar").querySelectorAll("[data-kick]").forEach(b => b.addEventListener("click", ev => { ev.stopPropagation(); confirmarExpulsao(b.dataset.kick); }));
    // reações novas dos outros (e as minhas) sobem em cima do nome de quem mandou
    for (const j of jogadores) {
      const x = j.reacao;
      if (!x || !x.t || reacoesVistas[j.id] === x.t) continue;
      reacoesVistas[j.id] = x.t;
      if (Date.now() - x.t < 8000) mostrarReacao(j.id, x.e);
    }
    if ($("bFone")) $("bFone").addEventListener("click", clicarFone);
    if ($("bMic")) $("bMic").addEventListener("click", clicarMic);
    if ($("bOutro")) $("bOutro").addEventListener("click", () => { voltarMenu(); Rapida.procurar(); });
    if ($("bDenun")) $("bDenun").addEventListener("click", denunciar);
    if ($("bCod")) $("bCod").addEventListener("click", async () => { try { await navigator.clipboard.writeText(cod); aviso("Código copiado"); } catch (e) { aviso(codEscondido() ? "Não deu para copiar. Toque no 🙈 para ver o código." : "Código: " + cod, 3000); } });
    if ($("bOlho")) $("bOlho").addEventListener("click", () => {
      guardar.salvar("esconderCod", !codEscondido());
      aviso(codEscondido() ? "🙈 Código escondido (bom para live)" : "👁️ Código visível", 1800);
      if (sala) $("sub").textContent = nomeSala() + " · rodada " + sala.rodada;
      desenharPlacar();
    });
    $("lupa").addEventListener("click", usarDica);
    ajustarTamanho();
  }

  // nome ofensivo: avisa o criador, sai da sala e não junta mais os dois
  function denunciar() {
    const outros = jogadores.filter(j => j.id !== meuId); if (!outros.length) return;
    abrirDlg(`<h2 id="dlgT">Denunciar um nome</h2><p class="cd">O criador do jogo recebe o aviso. Você sai da sala e não cai mais com essa pessoa.</p><div class="col">${outros.map(j => `<button class="bt s" data-den="${esc(j.id)}">🚩 ${esc(j.nome || "Jogador")}</button>`).join("")}<button class="bt" id="bNaoDen">Cancelar</button></div>`);
    $("bNaoDen").addEventListener("click", fecharDlg);
    $("dlgC").querySelectorAll("[data-den]").forEach(b => b.addEventListener("click", () => {
      const j = outros.find(x => x.id === b.dataset.den);
      Rapida.bloquear(j.id);
      Nuvem.gravar(`denuncias/${Date.now()}_${meuId}`, { nome: String(j.nome || "").slice(0, 14), id: j.id, t: Date.now() }).catch(() => {});
      fecharDlg(); voltarMenu(); aviso("Obrigado! Você não vai mais cair com essa pessoa.", 2600);
    }));
  }

  const REACOES = ["😂", "🔥", "😱", "👏", "😭", "🤔"];
  const PACOTES = ITENS.filter(i => i.cat === "reac");
  const minhasReacoes = () => REACOES.concat(...PACOTES.filter(i => Moedas.temItem(i.id)).map(i => i.r));
  const reacaoValida = e => REACOES.includes(e) || PACOTES.some(i => i.r.includes(e));
  function reagir(e) {
    if (Date.now() - ultimaReacao < 300) return;
    ultimaReacao = Date.now();
    minhaReacao = { e, t: Date.now() };
    publicar();
  }
  function mostrarReacao(id, e) {
    if (!reacaoValida(e)) return;
    const card = [...$("placar").querySelectorAll(".pl")].find(c => c.dataset.id === id);
    if (!card) return;
    const r = card.getBoundingClientRect();
    const f = document.createElement("div"); f.className = "flutua"; f.textContent = e;
    f.style.left = (r.left + r.width / 2 + (Math.random() - .5) * Math.min(90, r.width * .6)) + "px"; f.style.top = (r.top) + "px";
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 2200);
    Som.tocar("tecla");
  }

  function usarDica() {
    if (!G || G.fim || G.dica) return;
    const alvo = G.alvos[0];
    const ja = new Set(); G.chutes.forEach(c => avaliar(c, alvo).forEach((x, i) => { if (x !== "a") ja.add(c[i]); }));
    const opcoes = [...new Set(alvo.split(""))].filter(l => !ja.has(l));
    if (!opcoes.length) return aviso("Você já achou todas as letras!");
    const l = opcoes[Math.floor(Math.random() * opcoes.length)];
    G.dica = [l]; pintarTeclado(); desenharPlacar();
    aviso(`A palavra tem a letra ${l}`, 2600);
  }

  function aoChutar(chute, r, ganhou, acabou) {
    G.cores.push(avaliar(chute, G.alvos[0]).join(""));
    if (acabou) meusRes["r" + G.rodada] = { r: ganhou ? "g" : "p", t: Date.now() };
    if (acabou && !ganhou && jogadores.filter(j => j.rodada === G.rodada).length > 2) aviso("Você gastou as tentativas. Espere os outros terminarem.", 3000);
    publicar();
  }

  function mostrarFimRodada(d) {
    if (!G) return;
    const nomeDe = id => { const j = jogadores.find(x => x.id === id); return id === meuId ? "Você" : (j && j.nome) || "Oponente"; };
    const ganhei = d.ganhadores.includes(meuId);
    let titulo, msg;
    if (d.motivo === "acertou") { titulo = ganhei ? "Vitória! 🏆" : "Derrota"; msg = ganhei ? "Você acertou primeiro." : nomeDe(d.quem) + " acertou primeiro."; }
    else if (d.motivo === "perto") { titulo = ganhei ? "Ponto seu!" : "Ponto de " + esc(nomeDe(d.quem)); msg = "Ninguém acertou, mas " + (ganhei ? "você" : nomeDe(d.quem)) + " chegou mais perto."; }
    else if (d.motivo === "todos") { titulo = "Ninguém acertou"; msg = "Todo mundo gastou as 6 tentativas e empatou."; }
    else { titulo = ganhei ? "Ponto seu!" : (d.ganhadores.length ? "Ponto do oponente" : "Ninguém acertou"); msg = d.quem === meuId ? "Você gastou as 6 tentativas." : nomeDe(d.quem) + " gastou as 6 tentativas."; }
    G.fim = true; desenharAtual(); desenharPlacar();
    // guarda tudo desta rodada agora: a janela só abre depois da animação, e nesse tempo o outro já pode ter começado a próxima
    const rodada = G.rodada, palavra = comAcento(G.alvos[0]), camp = campeao(), pts = pontos(), vit = vitorias();
    const nomes = jogadores.map(j => [j.id, esc(j.id === meuId ? "Você" : (j.nome || "Jogador"))]);
    const quadro = `<div class="palavras">${quadroPalavra(palavra, ganhei ? "ok" : "no")}</div>${dicaSignificado()}`;
    if (camp === meuId && !sala.robo) { desbloquear("duelo"); Moedas.ganhar(`on|${sala.criado || 0}|${sala.inicio || 1}`, 15, "Venceu no online"); }
    setTimeout(() => {
      if (!G || G.tipo !== "online" || !sala) return;
      if (G.rodada !== rodada || sala.rodada !== rodada) { // a próxima já começou: só um aviso, sem tampar o jogo
        Som.tocar(ganhei ? "vitoria" : "derrota");
        aviso(`${camp ? (camp === meuId ? "🏆 Você venceu a partida!" : nomeDe(camp) + " venceu a partida.") : ganhei ? "Ponto seu! ✅" : d.ganhadores.length ? "Ponto de " + nomeDe(d.ganhadores[0]) + "." : "Ninguém pontuou."} A palavra era ${palavra}`, 4500);
        return;
      }
      if (camp) {
        const souEu = camp === meuId;
        if (souEu) { Som.tocar("campeao"); confete(260); } else Som.tocar("derrota");
        const placarTxt = nomes.map(([id, n]) => `${n} ${pts[id] || 0}`).join(" × ");
        abrirDlg(`<h2 id="dlgT">${souEu ? "Você é o campeão! 🏆" : esc(nomeDe(camp)) + " venceu a partida"}</h2><p class="cd">${esc(msg)} A palavra era</p>${quadro}
        <p class="cd" style="font-size:18px;font-weight:700;color:var(--ink)">${placarTxt}</p>
        <p class="cd">🏆 Partidas vencidas: <b>${nomes.map(([id, n]) => `${n} ${vit[id] || 0}`).join(" × ")}</b></p>
        <div class="col"><button class="bt" id="bProx">Revanche</button><button class="bt s" id="bSair">Sair da sala</button></div>`);
        $("bProx").addEventListener("click", () => {
          if (sala.rodada !== rodada) return;
          avancar(true).catch(() => aviso("Falha ao começar a revanche"));
        });
        $("bSair").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
        return;
      }
      if (ganhei) { Som.tocar("vitoria"); confete(90); } else Som.tocar("derrota");
      abrirDlg(`<h2 id="dlgT">${titulo}</h2><p class="cd">${esc(msg)} A palavra era</p>${quadro}
      <div class="col"><button class="bt" id="bProx">Próxima rodada</button><button class="bt s" id="bSair">Sair da sala</button></div>`);
      $("bProx").addEventListener("click", () => {
        if (sala.rodada !== rodada) return;
        avancar(false).catch(() => aviso("Falha ao iniciar a rodada"));
      });
      $("bSair").addEventListener("click", () => { fecharDlg(); voltarMenu(); });
    }, animando ? 1700 : 300);
  }

  function sair() { clearInterval(batida); if (sala && sala.aberta && typeof Fila !== "undefined" && (jogadores.length < 2 || donoAtual() === meuId)) Fila.tirarAnuncio(cod, jogadores.length < 2); try { if (typeof Voz !== "undefined") Voz.desligar(); } catch (e) {} try { con && con.sair(); } catch (e) {} con = null; cod = ""; sala = null; }

  $("bCriar").addEventListener("click", criar);
  $("bEntrar").addEventListener("click", entrar);
  $("codigo").addEventListener("keydown", e => { if (e.key === "Enter") entrar(); });
  return { aoChutar, sair, sozinho: c => cod === c && jogadores.length < 2 && !tinhaOutro, verAbertas, entrarNa, sementeBoa, palavraDa, codigoNovo };
})();

// ================== Jogar com qualquer um (fila) e robô ==================
const Rapida = (() => {
  let est = null, timer = null; // est: { cod, desde, bateu, parar, ocupado }
  const meuNome = () => (nomeJogador() || "Jogador");
  const bloqueados = () => guardar.ler("bloqueados", []);
  const bloqueado = id => bloqueados().includes(id);
  const bloquear = id => guardar.salvar("bloqueados", [...new Set(bloqueados().concat(id))].slice(-200));
  function pilula() {
    const el = $("procura"); el.hidden = !est; if (!est) return;
    const s = Math.floor((Date.now() - est.desde) / 1000), robo = s >= 60;
    if (!el.dataset.ok) {
      el.dataset.ok = 1;
      el.innerHTML = `<span id="prT" role="status"></span><button id="prR" hidden>🤖 Jogar com o robô</button><button id="prX" aria-label="Parar de procurar">✕</button>`;
      $("prX").addEventListener("click", () => parar("Parei de procurar")); $("prR").addEventListener("click", robot);
    }
    $("prT").textContent = robo ? "Ninguém ainda…" : `🔎 Procurando · ${s} s`; $("prR").hidden = !robo;
  }
  async function procurar() {
    if (est) return;
    const meu = est = { cod: Duelo.codigoNovo(), desde: Date.now(), bateu: 0, parar: null, ocupado: true };
    pilula(); clearInterval(timer); timer = setInterval(tick, 1000);
    try {
      const srv = await Online.servidor();
      if (!srv || srv.nome !== "firebase") { if (est === meu) parar("A partida rápida funciona no site e no app"); return; }
      if (est !== meu) return;
      // a sala já fica pronta: quem me achar na fila entra nela
      await srv.criar(meu.cod, { seed: Duelo.sementeBoa(Math.floor(Math.random() * 1e9)), rodada: 1, inicio: 1, meta: 3, criado: Date.now(), dono: MEU_ID, rapida: true });
      await Fila.apagarSeSair(meu.cod); // fechou o jogo esperando: a sala some sozinha
      const p = await Nuvem.ouvir(`salas_v2/${meu.cod}/jogadores`, v => { const o = Object.keys(v || {}).find(id => id !== MEU_ID); if (o && est === meu) achei(meu.cod, v[o].nome); });
      if (est !== meu) { p(); Fila.largar(meu.cod); return; }
      meu.parar = p; await tentar(meu);
    } catch (e) { if (est === meu) parar("Não deu para conectar agora"); }
    meu.ocupado = false;
  }
  async function tentar(meu) {
    const r = await Fila.vez({ id: MEU_ID, sala: meu.cod, nome: meuNome() }, bloqueados());
    if (est !== meu) { if (!r) Fila.largar(meu.cod, MEU_ID); return; }
    meu.bateu = Date.now();
    if (r) achei(r.sala, r.nome, true);
  }
  function tick() {
    pilula(); if (!est || est.ocupado || Date.now() - est.bateu < 8000) return;
    const meu = est; meu.ocupado = true; tentar(meu).catch(() => {}).then(() => { meu.ocupado = false; });
  }
  async function achei(cod, nome, entrei) {
    const meu = est; est = null; clearInterval(timer); pilula();
    if (meu && meu.parar) meu.parar();
    try { if (meu) await Fila.largar(meu.cod, MEU_ID, cod === meu.cod); } catch (e) {} // apaga a minha sala se fui para a do outro
    fecharDlg(); if (G) voltarMenu();
    Som.tocar("conquista"); aviso(`⚡ Achei! Você contra ${String(nome || "Jogador").slice(0, 14)}`, 2200);
    if (!nomeJogador()) guardar.salvar("nome", "Jogador");
    await Duelo.entrarNa(cod);
    if (entrei) setTimeout(() => { if (Duelo.sozinho(cod)) { voltarMenu(); procurar(); } }, 12e3); // a pessoa fechou o jogo bem na hora: procura outra
  }
  function parar(msg) {
    if (!est) return; const meu = est; est = null; clearInterval(timer); pilula();
    if (meu.parar) meu.parar();
    Fila.largar(meu.cod, MEU_ID).catch(() => {});
    if (typeof msg === "string") aviso(msg, 2200);
  }
  // ---- robô: uma sala de mentira, só neste aparelho ----
  function servidorRobo() {
    let fS, fJ, vivo = true, relogio = null;
    const sala = { seed: Duelo.sementeBoa(Math.floor(Math.random() * 1e9)), rodada: 1, inicio: 1, meta: 3, criado: Date.now(), dono: MEU_ID, robo: true };
    const robo = { id: "robo", nome: "Robô", av: "🤖", rodada: 0, cores: "", res: {}, visto: 9e15, entrou: 9e15 }; let eu = null;
    const copia = x => JSON.parse(JSON.stringify(x));
    const avisar = () => setTimeout(() => { if (vivo) fJ([eu, robo].filter(Boolean).map(copia)); }, 0);
    function rodada() {
      clearTimeout(relogio); robo.rodada = sala.rodada; robo.cores = ""; const r = sala.rodada, alvo = Duelo.palavraDa(sala.seed), cs = []; let cand = BOAS.slice();
      const passo = () => {
        if (!vivo || sala.rodada !== r || (eu && eu.res && eu.res["r" + r])) return;
        const w = cs.length === 5 || Math.random() < .85 ? cand[Math.floor(Math.random() * cand.length)] : BOAS[Math.floor(Math.random() * BOAS.length)];
        const res = avaliar(w, alvo).join(""); cs.push(res); cand = cand.filter(x => x !== w && avaliar(w, x).join("") === res); if (!cand.length) cand = [alvo];
        robo.cores = cs.join(",");
        if (w === alvo || cs.length === 6) robo.res["r" + r] = { r: w === alvo ? "g" : "p", t: Date.now() };
        else relogio = setTimeout(passo, 9000 + Math.random() * 11000);
        avisar();
      };
      relogio = setTimeout(passo, 8000 + Math.random() * 7000); avisar();
    }
    return { nome: "robo", async conectar(c, id, aS, aJ) {
      fS = aS; fJ = aJ; setTimeout(() => { if (vivo) { fS(copia(sala)); rodada(); } }, 0);
      return {
        async sala(m) { const antes = sala.rodada; for (const k in m) { const ps = k.split("/"); let o = sala; while (ps.length > 1) { const q = ps.shift(); o = o[q] = o[q] || {}; } o[ps[0]] = m[k]; } if (sala.rodada !== antes) rodada(); setTimeout(() => { if (vivo) fS(copia(sala)); }, 0); },
        async eu(x) { eu = Object.assign(copia(x), { id }); avisar(); },
        async remover() {}, sair() { vivo = false; clearTimeout(relogio); }
      };
    } };
  }
  function robot() { parar(); fecharDlg(); if (G) voltarMenu(); aviso("🤖 Treino contra o robô: não vale moedas", 2600); Duelo.entrarNa("ROBO", servidorRobo()); }
  // ---- quantas pessoas estão com o jogo aberto ----
  let ouvindo = false;
  async function contar() {
    if (ouvindo) return; ouvindo = true;
    try { if (!await Nuvem.pronto()) return; await Fila.ouvirOnline(n => { const el = $("onlineN"); if (el) { el.hidden = n < 2; el.innerHTML = `<i></i><b>${n}</b> pessoas com o jogo aberto agora`; } }); } catch (e) { ouvindo = false; }
  }
  async function presenca() { try { if (await Nuvem.pronto()) await Fila.presenca(); } catch (e) {} }
  $("bRapida").addEventListener("click", e => { e.currentTarget.blur(); if (est) return; procurar(); aviso("Pode jogar outro modo enquanto espera. Eu aviso quando achar.", 3200); });
  $("bRobo").addEventListener("click", robot);
  document.querySelectorAll(".desafiar").forEach(b => b.addEventListener("click", () => Desafio.criar()));
  return { procurar, parar, bloquear, bloqueado, contar, presenca, procurando: () => !!est };
})();

Visual.aplicar();
Moedas.iniciar();
if ($("bLoja")) $("bLoja").addEventListener("click", () => Loja.abrir());
usarProtetores();
tela("menu");
Sync.sincronizar();
Conta.iniciar();
Camp.iniciar();
Rapida.presenca();
Desafio.acompanhar();

// ================== Abertura ==================
(async function abertura() {
  const ov = $("abertura");
  if (!ov) return;
  if (Desafio.receber()) { ov.remove(); return; }
  if (primeiraVisita()) { ov.remove(); boasVindas(); return; }
  if (!animOn() || !ov.animate) { ov.remove(); return; }
  let acabou = false;
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const sair = () => {
    if (acabou) return; acabou = true;
    const a = ov.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.06)" }], { duration: 450, easing: "ease-in", fill: "forwards" });
    a.onfinish = () => ov.remove();
  };
  ov.addEventListener("click", sair);
  document.addEventListener("keydown", sair, { once: true });

  const linhas = [{ txt: "PALAVRA", cor: "vcacbac", box: $("ab1") }, { txt: "CERTA", cor: "vvvvv", box: $("ab2") }];
  const q = linhas.map(l => l.txt.split("").map(() => { const d = document.createElement("div"); d.className = "q"; l.box.appendChild(d); return d; }));

  // 1. quadrados vazios caem
  q.flat().forEach((d, i) => d.animate([{ opacity: 0, transform: "translateY(-40px) scale(.6)" }, { opacity: 1, transform: "translateY(0) scale(1)" }], { duration: 380, delay: i * 45, easing: "cubic-bezier(.3,1.5,.6,1)", fill: "forwards" }));
  await esperar(12 * 45 + 300); if (acabou) return;

  const digitar = async (li, passo) => {
    for (let i = 0; i < q[li].length; i++) {
      if (acabou) return;
      const d = q[li][i]; d.textContent = linhas[li].txt[i]; d.style.borderColor = "var(--brown)";
      d.animate([{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 130 });
      await esperar(passo);
    }
  };
  const virar = async (li, passo) => {
    for (let i = 0; i < q[li].length; i++) {
      if (acabou) return;
      const d = q[li][i], cor = linhas[li].cor[i];
      const ida = d.animate([{ transform: "perspective(400px) rotateX(0)" }, { transform: "perspective(400px) rotateX(-90deg)" }], { duration: 180, easing: "ease-in", fill: "forwards" });
      ida.onfinish = () => {
        d.style.borderColor = ""; if (cor !== "b") d.classList.add(cor);
        d.animate([{ transform: "perspective(400px) rotateX(-90deg)" }, { transform: "perspective(400px) rotateX(0)" }], { duration: 180, easing: "ease-out" });
        ida.cancel();
      };
      await esperar(passo);
    }
  };

  // 2. digita PALAVRA e vira
  await digitar(0, 75); if (acabou) return;
  await esperar(120);
  await virar(0, 110); if (acabou) return;
  // 3. digita CERTA e vira tudo verde
  await esperar(250);
  await digitar(1, 70); if (acabou) return;
  await esperar(120);
  await virar(1, 110); if (acabou) return;
  await esperar(420);
  // 4. pulinho de vitória
  q[1].forEach((d, i) => d.animate([{ transform: "translateY(0)" }, { transform: "translateY(-28%)", offset: .35 }, { transform: "translateY(0)", offset: .55 }, { transform: "translateY(-9%)", offset: .7 }, { transform: "translateY(0)" }], { duration: 550, delay: i * 80 }));
  $("abV").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: "forwards" });
  await esperar(1100);
  sair();
})();
}
