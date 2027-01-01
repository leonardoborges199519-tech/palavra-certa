// Painel do criador. Só funciona para contas marcadas em admins/<uid> no banco;
// as regras do Firebase bloqueiam qualquer outra pessoa, mesmo que ela abra esta página.
(function () {
  firebase.initializeApp({
    apiKey: "AIzaSyBuzbpVJvclPp5nWCY2DCzNr5Tf1aW3ZPI",
    authDomain: "palavracerta-f93ba.firebaseapp.com",
    databaseURL: "https://palavracerta-f93ba-default-rtdb.firebaseio.com",
    projectId: "palavracerta-f93ba",
    storageBucket: "palavracerta-f93ba.appspot.com",
    messagingSenderId: "359438206138",
    appId: "1:359438206138:web:7f6d289058b8599426f4f3"
  });
  const auth = firebase.auth(), db = firebase.database();
  auth.languageCode = "pt";
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ler = async c => (await db.ref(c).once("value")).val();
  const dia = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const hora = t => t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  const NOMES = { solo: "Solo", dueto: "Dueto", quarteto: "Quarteto", tema: "Tema do dia", sobrev: "Sobrevivência", emb: "Embaralhada", rel10s: "Relógio", relogio: "Relógio 2 min" };
  const LINHAS = { tema: 6, solo: 6, dueto: 7, quarteto: 9 };
  // botão que pede um segundo clique antes de fazer algo que não dá para desfazer
  function confirmar(b, texto, acao) {
    b.addEventListener("click", async () => {
      if (!b.dataset.ok) { b.dataset.ok = "1"; b.dataset.orig = b.textContent; b.textContent = texto; setTimeout(() => { if (b.isConnected && b.dataset.ok) { delete b.dataset.ok; b.textContent = b.dataset.orig; } }, 5000); return; }
      delete b.dataset.ok; b.disabled = true;
      try { await acao(); } finally { if (b.isConnected) { b.disabled = false; b.textContent = b.dataset.orig; } }
    });
  }

  $("bEntrar").addEventListener("click", async () => {
    $("entrarNota").textContent = "";
    try { await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); }
    catch (e) { $("entrarNota").textContent = e.code === "auth/popup-closed-by-user" ? "A janela foi fechada antes de terminar." : "Não deu para entrar agora."; }
  });

  auth.onAuthStateChanged(async u => {
    $("painel").hidden = true; $("entrar").hidden = true;
    if (!u) { $("quem").textContent = ""; $("entrar").hidden = false; return; }
    $("quem").innerHTML = `${esc(u.email || u.displayName || "")} · <a href="#" id="sair" style="font-size:14px">Sair</a>`;
    $("sair").addEventListener("click", e => { e.preventDefault(); auth.signOut(); });
    let ok = false;
    try { ok = (await ler("admins/" + u.uid)) === true; } catch (e) {}
    if (!ok) {
      $("entrarMsg").innerHTML = `Esta conta não é de admin.<br><small>Código da conta: <code>${esc(u.uid)}</code></small>`;
      $("bEntrar").hidden = true; $("entrar").hidden = false; return;
    }
    $("painel").hidden = false;
    carregarNumeros(); carregarRecado(); carregarTurn(); carregarAvisos(); carregarDenuncias(); desenharRanking("solo"); ouvirCampeonatos(); carregarContas(u.uid);
  });

  async function carregarNumeros() {
    const dias = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); dias.push(dia(d)); }
    const cont = await Promise.all(dias.map(d => ler("contagem/" + d).catch(() => null)));
    const jogos = cont.map(c => (c && c.jogos) || 0), pessoas = cont.map(c => c && c.jogadores ? Object.keys(c.jogadores).length : 0);
    let contas = "?", ativas = "?", salas = "?";
    try {
      const us = (await ler("usuarios")) || {}; const lista = Object.values(us);
      contas = lista.length; ativas = lista.filter(x => x.perfil && x.perfil.visto > Date.now() - 7 * 864e5).length;
    } catch (e) {}
    try {
      const s = (await ler("salas_v2")) || {}; const agora = Date.now();
      salas = Object.values(s).filter(x => x && x.jogadores && Object.values(x.jogadores).some(j => j.visto > agora - 10 * 60000)).length;
    } catch (e) {}
    const semana = new Set(); cont.forEach(c => c && c.jogadores && Object.keys(c.jogadores).forEach(k => semana.add(k)));
    $("numeros").innerHTML = [
      [jogos[6], "partidas hoje"], [pessoas[6], "aparelhos jogaram hoje"], [semana.size, "aparelhos na semana"],
      [contas, "contas criadas"], [ativas, "contas ativas na semana"], [salas, "salas online agora"]
    ].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join("");
    const max = Math.max(1, ...jogos);
    $("barras").innerHTML = jogos.map((n, i) => `<div class="c"><i>${n}</i><div class="b" style="height:${Math.round(n / max * 100)}%"></div><small>${dias[i].slice(8)}/${dias[i].slice(5, 7)}</small></div>`).join("");
  }

  async function carregarRecado() {
    const r = await ler("config/recado").catch(() => null);
    $("recado").value = r && r.texto ? r.texto : "";
    $("recadoNota").textContent = r && r.texto ? "No ar desde " + hora(r.t) : "Sem recado no momento.";
  }
  $("bRecado").addEventListener("click", async () => {
    const texto = $("recado").value.trim();
    if (!texto) return ($("recadoNota").textContent = "Escreva o recado primeiro.");
    try { await db.ref("config/recado").set({ texto, t: Date.now() }); $("recadoNota").textContent = "Publicado! Aparece no menu de todo mundo."; }
    catch (e) { $("recadoNota").textContent = "Não deu para publicar."; }
  });
  confirmar($("bTirar"), "Clique de novo para tirar", async () => {
    try { await db.ref("config/recado").remove(); $("recado").value = ""; $("recadoNota").textContent = "Recado tirado do menu."; }
    catch (e) { $("recadoNota").textContent = "Não deu para tirar."; }
  });

  const TURN_URLS = ["turn:global.relay.metered.ca:80", "turn:global.relay.metered.ca:80?transport=tcp", "turn:global.relay.metered.ca:443", "turns:global.relay.metered.ca:443?transport=tcp"];
  async function carregarTurn() {
    const r = await ler("config/turn").catch(() => null);
    $("tUser").value = ""; $("tSenha").value = "";
    $("tCf").value = r && r.cf ? r.cf : "";
    $("turnNota").textContent = r && r.cf ? "Usando a Cloudflare desde " + hora(r.tcf) + (r.chave || r.u ? " (Metered de reserva)." : ".") : (r && (r.u || r.chave) ? "Usando a Metered desde " + hora(r.t) + "." : "Ainda não configurado: a voz só funciona quando os jogadores estão na mesma rede.");
  }
  // testa de verdade: tenta pegar um endereço de repasse no servidor TURN com esse usuário e senha
  function testarTurn(u, p, urls) {
    return new Promise(res => {
      let pc; try { pc = new RTCPeerConnection({ iceServers: [{ urls: urls || TURN_URLS, username: u, credential: p }], iceTransportPolicy: "relay" }); } catch (e) { return res(false); }
      const fim = ok => { try { pc.close(); } catch (e) {} res(ok); };
      const tempo = setTimeout(() => fim(false), 9000);
      pc.onicecandidate = e => { if (e.candidate && / relay /.test(e.candidate.candidate)) { clearTimeout(tempo); fim(true); } };
      pc.createDataChannel("teste");
      pc.createOffer().then(o => pc.setLocalDescription(o)).catch(() => fim(false));
    });
  }
  $("bCf").addEventListener("click", async () => {
    const cf = $("tCf").value.trim();
    if (!/^https:\/\/[a-z0-9.-]+\.workers\.dev(\/.*)?$/i.test(cf)) return ($("turnNota").textContent = "Cole o endereço do Worker (termina em .workers.dev).");
    $("turnNota").textContent = "Testando a Cloudflare…";
    try {
      const r = await fetch(cf, { cache: "no-store" });
      const j = r.ok ? await r.json() : null;
      const turn = j && Array.isArray(j.iceServers) ? j.iceServers.find(x => x.username) : null;
      if (!turn) return ($("turnNota").textContent = "O Worker não devolveu credenciais (" + (j && j.erro ? j.erro : "erro " + r.status) + "). Confira as chaves no Worker.");
      const ok = await testarTurn(turn.username, turn.credential, [].concat(turn.urls));
      if (!ok) return ($("turnNota").textContent = "O Worker respondeu, mas o servidor não conectou. Tente de novo em 1 minuto.");
      await db.ref("config/turn").update({ cf, tcf: Date.now() });
      $("turnNota").textContent = "Pronto! Cloudflare testada e salva. A voz usa ela a partir de agora (a Metered fica de reserva).";
    } catch (e) { $("turnNota").textContent = "Não deu para testar: confira o endereço do Worker."; }
  });
  $("bTurn").addEventListener("click", async () => {
    const u = $("tUser").value.trim(), p = $("tSenha").value.trim();
    if (u.length < 4 || p.length < 4) return ($("turnNota").textContent = "Cole o Username e o Password da credencial.");
    $("turnNota").textContent = "Testando a conexão com a Metered…";
    const ok = await testarTurn(u, p);
    if (!ok) return ($("turnNota").textContent = "Não conectou: confira o Username e o Password (sem espaços).");
    try {
      await db.ref("config/turn").set({ u, p, urls: TURN_URLS, t: Date.now() });
      $("tUser").value = ""; $("tSenha").value = "";
      $("turnNota").textContent = "Pronto! Servidor de voz testado e salvo. Vale para quem entrar na voz a partir de agora.";
    } catch (e) { $("turnNota").textContent = "Conectou, mas não deu para salvar. Confira se você está na conta de admin."; }
  });

  async function carregarAvisos() {
    const el = $("avisos");
    let v = null; try { v = await ler("avisos"); } catch (e) { el.innerHTML = `<p class="muted">Não deu para carregar.</p>`; return; }
    const lista = Object.entries(v || {}).map(([p, x]) => { const a = Object.values(x || {}); return { p, n: a.length, ult: Math.max(0, ...a.map(y => y.quando || 0)) }; }).sort((a, b) => b.n - a.n || b.ult - a.ult);
    if (!lista.length) { el.innerHTML = `<p class="muted">Nenhum aviso. 👍</p>`; return; }
    el.innerHTML = `<table><tr><th>Palavra</th><th>Avisos</th><th>Último</th><th></th></tr>${lista.map(x => `<tr><td><b>${esc(x.p)}</b></td><td class="n">${x.n}</td><td class="n">${hora(x.ult)}</td><td><button class="x" data-p="${esc(x.p)}" title="Marcar como visto">✓</button></td></tr>`).join("")}</table>`;
    el.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", async () => { try { await db.ref("avisos/" + b.dataset.p).remove(); carregarAvisos(); } catch (e) {} }));
  }

  // nomes denunciados nas partidas com desconhecidos
  async function carregarDenuncias() {
    const el = $("denuncias"); if (!el) return;
    let v = null; try { v = await ler("denuncias"); } catch (e) { el.innerHTML = `<p class="muted">Não deu para carregar. Confira se as regras novas do banco já foram publicadas.</p>`; return; }
    const por = {};
    for (const [k, x] of Object.entries(v || {})) { const c = (x.nome || "?") + "|" + (x.id || ""); (por[c] = por[c] || { nome: x.nome, ks: [], ult: 0 }).ks.push(k); por[c].ult = Math.max(por[c].ult, x.t || 0); }
    const lista = Object.values(por).sort((a, b) => b.ks.length - a.ks.length || b.ult - a.ult);
    if (!lista.length) { el.innerHTML = `<p class="muted">Nenhuma denúncia. 👍</p>`; return; }
    el.innerHTML = `<table><tr><th>Nome</th><th>Vezes</th><th>Última</th><th></th></tr>${lista.map((x, i) => `<tr><td><b>${esc(x.nome || "Jogador")}</b></td><td class="n">${x.ks.length}</td><td class="n">${hora(x.ult)}</td><td><button class="x" data-i="${i}" title="Já vi" aria-label="Marcar como vista">✓</button></td></tr>`).join("")}</table>`;
    el.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", async () => { try { for (const k of lista[b.dataset.i].ks) await db.ref("denuncias/" + k).remove(); carregarDenuncias(); } catch (e) {} }));
  }

  async function desenharRanking(m) {
    $("rkTabs").innerHTML = Object.keys(NOMES).map(x => `<button data-m="${x}" aria-pressed="${x === m}">${NOMES[x]}</button>`).join("");
    $("rkTabs").querySelectorAll("button").forEach(b => b.addEventListener("click", () => desenharRanking(b.dataset.m)));
    const el = $("ranking"); el.innerHTML = `<p class="muted">Carregando…</p>`;
    let v = null; try { v = await ler(`ranking/${dia()}/${m}`); } catch (e) { el.innerHTML = `<p class="muted">Não deu para carregar.</p>`; return; }
    const lista = Object.entries(v || {}).map(([id, x]) => Object.assign({ id }, x));
    if (["relogio", "rel10s", "sobrev", "emb"].includes(m)) lista.sort((a, b) => (b.pontos || 0) - (a.pontos || 0));
    else lista.sort((a, b) => (b.venceu ? 1 : 0) - (a.venceu ? 1 : 0) || (a.tentativas || 99) - (b.tentativas || 99) || (a.tempo || 0) - (b.tempo || 0));
    if (!lista.length) { el.innerHTML = `<p class="muted">Ninguém jogou ${NOMES[m]} do dia ainda hoje.</p>`; return; }
    const res = x => ["relogio", "rel10s", "sobrev", "emb"].includes(m) ? `${x.pontos || 0} palavra(s)` : x.venceu ? `${x.tentativas}/${LINHAS[m]}` : "não acertou";
    el.innerHTML = `<table><tr><th>#</th><th>Nome</th><th>Resultado</th><th>Hora</th><th>Conta</th><th></th></tr>${lista.map((x, i) => `<tr><td class="n">${i + 1}º</td><td>${esc(x.nome || "Jogador")}${x.criador ? " 👑" : ""}</td><td class="n">${res(x)}</td><td class="n">${hora(x.t)}</td><td class="muted">${x.id.startsWith("u_") ? "sim" : "não"}</td><td><button class="x" data-id="${esc(x.id)}" title="Tirar do ranking">🗑</button></td></tr>`).join("")}</table><p class="nota" id="rkNota">Para tirar alguém (nome ofensivo ou trapaça), clique na lixeira duas vezes.</p>`;
    el.querySelectorAll("[data-id]").forEach(b => confirmar(b, "❗", async () => {
      try { await db.ref(`ranking/${dia()}/${m}/${b.dataset.id}`).remove(); desenharRanking(m); } catch (e) { $("rkNota").textContent = "Não deu para tirar."; }
    }));
  }

  // ================== Dar moedas ==================
  let contas = [], escolhido = null, meuUid = null, ordem = "visto";
  const TODAS = "*todas*";
  const somaVals = o => Object.values(o || {}).reduce((a, b) => a + (+b || 0), 0);
  const num = n => n.toLocaleString("pt-BR");
  // saldo = ganhos − gastos da carteira guardada na nuvem; "a receber" = presentes que a conta ainda não pegou
  function moedasDe(x, pres) {
    const c = x && x.dados && x.dados.carteira, g = (c && c.g) || {};
    let receber = 0;
    for (const [k, p] of Object.entries(pres || {})) if (p && isFinite(p.v) && !(("pres|" + k) in g)) receber += Math.round(p.v);
    return { saldo: c ? somaVals(c.g) - somaVals(c.s) : null, receber };
  }
  async function carregarContas(uid) {
    meuUid = uid;
    try {
      const us = (await ler("usuarios")) || {};
      let pres = {}; try { pres = (await ler("presentes")) || {}; } catch (e) {}
      contas = Object.entries(us).map(([id, x]) => Object.assign({ id, nome: (x.perfil && x.perfil.nome) || "Sem nome", visto: (x.perfil && x.perfil.visto) || 0 }, moedasDe(x, pres[id])));
    } catch (e) { contas = []; }
    desenharContas(); carregarHist();
  }
  $("pOrdem").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    ordem = b.dataset.o;
    $("pOrdem").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
    desenharContas();
  }));
  function textoMoedas(c) {
    if (c.saldo == null && !c.receber) return "🪙 —";
    return `🪙 ${num(c.saldo || 0)}${c.receber ? ` (${c.receber > 0 ? "+" : "−"}${num(Math.abs(c.receber))} a receber)` : ""}`;
  }
  function desenharContas() {
    const q = $("pBusca").value.trim().toLowerCase();
    const eu = contas.find(c => c.id === meuUid) || {};
    const total = contas.reduce((a, c) => a + (c.saldo || 0), 0);
    const outras = contas.filter(c => c.id !== meuUid && (!q || c.nome.toLowerCase().includes(q)))
      .sort(ordem === "moedas" ? (a, b) => ((b.saldo || 0) + b.receber) - ((a.saldo || 0) + a.receber) || b.visto - a.visto : (a, b) => b.visto - a.visto);
    const lista = [Object.assign({}, eu, { id: meuUid, nome: "Eu mesmo (sua conta de admin)", visto: 0 }), { id: TODAS, nome: `Todas as contas (${contas.length})`, visto: 0, extra: `🪙 ${num(total)} no total` }, ...outras].filter(c => c.id);
    $("pContas").innerHTML = lista.map(c => `<button data-c="${esc(c.id)}" aria-pressed="${c.id === escolhido}"><span>${esc(c.nome)}</span><small>${c.extra ? esc(c.extra) : esc(textoMoedas(c))}${c.visto ? " · visto " + hora(c.visto) : ""}</small></button>`).join("") || `<p class="muted">Nenhuma conta com esse nome.</p>`;
    $("pContas").querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { escolhido = b.dataset.c; desenharContas(); botaoDar(); }));
  }
  function nomeDe(id) { if (id === TODAS) return "todas as contas"; if (id === meuUid) return "você"; const c = contas.find(x => x.id === id); return c ? c.nome : "a conta"; }
  function botaoDar() {
    const v = parseInt($("pValor").value, 10) || 0, tirar = $("pTirar").checked;
    $("bDar").disabled = !escolhido || v < 1;
    $("bDar").classList.toggle("p", tirar);
    $("bDar").textContent = !escolhido ? "Escolha uma conta" : tirar ? `Tirar 🪙 ${v || 0} de ${nomeDe(escolhido)}` : `Dar 🪙 ${v || 0} para ${nomeDe(escolhido)}`;
    delete $("bDar").dataset.ok;
  }
  $("pBusca").addEventListener("input", desenharContas);
  $("pValor").addEventListener("input", botaoDar);
  $("pTirar").addEventListener("change", botaoDar);
  $("bDar").addEventListener("click", async () => {
    const b = $("bDar"), tirar = $("pTirar").checked, v0 = Math.max(1, Math.min(100000, parseInt($("pValor").value, 10) || 0)), v = tirar ? -v0 : v0, msg = $("pMsg").value.trim();
    if (!escolhido) return;
    if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = tirar ? `Confirmar: tirar 🪙 ${v0} de ${nomeDe(escolhido)}?` : `Confirmar: 🪙 ${v0} para ${nomeDe(escolhido)}?`; return; }
    delete b.dataset.ok; b.disabled = true;
    const chave = "p" + Date.now().toString(36), reg = { v, t: Date.now() }; if (msg) reg.msg = msg;
    const alvos = escolhido === TODAS ? contas.map(c => c.id) : [escolhido];
    try {
      const upd = {}; alvos.forEach(id => upd[`${id}/${chave}`] = reg);
      await db.ref("presentes").update(upd);
      $("presNota").textContent = (tirar ? `Pronto! Tirou 🪙 ${v0} de ${nomeDe(escolhido)}` : `Pronto! 🪙 ${v0} para ${nomeDe(escolhido)}`) + `${alvos.length > 1 ? ` (${alvos.length} contas)` : ""}.`;
      $("pMsg").value = ""; carregarContas(meuUid);
    } catch (e) { $("presNota").textContent = "Não deu para enviar. Confira se você está na conta de admin."; }
    botaoDar();
  });
  async function carregarHist() {
    try {
      const v = (await ler("presentes")) || {}, lista = [];
      for (const [id, ps] of Object.entries(v)) for (const [k, p] of Object.entries(ps || {})) lista.push(Object.assign({ id, k }, p));
      // presentes para todas as contas aparecem uma vez só
      const grupos = {}; lista.forEach(p => { (grupos[p.k] = grupos[p.k] || []).push(p); });
      const linhas = Object.values(grupos).map(g => ({ t: g[0].t, v: g[0].v, msg: g[0].msg, para: g.length > 1 ? `${g.length} contas` : nomeDe(g[0].id) })).sort((a, b) => b.t - a.t).slice(0, 15);
      $("pHist").innerHTML = linhas.length ? `<table><tr><th>Quando</th><th>Para</th><th>Moedas</th><th>Mensagem</th></tr>${linhas.map(l => `<tr><td class="n">${hora(l.t)}</td><td>${esc(l.para)}</td><td class="n" style="color:${l.v < 0 ? "var(--perigo)" : "inherit"}">🪙 ${l.v > 0 ? "+" : "−"}${Math.abs(l.v)}</td><td class="muted">${esc(l.msg || "")}</td></tr>`).join("")}</table>` : `<p class="muted">Nenhum presente enviado ainda.</p>`;
    } catch (e) { $("pHist").innerHTML = `<p class="muted">Não deu para carregar.</p>`; }
  }

  // ================== Campeonatos ==================
  const MODOS = { solo: { nome: "Solo", linhas: 6 }, dueto: { nome: "Dueto", linhas: 7 }, quarteto: { nome: "Quarteto", linhas: 9 } };
  const MED = ["🥇", "🥈", "🥉"];
  let camps = {}, editando = null;
  const paraInput = t => { const d = new Date(t - new Date(t).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  const deInput = v => v ? new Date(v).getTime() : 0;
  const estado = c => Date.now() < c.inicio ? "breve" : Date.now() <= c.fim ? "ativo" : "fim";
  const pontosPalavra = (c, x) => !x || !x.fim ? 0 : c.tipo === "relampago" ? (x.pts || 0) : x.ok ? Math.max(2, MODOS[c.modo].linhas - (x.tent || MODOS[c.modo].linhas) + 2) : 0;
  function classificar(c, v) {
    return Object.keys(v || {}).map(id => {
      const r = (v[id] && v[id].r) || {}; let pts = 0, feitas = 0, tempo = 0, ult = 0;
      for (const i in r) if (r[i] && r[i].fim) { feitas++; pts += pontosPalavra(c, r[i]); tempo += Math.max(0, r[i].fim - (r[i].ini || r[i].fim)); ult = Math.max(ult, r[i].fim); }
      return { id, nome: v[id].nome || "Jogador", av: v[id].av || "", pts, feitas, tempo, ult, comecou: Object.keys(r).length };
    }).filter(x => x.comecou).sort((a, b) => b.pts - a.pts || (c.tipo === "relampago" ? a.ult - b.ult : a.tempo - b.tempo));
  }
  function ouvirCampeonatos() {
    db.ref("campeonatos").on("value", s => { camps = s.val() || {}; desenharCamps(); });
    const agora = new Date(); agora.setMinutes(0, 0, 0); agora.setHours(agora.getHours() + 1);
    $("cIni").value = paraInput(agora.getTime()); $("cFim").value = paraInput(agora.getTime() + 7 * 864e5);
  }
  async function desenharCamps() {
    const el = $("campLista");
    const lista = Object.entries(camps).map(([id, c]) => Object.assign({ id }, c)).sort((a, b) => b.inicio - a.inicio);
    if (!lista.length) { el.innerHTML = `<p class="muted">Nenhum campeonato ainda. Crie o primeiro aqui embaixo.</p>`; return; }
    el.innerHTML = lista.map(c => `<div class="campItem"><h3>${esc(c.nome)}<span class="st ${estado(c)}">${{ ativo: "VALENDO", breve: "EM BREVE", fim: "ENCERRADO" }[estado(c)]}</span></h3>
      <div class="muted" style="font-size:14px">${c.tipo === "relampago" ? "⚡ Relâmpago (Contra o relógio)" : `${c.qtd} palavras do ${MODOS[c.modo].nome}`} · ${hora(c.inicio)} até ${hora(c.fim)} · prêmio ${MED.map((m, i) => `${m} ${(c.premios || [])[i] || 0}`).join(" ")}</div>
      <div class="rkCamp" id="rk-${c.id}"><span class="muted">Carregando participantes…</span></div>
      <div class="linha"><button class="bt s" data-edit="${c.id}">Editar</button>${estado(c) !== "fim" ? `<button class="bt s" data-enc="${c.id}">Encerrar agora</button>` : ""}<button class="bt p" data-del="${c.id}">Apagar</button></div></div>`).join("");
    el.querySelectorAll("[data-edit]").forEach(b => b.addEventListener("click", () => editar(b.dataset.edit)));
    el.querySelectorAll("[data-enc]").forEach(b => confirmar(b, "Clique de novo para encerrar", async () => { await db.ref(`campeonatos/${b.dataset.enc}/fim`).set(Date.now() - 1000); $("campNota").textContent = "Campeonato encerrado. O top 3 recebe o prêmio em até 15 minutos, quando abrir o jogo."; }));
    el.querySelectorAll("[data-del]").forEach(b => confirmar(b, "Apaga tudo! Clique de novo", async () => { await db.ref("camp_res/" + b.dataset.del).remove(); await db.ref("campeonatos/" + b.dataset.del).remove(); $("campNota").textContent = "Campeonato apagado."; }));
    for (const c of lista) {
      try {
        const cl = classificar(c, await ler("camp_res/" + c.id)), box = $("rk-" + c.id); if (!box) continue;
        box.innerHTML = cl.length ? `<table><tr><th>#</th><th>Jogador</th><th>Pontos</th><th>${c.tipo === "relampago" ? "" : "Palavras"}</th><th></th></tr>${cl.slice(0, 15).map((x, i) => `<tr><td class="n">${i < 3 ? MED[i] : (i + 1) + "º"}</td><td>${esc(x.av ? x.av + " " : "")}${esc(x.nome)}</td><td class="n">${x.pts}</td><td class="n">${c.tipo === "relampago" ? "" : x.feitas + "/" + c.qtd}</td><td><button class="x" data-tira="${c.id}|${esc(x.id)}" title="Tirar do campeonato">🗑</button></td></tr>`).join("")}</table><p class="nota">${cl.length} participante(s)</p>` : `<span class="muted">Ninguém jogou ainda.</span>`;
        box.querySelectorAll("[data-tira]").forEach(b => confirmar(b, "❗", async () => { const [cid, uid] = b.dataset.tira.split("|"); await db.ref(`camp_res/${cid}/${uid}`).remove(); desenharCamps(); }));
      } catch (e) {}
    }
  }
  function editar(id) {
    const c = camps[id]; if (!c) return;
    editando = id;
    $("cNome").value = c.nome || ""; $("cDesc").value = c.desc || ""; $("cTipo").value = c.tipo || "rodadas";
    $("cModo").value = c.modo || "solo"; $("cQtd").value = c.qtd || 10;
    $("cIni").value = paraInput(c.inicio); $("cFim").value = paraInput(c.fim);
    [1, 2, 3].forEach(i => $("cP" + i).value = (c.premios || [])[i - 1] || 0);
    $("campFormT").textContent = "Editando: " + c.nome; $("bCampSalvar").textContent = "Salvar alterações"; $("bCampCancelar").hidden = false;
    $("cRodadas").hidden = $("cTipo").value === "relampago";
    $("campNota").textContent = estado(c) !== "breve" ? "Atenção: o campeonato já começou. Mudar o tipo, o modo ou a quantidade de palavras bagunça os resultados de quem já jogou." : "";
    $("secCamp").scrollIntoView({ behavior: "smooth" });
  }
  function limparForm() {
    editando = null; $("cNome").value = ""; $("cDesc").value = "";
    $("campFormT").textContent = "Novo campeonato"; $("bCampSalvar").textContent = "Criar campeonato"; $("bCampCancelar").hidden = true;
  }
  $("cTipo").addEventListener("change", () => { $("cRodadas").hidden = $("cTipo").value === "relampago"; });
  $("bCampCancelar").addEventListener("click", () => { limparForm(); $("campNota").textContent = ""; });
  $("bCampSalvar").addEventListener("click", async () => {
    const nota = t => $("campNota").textContent = t;
    const c = {
      nome: $("cNome").value.trim(), desc: $("cDesc").value.trim(), tipo: $("cTipo").value,
      modo: $("cModo").value, qtd: Math.max(1, Math.min(30, parseInt($("cQtd").value, 10) || 1)),
      inicio: deInput($("cIni").value), fim: deInput($("cFim").value),
      premios: [1, 2, 3].map(i => Math.max(0, Math.min(100000, parseInt($("cP" + i).value, 10) || 0)))
    };
    if (!c.nome) return nota("Dê um nome ao campeonato.");
    if (!c.inicio || !c.fim || c.fim <= c.inicio) return nota("Confira as datas: o fim precisa ser depois do começo.");
    if (c.tipo === "relampago") { c.modo = "solo"; c.qtd = 1; }
    if (!c.desc) delete c.desc;
    try {
      if (editando) { await db.ref("campeonatos/" + editando).update(Object.assign(c, c.desc ? {} : { desc: null })); nota("Alterações salvas!"); }
      else { c.seed = Math.floor(Math.random() * 2147483646) + 1; c.criado = Date.now(); await db.ref("campeonatos").push(c); nota("Campeonato criado! Ele já aparece no menu do jogo."); }
      limparForm();
    } catch (e) { nota("Não deu para salvar. Confira se você está na conta de admin."); }
  });

  confirmar($("bLimpar"), "Clique de novo para apagar", async () => {
    $("limparNota").textContent = "Procurando salas antigas…";
    try {
      const s = (await ler("salas_v2")) || {}, limite = Date.now() - 864e5, apagar = {};
      for (const [c, x] of Object.entries(s)) {
        if (c === "FILA") continue; // fila da partida rápida e salas abertas
        if (c.startsWith("D_")) { // resultados do Desafie um amigo: guarda por 30 dias
          if (Math.max(0, ...Object.values((x && x.res) || {}).map(r => r.t || 0)) < Date.now() - 30 * 864e5) apagar[c] = null;
          continue;
        }
        const criado = x && x.sala && x.sala.criado || 0;
        const visto = Math.max(0, ...Object.values((x && x.jogadores) || {}).map(j => j.visto || 0));
        if (Math.max(criado, visto) < limite) apagar[c] = null;
      }
      const n = Object.keys(apagar).length;
      if (n) await db.ref("salas_v2").update(apagar);
      $("limparNota").textContent = n ? `Pronto: ${n} sala(s) antiga(s) apagada(s).` : "Nenhuma sala antiga para apagar.";
      carregarNumeros();
    } catch (e) { $("limparNota").textContent = "Não deu para limpar agora."; }
  });
})();
