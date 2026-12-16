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
  const NOMES = { solo: "Solo", dueto: "Dueto", quarteto: "Quarteto", relogio: "Relógio" };
  const LINHAS = { solo: 6, dueto: 7, quarteto: 9 };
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
    carregarNumeros(); carregarRecado(); carregarAvisos(); desenharRanking("solo");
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

  async function carregarAvisos() {
    const el = $("avisos");
    let v = null; try { v = await ler("avisos"); } catch (e) { el.innerHTML = `<p class="muted">Não deu para carregar.</p>`; return; }
    const lista = Object.entries(v || {}).map(([p, x]) => { const a = Object.values(x || {}); return { p, n: a.length, ult: Math.max(0, ...a.map(y => y.quando || 0)) }; }).sort((a, b) => b.n - a.n || b.ult - a.ult);
    if (!lista.length) { el.innerHTML = `<p class="muted">Nenhum aviso. 👍</p>`; return; }
    el.innerHTML = `<table><tr><th>Palavra</th><th>Avisos</th><th>Último</th><th></th></tr>${lista.map(x => `<tr><td><b>${esc(x.p)}</b></td><td class="n">${x.n}</td><td class="n">${hora(x.ult)}</td><td><button class="x" data-p="${esc(x.p)}" title="Marcar como visto">✓</button></td></tr>`).join("")}</table>`;
    el.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", async () => { try { await db.ref("avisos/" + b.dataset.p).remove(); carregarAvisos(); } catch (e) {} }));
  }

  async function desenharRanking(m) {
    $("rkTabs").innerHTML = Object.keys(NOMES).map(x => `<button data-m="${x}" aria-pressed="${x === m}">${NOMES[x]}</button>`).join("");
    $("rkTabs").querySelectorAll("button").forEach(b => b.addEventListener("click", () => desenharRanking(b.dataset.m)));
    const el = $("ranking"); el.innerHTML = `<p class="muted">Carregando…</p>`;
    let v = null; try { v = await ler(`ranking/${dia()}/${m}`); } catch (e) { el.innerHTML = `<p class="muted">Não deu para carregar.</p>`; return; }
    const lista = Object.entries(v || {}).map(([id, x]) => Object.assign({ id }, x));
    if (m === "relogio") lista.sort((a, b) => (b.pontos || 0) - (a.pontos || 0));
    else lista.sort((a, b) => (b.venceu ? 1 : 0) - (a.venceu ? 1 : 0) || (a.tentativas || 99) - (b.tentativas || 99) || (a.tempo || 0) - (b.tempo || 0));
    if (!lista.length) { el.innerHTML = `<p class="muted">Ninguém jogou ${NOMES[m]} do dia ainda hoje.</p>`; return; }
    const res = x => m === "relogio" ? `${x.pontos || 0} palavra(s)` : x.venceu ? `${x.tentativas}/${LINHAS[m]}` : "não acertou";
    el.innerHTML = `<table><tr><th>#</th><th>Nome</th><th>Resultado</th><th>Hora</th><th>Conta</th><th></th></tr>${lista.map((x, i) => `<tr><td class="n">${i + 1}º</td><td>${esc(x.nome || "Jogador")}${x.criador ? " 👑" : ""}</td><td class="n">${res(x)}</td><td class="n">${hora(x.t)}</td><td class="muted">${x.id.startsWith("u_") ? "sim" : "não"}</td><td><button class="x" data-id="${esc(x.id)}" title="Tirar do ranking">🗑</button></td></tr>`).join("")}</table><p class="nota" id="rkNota">Para tirar alguém (nome ofensivo ou trapaça), clique na lixeira duas vezes.</p>`;
    el.querySelectorAll("[data-id]").forEach(b => confirmar(b, "❗", async () => {
      try { await db.ref(`ranking/${dia()}/${m}/${b.dataset.id}`).remove(); desenharRanking(m); } catch (e) { $("rkNota").textContent = "Não deu para tirar."; }
    }));
  }

  confirmar($("bLimpar"), "Clique de novo para apagar", async () => {
    $("limparNota").textContent = "Procurando salas antigas…";
    try {
      const s = (await ler("salas_v2")) || {}, limite = Date.now() - 864e5, apagar = {};
      for (const [c, x] of Object.entries(s)) {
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
