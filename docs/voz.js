// Chat de voz do modo online.
// A voz vai direto de um jogador para o outro (WebRTC). O Firebase só serve para os
// aparelhos combinarem a conexão (pasta salas_v2/<sala>/voz). Nada é gravado.
const Voz = (() => {
  const STUN = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
  let ICE = { iceServers: STUN }, iceCache = null;
  // Servidor de repasse (TURN) da Metered: usado quando a ligação direta falha (4G, CGNAT, outra rede).
  // O admin guarda o nome do app e a chave em config/turn; aqui só buscamos credenciais temporárias.
  async function servidoresIce() {
    if (iceCache && Date.now() - iceCache.t < 50 * 60e3) return iceCache.v;
    let v = STUN;
    try {
      const c = (await firebase.database().ref("config/turn").once("value")).val();
      if (c && c.cf) { // Cloudflare (preferido): o Worker devolve credenciais temporárias
        const r = await fetch(c.cf, { cache: "no-store" });
        const j = r.ok ? await r.json() : null;
        if (j && Array.isArray(j.iceServers) && j.iceServers.length) { iceCache = { t: Date.now(), v: j.iceServers }; return j.iceServers; }
      }
      if (c && c.u && c.p) {
        v = STUN.concat([{ urls: c.urls || ["turn:global.relay.metered.ca:80", "turn:global.relay.metered.ca:80?transport=tcp", "turn:global.relay.metered.ca:443", "turns:global.relay.metered.ca:443?transport=tcp"], username: c.u, credential: c.p }]);
      } else if (c && c.app && c.chave) {
        const r = await fetch("https://" + encodeURIComponent(c.app) + ".metered.live/api/v1/turn/credentials?apiKey=" + encodeURIComponent(c.chave));
        const lista = r.ok ? await r.json() : null;
        if (Array.isArray(lista) && lista.length) v = STUN.concat(lista);
      }
    } catch (e) {}
    iceCache = { t: Date.now(), v };
    return v;
  }
  let ref = null, meu = "", stream = null, mudo = false, ativo = false, aoMudar = () => {};
  let membros = {}, ctx = null, laco = 0, meuMedidor = null;
  const pcs = {}; // id do jogador -> { pc, audio, an, fila }

  const suportado = () => !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  async function ligar(cod, meuId, cb, comMic) {
    if (ativo) return !!stream;
    if (!suportado()) throw new Error("sem suporte");
    if (!window.firebase || !firebase.database) throw new Error("sem servidor");
    aoMudar = cb || aoMudar; meu = meuId;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch (e) { ctx = null; }
    stream = null;
    if (comMic) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      } catch (e) { stream = null; } // sem microfone (ou não deixou): entra só para ouvir
    }
    mudo = !stream;
    if (stream) meuMedidor = medidor(stream);
    ICE = { iceServers: await servidoresIce() };
    ref = firebase.database().ref("salas_v2/" + cod + "/voz");
    ativo = true;
    const eu = ref.child("membros/" + meu);
    eu.onDisconnect().remove();
    ref.child("sinal/" + meu).onDisconnect().remove();
    await ref.child("sinal/" + meu).remove();
    await eu.set({ t: Date.now(), mudo: mudo });
    ref.child("membros").on("value", aoMudarMembros);
    ref.child("sinal/" + meu).on("child_added", aoChegarSinal);
    iniciarLaco();
    return !!stream;
  }

  function aoMudarMembros(s) {
    membros = s.val() || {};
    // quem tem o id "menor" começa a conexão: assim cada par só liga uma vez
    for (const id of Object.keys(membros)) if (id !== meu && !pcs[id] && meu < id) chamar(id).catch(() => {});
    for (const id of Object.keys(pcs)) if (!membros[id]) fechar(id);
    aoMudar();
  }
  function aoChegarSinal(s) { const v = s.val(); s.ref.remove(); receber(v).catch(() => {}); }

  function enviar(para, msg) { if (ref) ref.child("sinal/" + para).push(Object.assign({ de: meu }, msg)); }

  function criarPc(id) {
    const pc = new RTCPeerConnection(ICE);
    const p = { pc, audio: new Audio(), an: null, fila: [] };
    p.audio.autoplay = true;
    if (stream) stream.getTracks().forEach(t => pc.addTrack(t, stream));
    else pc.addTransceiver("audio", { direction: "recvonly" });
    pc.onicecandidate = e => { if (e.candidate) enviar(id, { tipo: "ice", c: JSON.stringify(e.candidate) }); };
    pc.ontrack = e => {
      const st = e.streams[0] || new MediaStream([e.track]);
      p.audio.srcObject = st; p.audio.play().catch(() => {});
      p.an = medidor(st);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState !== "failed") return;
      fechar(id);
      if (meu < id) setTimeout(() => { if (ativo && !pcs[id] && membros[id]) chamar(id).catch(() => {}); }, 3000);
    };
    pcs[id] = p;
    return p;
  }

  // Economia de dados: voz em qualidade de chamada (até 20 kbps) e sem enviar nada no silêncio (DTX).
  // Cada lado pede isso ao outro no próprio SDP; assim gasta bem menos do servidor de repasse.
  function economizar(sdp) {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000/i);
    if (!m) return sdp;
    const pt = m[1], extra = "maxaveragebitrate=20000;usedtx=1;stereo=0;useinbandfec=1";
    const re = new RegExp("a=fmtp:" + pt + " ([^\\r\\n]*)");
    if (re.test(sdp)) {
      return sdp.replace(re, (lin, params) => {
        const limpos = params.split(";").filter(x => x && !/^(maxaveragebitrate|usedtx|stereo|useinbandfec)=/.test(x.trim()));
        return "a=fmtp:" + pt + " " + limpos.concat(extra.split(";")).join(";");
      });
    }
    return sdp.replace(m[0], m[0] + "\r\na=fmtp:" + pt + " " + extra);
  }
  function limitarEnvio(pc) {
    pc.getSenders().forEach(sn => {
      if (!sn.track || sn.track.kind !== "audio") return;
      try { const pr = sn.getParameters(); pr.encodings = pr.encodings && pr.encodings.length ? pr.encodings : [{}]; pr.encodings[0].maxBitrate = 24000; sn.setParameters(pr).catch(() => {}); } catch (e) {}
    });
  }

  async function chamar(id) {
    const p = criarPc(id);
    const of = await p.pc.createOffer();
    of.sdp = economizar(of.sdp);
    await p.pc.setLocalDescription(of);
    limitarEnvio(p.pc);
    enviar(id, { tipo: "offer", sdp: of.sdp });
  }

  function soltarFila(p) { (p.fila || []).forEach(c => p.pc.addIceCandidate(c).catch(() => {})); p.fila = []; }

  async function receber(m) {
    if (!ativo || !m || !m.de || m.de === meu) return;
    let p = pcs[m.de];
    if (m.tipo === "offer") {
      if (p) fechar(m.de);
      p = criarPc(m.de);
      await p.pc.setRemoteDescription({ type: "offer", sdp: m.sdp });
      const an = await p.pc.createAnswer();
      an.sdp = economizar(an.sdp);
      await p.pc.setLocalDescription(an);
      limitarEnvio(p.pc);
      enviar(m.de, { tipo: "answer", sdp: an.sdp });
      soltarFila(p);
    } else if (m.tipo === "answer" && p) {
      await p.pc.setRemoteDescription({ type: "answer", sdp: m.sdp });
      soltarFila(p);
    } else if (m.tipo === "ice" && p) {
      let c; try { c = JSON.parse(m.c); } catch (e) { return; }
      if (p.pc.remoteDescription) p.pc.addIceCandidate(c).catch(() => {}); else p.fila.push(c);
    }
  }

  function fechar(id) {
    const p = pcs[id]; if (!p) return;
    try { p.pc.close(); } catch (e) {}
    try { p.audio.srcObject = null; } catch (e) {}
    delete pcs[id];
  }

  // ---- quem está falando (borda verde no nome) ----
  function medidor(st) {
    if (!ctx) return null;
    try {
      const an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(st).connect(an);
      return an;
    } catch (e) { return null; }
  }
  const buf = new Uint8Array(512), ultimaFala = {};
  function nivel(an) {
    if (!an) return 0;
    an.getByteTimeDomainData(buf);
    let s = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
    return Math.sqrt(s / buf.length);
  }
  function marcar(id, falando) {
    const el = document.querySelector('#placar .pl[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
    if (el) el.classList.toggle("fala", falando);
  }
  function iniciarLaco() {
    cancelAnimationFrame(laco);
    const passo = () => {
      if (!ativo) return;
      const agora = performance.now();
      for (const id of Object.keys(pcs)) { if (nivel(pcs[id].an) > 0.04) ultimaFala[id] = agora; marcar(id, agora - (ultimaFala[id] || 0) < 350); }
      if (!mudo && nivel(meuMedidor) > 0.04) ultimaFala[meu] = agora;
      marcar(meu, !mudo && agora - (ultimaFala[meu] || 0) < 350);
      laco = requestAnimationFrame(passo);
    };
    laco = requestAnimationFrame(passo);
  }

  function definirMudo(v) {
    if (!stream) return false;
    mudo = !!v;
    stream.getAudioTracks().forEach(t => { t.enabled = !mudo; });
    if (ref) ref.child("membros/" + meu).update({ mudo: mudo }).catch(() => {});
    aoMudar();
    return true;
  }

  function desligar() {
    if (!ativo) return;
    ativo = false;
    cancelAnimationFrame(laco);
    try {
      ref.child("membros").off("value", aoMudarMembros);
      ref.child("sinal/" + meu).off("child_added", aoChegarSinal);
      ref.child("membros/" + meu).remove();
      ref.child("sinal/" + meu).remove();
      ref.child("membros/" + meu).onDisconnect().cancel();
    } catch (e) {}
    Object.keys(pcs).forEach(fechar);
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; meuMedidor = null; membros = {}; ref = null;
    document.querySelectorAll("#placar .pl.fala").forEach(el => el.classList.remove("fala"));
    aoMudar();
  }

  return {
    suportado, ligar, desligar, definirMudo, alternarMudo: () => definirMudo(!mudo),
    ativo: () => ativo,
    mudo: () => mudo,
    temMic: () => !!stream,
    naVoz: id => !!membros[id],
    mudoDe: id => !!(membros[id] && membros[id].mudo)
  };
})();
