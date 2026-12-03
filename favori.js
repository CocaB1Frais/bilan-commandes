// Favori Safari / Orion : lance le bilan sans extension, sur la page Amazon où on touche le favori.
// Le favori charge ce fichier depuis une version figée (tag) du dépôt, puis ce fichier charge l'extension
// depuis le même tag : personne ne peut changer le code qui tourne dans ta session Amazon sans changer de tag.
(async () => {
  if (window.__bilanLoaded) return;
  const TAG = 'v1.4';
  const BASE = window.__bilanBase || `https://cdn.jsdelivr.net/gh/CocaB1Frais/bilan-commandes@${TAG}/`;
  const KEY = 'bilan-commandes:';
  // Remplace le stockage de l'extension par celui de la page (il reste sur ton téléphone, dans Safari).
  window.browser = { storage: { local: {
    get: async keys => {
      const o = {};
      for (const k of [].concat(keys)) { const v = localStorage.getItem(KEY + k); if (v != null) o[k] = JSON.parse(v); }
      return o;
    },
    set: async obj => { for (const k in obj) localStorage.setItem(KEY + k, JSON.stringify(obj[k])); },
  } } };
  window.__bilanFavori = true;
  try {
    const files = await Promise.all(['lib.js', 'widget.js', 'content.js'].map(async f => {
      const r = await fetch(BASE + f);
      if (!r.ok) throw new Error(`${f} : ${r.status}`);
      return r.text();
    }));
    (0, eval)(files.join('\n;\n')); // un seul eval : les const de lib.js doivent être visibles par content.js
  } catch (e) {
    alert('Bilan Commandes : chargement impossible (' + e.message + '). Vérifie ta connexion et réessaie.');
  }
})();
