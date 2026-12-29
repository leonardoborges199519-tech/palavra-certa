// Conexão do modo online. Escolhe sozinho o "servidor":
//  - publicado no Claude: usa o banco do próprio artifact (claude.use("db"))
//  - app Electron ou site normal: usa o seu Firebase (Realtime Database)
// Os dois têm a mesma interface, então o jogo não precisa saber qual está em uso.
(function () {
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyBuzbpVJvclPp5nWCY2DCzNr5Tf1aW3ZPI",
    authDomain: "palavracerta-f93ba.firebaseapp.com",
    databaseURL: "https://palavracerta-f93ba-default-rtdb.firebaseio.com",
    projectId: "palavracerta-f93ba",
    storageBucket: "palavracerta-f93ba.appspot.com",
    messagingSenderId: "359438206138",
    appId: "1:359438206138:web:7f6d289058b8599426f4f3"
  };
  // Pasta nova no banco, para não misturar com as salas da versão 1.
  const RAIZ = "salas_v2";

  function carregarScript(src) {
    return new Promise((ok, erro) => {
      const s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = () => erro(new Error("não carregou " + src));
      document.head.appendChild(s);
    });
  }

  // ---------- Firebase ----------
  let fbDb = null, fbAuth = null, carregando = null;
  async function carregarFirebase() {
    if (!window.firebase) await carregarScript("vendor/firebase-app-compat.js");
    // o login (auth) carrega antes do banco, para o banco já saber quem está conectado
    if (!firebase.auth) await carregarScript("vendor/firebase-auth-compat.js");
    if (!firebase.database) await carregarScript("vendor/firebase-database-compat.js");
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    fbAuth = firebase.auth();
    try { fbAuth.languageCode = "pt"; } catch (e) {}
    fbDb = firebase.database();
  }
  async function firebaseDb() {
    if (fbDb) return fbDb;
    if (!carregando) carregando = carregarFirebase().catch(e => { carregando = null; throw e; });
    await carregando;
    return fbDb;
  }
  async function firebaseAuth() { await firebaseDb(); return fbAuth; }

  const Firebase = {
    nome: "firebase",
    async existe(cod) {
      const db = await firebaseDb();
      const s = await db.ref(RAIZ + "/" + cod + "/sala").once("value");
      return s.exists();
    },
    async jogadoresDe(cod) {
      const db = await firebaseDb();
      const v = (await db.ref(RAIZ + "/" + cod + "/jogadores").once("value")).val() || {};
      return Object.keys(v).map(id => Object.assign({}, v[id], { id: id }));
    },
    async criar(cod, sala) {
      const db = await firebaseDb();
      await db.ref(RAIZ + "/" + cod).set({ sala: sala, jogadores: {} });
    },
    async conectar(cod, meuId, aoMudarSala, aoMudarJogadores) {
      const db = await firebaseDb();
      const ref = db.ref(RAIZ + "/" + cod);
      const fSala = s => aoMudarSala(s.val());
      const fJog = s => {
        const v = s.val() || {};
        aoMudarJogadores(Object.keys(v).map(id => Object.assign({}, v[id], { id: id })));
      };
      ref.child("sala").on("value", fSala);
      ref.child("jogadores").on("value", fJog);
      // se a pessoa fechar o jogo ou cair a internet, ela sai da sala sozinha
      ref.child("jogadores/" + meuId).onDisconnect().remove();
      return {
        sala: patch => ref.child("sala").update(patch),
        eu: dados => ref.child("jogadores/" + meuId).set(dados),
        remover: id => ref.child("jogadores/" + id).remove(),
        sair: () => {
          ref.child("sala").off("value", fSala); ref.child("jogadores").off("value", fJog);
          try { ref.child("jogadores/" + meuId).onDisconnect().cancel(); ref.child("jogadores/" + meuId).remove(); } catch (e) {}
        }
      };
    }
  };

  // ---------- Banco do artifact (quando publicado no Claude) ----------
  let cdb = null;
  async function claudeDb() {
    if (cdb) return cdb;
    cdb = await window.claude.use("db");
    return cdb;
  }

  const ClaudeDb = {
    nome: "claude",
    async existe(cod) {
      const db = await claudeDb();
      const s = await db.doc("salas/" + cod).get();
      return !!s.exists;
    },
    async jogadoresDe(cod) {
      const db = await claudeDb();
      const q = await db.collection("salas/" + cod + "/jogadores").get();
      return q.docs.map(d => Object.assign({ id: d.id }, d.data()));
    },
    async criar(cod, sala) {
      const db = await claudeDb();
      await db.doc("salas/" + cod).set(sala);
    },
    async conectar(cod, meuId, aoMudarSala, aoMudarJogadores) {
      const db = await claudeDb();
      const u1 = db.doc("salas/" + cod).onSnapshot(s => aoMudarSala(s.exists ? Object.assign({}, s.data()) : null));
      const u2 = db.collection("salas/" + cod + "/jogadores").onSnapshot(q =>
        aoMudarJogadores(q.docs.map(d => Object.assign({ id: d.id }, d.data()))));
      return {
        sala: patch => db.doc("salas/" + cod).update(patch),
        eu: dados => db.doc("salas/" + cod + "/jogadores/" + meuId).set(Object.assign({ id: meuId }, dados)),
        remover: id => { try { return db.doc("salas/" + cod + "/jogadores/" + id).delete(); } catch (e) { return Promise.resolve(); } },
        sair: () => { try { typeof u1 === "function" && u1(); typeof u2 === "function" && u2(); } catch (e) {} }
      };
    }
  };

  // ---------- Nuvem (ranking e sincronização) ----------
  // Só no site e no app (Firebase). Na página do Claude não existe: pronto() devolve false.
  window.Nuvem = {
    async pronto() {
      if (window.claude && typeof window.claude.use === "function") return false;
      try { await firebaseDb(); return true; } catch (e) { return false; }
    },
    async ler(caminho) { const db = await firebaseDb(); return (await db.ref(caminho).once("value")).val(); },
    async gravar(caminho, valor) { const db = await firebaseDb(); await db.ref(caminho).set(valor); },
    async atualizar(caminho, campos) { const db = await firebaseDb(); await db.ref(caminho).update(campos); },
    async apagar(caminho) { const db = await firebaseDb(); await db.ref(caminho).remove(); },
    async somar(caminho) { const db = await firebaseDb(); await db.ref(caminho).transaction(v => (v || 0) + 1); },
    // fica ouvindo um caminho; devolve a função que para de ouvir
    async ouvir(caminho, aoMudar) {
      const db = await firebaseDb(); const ref = db.ref(caminho); const f = s => aoMudar(s.val());
      ref.on("value", f); return () => ref.off("value", f);
    },
    auth: firebaseAuth
  };

  window.Online = {
    // Devolve o servidor que funciona aqui, ou null.
    async servidor() {
      if (window.claude && typeof window.claude.use === "function") {
        try { const db = await claudeDb(); if (db) return ClaudeDb; } catch (e) {}
        return null;
      }
      try { await firebaseDb(); return Firebase; } catch (e) { return null; }
    }
  };
})();
