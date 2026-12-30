// Moeda do jogo: o desenho é nosso, para ficar igual no PC, no celular e no app
// (o emoji 🪙 muda de cara em cada sistema). Troca sozinho todo 🪙 que aparecer na tela.
window.Moeda = (() => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="34" r="28" fill="#a86f0c"/><circle cx="32" cy="31" r="28" fill="#f3b92b"/><circle cx="32" cy="31" r="21.5" fill="#ffd75e" stroke="#c98a14" stroke-width="3"/><path d="M26 44V19h8.2c5.6 0 9.3 3.2 9.3 8.2s-3.7 8.3-9.3 8.3h-2.4V44zm5.8-13.300h1.900c2.400 0 3.800-1.200 3.800-3.400s-1.400-3.300-3.800-3.300h-1.900z" fill="#8a5a08"/><path d="M13 25a20 20 0 0 1 11-12" fill="none" stroke="#fff6cf" stroke-width="4" stroke-linecap="round"/></svg>';
  const url = "data:image/svg+xml," + encodeURIComponent(svg);
  const img = new Image(); img.src = url;
  const st = document.createElement("style");
  st.textContent = `.moeda{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.22em;background:url("${url}") center/contain no-repeat}`;
  document.head.appendChild(st);
  const FORA = /^(SCRIPT|STYLE|TEXTAREA|OPTION|TITLE)$/;
  function trocar(raiz) {
    if (!raiz.textContent || !raiz.textContent.includes("🪙")) return;
    const nos = [];
    if (raiz.nodeType === 3) nos.push(raiz);
    else { const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data.includes("🪙")) nos.push(w.currentNode); }
    for (const n of nos) {
      if (!n.parentNode || FORA.test(n.parentNode.nodeName)) continue;
      const f = document.createDocumentFragment();
      n.data.split("🪙").forEach((p, i) => {
        if (i) { const s = document.createElement("span"); s.className = "moeda"; s.setAttribute("role", "img"); s.setAttribute("aria-label", "moedas"); f.appendChild(s); }
        if (p) f.appendChild(document.createTextNode(p));
      });
      n.replaceWith(f);
    }
  }
  trocar(document.body);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === "characterData") trocar(m.target); else m.addedNodes.forEach(trocar); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  return { img };
})();
