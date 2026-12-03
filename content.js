// Injecté sur amazon.fr et cdiscount.com : widget "Bilan commandes" sur la page des commandes.
(() => {
  if (window.__bilanLoaded) return; // favori touché deux fois
  window.__bilanLoaded = true;
  // Favori Safari (favori.js) : pas d'extension, le code tourne sur la page où on l'a lancé, sans naviguer.
  const FAVORI = !!window.__bilanFavori;
  const SITE = location.hostname.includes('amazon') ? 'amazon' : 'cdiscount';
  const onOrders = FAVORI || (SITE === 'amazon'
    ? /your-orders|order-history/.test(location.pathname)
    : location.hostname.startsWith('clients.') || /commande|order/i.test(location.href));
  // Téléphone : écran tactile ET petit écran physique (marche aussi si le site est en "version ordinateur").
  const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 500;
  // Sur Amazon, le bouton est sur toutes les pages (il mène aux commandes) ; sur Cdiscount, seulement sur les commandes.
  // (Pas de souci avec nos cadres invisibles : les content scripts n'y tournent pas, all_frames est faux.)
  if (!onOrders && SITE !== 'amazon') return;

  // Firefox : "browser" renvoie toujours des promesses ; Chrome : "chrome" aussi en MV3.
  const ext = globalThis.browser ?? chrome;

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // Lance fn sur chaque élément, n à la fois.
  async function pool(items, n, fn) {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]);
    }));
  }

  function stripped(root) {
    const c = root.cloneNode(true);
    c.querySelectorAll('script,style,noscript,template,svg').forEach(e => e.remove());
    return c;
  }

  // Firefox : content.fetch fait la requête comme la page elle-même (avec tes cookies).
  const pageFetch = globalThis.content?.fetch ? globalThis.content.fetch.bind(globalThis.content) : fetch;

  async function getDoc(url) {
    const r = await pageFetch(url, { credentials: 'include' });
    if (/signin|login|connexion/i.test(r.url)) throw new Error('Tu n\'es pas connecté. Connecte-toi puis relance.');
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    if (doc.querySelector('form[action*="aptcha"]')) {
      throw new Error('Le site demande une vérification (captcha). Remplis-la dans un onglet puis relance.');
    }
    return { url: r.url, body: stripped(doc.body) };
  }

  // La liste des commandes Amazon est chiffrée dans le HTML et déchiffrée en JavaScript à l'affichage :
  // on la charge dans un cadre invisible et on attend que les cartes soient lisibles.
  function loadRendered(url, ready, timeout = 20000) {
    return new Promise((resolve, reject) => {
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:800px;visibility:hidden';
      const t0 = Date.now();
      f.onload = () => {
        const tick = () => {
          const d = f.contentDocument;
          if (!d) { f.remove(); return reject(new Error('Page inaccessible.')); }
          if (/signin/.test(d.location.href)) { f.remove(); return reject(new Error('Tu n\'es pas connecté. Connecte-toi puis relance.')); }
          // Version mobile d'Amazon : ni montants, ni numéros visibles, ni liste des années. Seule la version ordinateur marche.
          if (d.documentElement.classList.contains('a-mobile')) {
            f.remove();
            return reject(new Error('Amazon t\'envoie sa version mobile, qui ne montre pas les montants. Sur iPhone : « aA » dans la barre d\'adresse (menu ⋯ dans Orion) → « Demander le site pour ordinateur », puis relance.'));
          }
          if (d.querySelector('form[action*="aptcha"]')) {
            f.remove();
            return reject(new Error('Amazon demande une vérification (captcha). Remplis-la dans un onglet puis relance.'));
          }
          if (ready(d) || Date.now() - t0 > timeout) {
            const out = { orders: amazonOrders(d), count: Number((/(\d+)\s+commandes?\s+pass/i.exec(d.body?.innerText || '') || [])[1]) || 0,
              options: [...d.querySelectorAll('select option')].map(o => o.value) };
            f.remove();
            return resolve(out);
          }
          setTimeout(tick, 150);
        };
        tick();
      };
      f.src = url;
      document.body.appendChild(f);
    });
  }

  const CARD = '[data-csa-c-slot-id^="amzn1.yourorders.order-card"]';
  const cardsReady = d => d.readyState === 'complete' &&
    [...d.querySelectorAll(CARD)].every(c => /\d{3}-\d{7}-\d{7}/.test(c.innerText || ''));

  function amazonOrders(d) {
    const cards = [...d.querySelectorAll(CARD)];
    if (!cards.length) return d.body ? parseOrders(stripped(d.body), AMAZON_ID) : []; // ancienne mise en page
    // innerText : ignore le script de déchiffrement présent dans chaque carte.
    return cards.map(c => orderFromText(c.getAttribute('data-csa-c-slot-id').split('.').pop(), c.innerText.replace(/\s+/g, ' ')));
  }

  // full = tout relire ; sinon, si une analyse existe déjà, on ne relit que l'année en cours et la précédente
  // (les commandes plus anciennes ne changent plus) et on garde le reste de l'analyse précédente.
  async function scanAmazon(say, full) {
    const orders = new Map();
    const prevOrders = (await ext.storage.local.get('amazon')).amazon?.orders || [];
    let opts = [...document.querySelectorAll('select option')].map(o => o.value);
    // Pas sur la page des commandes (favori lancé ailleurs) : la liste des années vient d'un cadre invisible.
    if (!opts.some(v => /^year-/.test(v))) opts = (await loadRendered('/your-orders/orders', cardsReady)).options;
    let filters = opts.filter(v => /^year-\d{4}$/.test(v));
    if (!filters.length) for (let y = new Date().getFullYear(); y >= 2000; y--) filters.push('year-' + y);
    if (opts.includes('archived')) filters.push('archived');
    const smart = !full && prevOrders.length > 0;
    const year = new Date().getFullYear();
    if (smart) filters = filters.filter(f => f === `year-${year}` || f === `year-${year - 1}`);

    const add = (f, list) => {
      let fresh = 0;
      for (const o of list) {
        if (orders.has(o.id)) continue;
        if (!o.date && f.startsWith('year-')) o.date = f.slice(5) + '-01-01';
        orders.set(o.id, o);
        fresh++;
      }
      return fresh;
    };
    const page = (f, start) => loadRendered(`/your-orders/orders?timeFilter=${f}&startIndex=${start}`, cardsReady);
    let loaded = 0, total = filters.length;
    const tick = () => say(`Liste des commandes… ${orders.size} trouvées`, ++loaded / total * 0.5);

    // 1) Première page de chaque année : elle donne le nombre de commandes ("44 commandes passées").
    const rest = [];
    await pool(filters, 4, async f => {
      const { orders: list, count } = await page(f, 0);
      add(f, list);
      if (count) for (let s = 10; s < count; s += 10) rest.push([f, s, false]);
      else if (list.length >= 10) rest.push([f, 10, true]); // pas de compteur : page par page
      total = filters.length + rest.length;
      tick();
    });
    // 2) Toutes les pages restantes en même temps (4 à la fois).
    await pool(rest, 4, async function run([f, start, stepByStep]) {
      const fresh = add(f, (await page(f, start)).orders);
      tick();
      if (stepByStep && fresh >= 10) { total++; await run([f, start + 10, true]); }
    });

    if (smart) {
      const reread = new Set(filters.map(f => f.slice(5)));
      for (const o of prevOrders) if (!orders.has(o.id) && !reread.has((o.date || '').slice(0, 4))) orders.set(o.id, o);
    }

    // "Total 0,00 €" = souvent payé par chèque-cadeau : vrai prix sur la page imprimable (lisible sans déchiffrement).
    // Les prix déjà trouvés lors d'une analyse précédente sont réutilisés.
    const prev = new Map(prevOrders.filter(o => o.detailed).map(o => [o.id, o]));
    const missing = [...orders.values()].filter(o => !o.amount && o.status !== 'cancelled');
    let n = 0;
    await pool(missing, 8, async o => {
      const old = prev.get(o.id);
      if (old) { Object.assign(o, { amount: old.amount, giftCard: old.giftCard, detailed: true }); }
      else {
        try {
          const text = (await getDoc(`/gp/css/summary/print.html?orderID=${o.id}`)).body.textContent.replace(/\s+/g, ' ');
          Object.assign(o, { amount: detailAmount(text), giftCard: paidByGiftCard(text), detailed: true });
        } catch (e) {
          if (/captcha|connecté/.test(e.message)) throw e;
        }
      }
      say(`Prix des commandes à 0,00 €… ${++n}/${missing.length}`, 0.5 + n / missing.length * 0.5);
    });
    return [...orders.values()];
  }

  function nextLink(body, base) {
    const a = [...body.querySelectorAll('a[href]')].find(a =>
      a.rel === 'next' || /suivant/i.test(a.getAttribute('aria-label') || '') ||
      /^(suivant|page suivante|›|»|>)$/i.test(a.textContent.trim()));
    if (!a) return null;
    const u = new URL(a.getAttribute('href'), base);
    return u.origin === location.origin ? u.href : null;
  }

  async function scanCdiscount(say) {
    const orders = new Map();
    const seen = new Set([location.href]);
    let page = { url: location.href, body: stripped(document.body) };
    for (let n = 1; page && n <= 200; n++) {
      say(`Cdiscount · page ${n} — ${orders.size} commandes trouvées`, null);
      for (const o of parseOrders(page.body, CDISCOUNT_ID)) if (!orders.has(o.id)) orders.set(o.id, o);
      const next = nextLink(page.body, page.url);
      if (!next || seen.has(next)) break;
      seen.add(next);
      await sleep(300);
      page = await getDoc(next);
    }
    return [...orders.values()];
  }

  // --- Widget (Shadow DOM : le style d'Amazon ne le touche pas, et inversement) ---
  const host = document.createElement('div');
  // iPhone : calque plein écran transparent aux touchers (seuls la pastille et la feuille les reçoivent).
  host.style.cssText = PHONE ? 'position:fixed;inset:0;z-index:2147483647;pointer-events:none'
    : 'position:fixed;right:20px;bottom:20px;z-index:2147483647';
  // "Site pour ordinateur" sur iPhone : la page fait ~980 px et est affichée réduite ; on agrandit le widget d'autant.
  // shortcut: calculé une fois au chargement, pas recalculé si on tourne le téléphone.
  if (PHONE && innerWidth > screen.width) host.style.zoom = String(innerWidth / screen.width);
  const root = host.attachShadow({ mode: 'open' });
  document.body.appendChild(host);
  let busy = false;

  const KEYS = ['amazon', 'cdiscount', 'discreet'];
  const pill = o => pillHtml({ ...o, island: PHONE });

  // Feuille iPhone : on la tire par le haut, elle suit le doigt ; lâchée assez bas ou assez vite, elle se range.
  function sheetDrag(sheet) {
    let y0 = null, dy = 0, hist = [];
    sheet.addEventListener('pointerdown', e => {
      if (!e.target.closest('.grab, .top') || e.target.closest('button')) return;
      y0 = e.clientY; dy = 0; hist = [[e.timeStamp, e.clientY]];
      try { sheet.setPointerCapture(e.pointerId); } catch {} // sans capture, le geste marche quand même tant que le doigt reste sur la feuille
      sheet.style.transition = 'none';
    });
    sheet.addEventListener('pointermove', e => {
      if (y0 == null) return;
      dy = e.clientY - y0;
      // vers le haut : résistance progressive (elle est déjà à fond)
      sheet.style.transform = `translateY(${dy < 0 ? -12 * Math.log1p(-dy / 12) : dy}px)`;
      hist.push([e.timeStamp, e.clientY]); if (hist.length > 5) hist.shift();
    });
    const release = () => {
      if (y0 == null) return;
      y0 = null;
      const [ta, ya] = hist[0], [tb, yb] = hist[hist.length - 1];
      const v = (yb - ya) / Math.max(1, tb - ta); // px/ms
      if (dy + v * 150 > Math.min(160, sheet.offsetHeight / 3)) closeSheet(); // projection de l'élan
      else { sheet.style.transition = 'transform .35s cubic-bezier(.32,.72,0,1)'; sheet.style.transform = ''; }
    };
    sheet.addEventListener('pointerup', release);
    sheet.addEventListener('pointercancel', release);
  }

  function closeSheet() {
    const sheet = root.querySelector('.sheet'), scrim = root.querySelector('.scrim');
    if (!sheet || matchMedia('(prefers-reduced-motion: reduce)').matches) return showPill();
    sheet.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1)';
    sheet.style.transform = 'translateY(100%)';
    if (scrim) scrim.style.opacity = '0';
    setTimeout(showPill, 280);
  }

  async function showPill(sub = '') {
    // Si le stockage échoue, on affiche quand même le bouton plutôt que rien.
    const data = await ext.storage.local.get(KEYS).catch(() => ({}));
    if (data[SITE]?.orders?.length) {
      const sc = clientScore(statsOf([...(data.amazon?.orders || []), ...(data.cdiscount?.orders || [])]));
      root.innerHTML = pill({ act: 'open', title: `${sc.score} · ${sc.label}`, score: sc.score, sub });
    } else {
      root.innerHTML = pill({ act: 'scan', title: 'Analyser mes commandes', sub });
    }
  }

  async function showWidget() {
    const data = await ext.storage.local.get(KEYS);
    const actions = SITE === 'amazon' ? [['scan', 'Actualiser'], ['full', 'Tout relire'], ['close']] : [['full', 'Relancer'], ['close']];
    root.innerHTML = widgetHtml(data, actions, { discreet: data.discreet, sheet: PHONE });
    if (PHONE) sheetDrag(root.querySelector('.sheet'));
  }

  const say = (text, ratio) => {
    root.innerHTML = pill({ title: 'Analyse en cours…', sub: text, progress: ratio == null ? true : ratio });
  };

  async function scan(full) {
    if (busy) return;
    busy = true;
    const t0 = Date.now();
    say('Démarrage…', 0);
    try {
      const orders = await (SITE === 'amazon' ? scanAmazon : scanCdiscount)(say, full);
      // Le navigateur dans le message : pour diagnostiquer une version du site qu'on n'a pas encore vue (ex. Orion sur iPhone).
      if (!orders.length) throw new Error(`Aucune commande détectée. La structure du site a peut-être changé. (${navigator.userAgent.slice(0, 90)})`);
      await ext.storage.local.set({ [SITE]: { orders, scannedAt: Date.now(), seconds: Math.round((Date.now() - t0) / 1000) } });
      await showWidget();
    } catch (e) {
      await showPill('❌ ' + e.message);
    }
    busy = false;
  }

  root.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'scan') scan(false);
    else if (act === 'full') scan(true);
    else if (act === 'open') showWidget();
    else if (act === 'close') PHONE ? closeSheet() : showPill();
    else if (act === 'go') location.href = '/your-orders/orders#bilan-scan';
    else if (act === 'discreet') ext.storage.local.get('discreet').then(d => ext.storage.local.set({ discreet: !d.discreet })).then(showWidget);
  });

  if (!onOrders) {
    root.innerHTML = pill({ act: 'go', title: 'Analyser mes commandes', sub: 'Ouvre « Vos commandes »' });
  } else if (location.hash === '#bilan-scan') {
    history.replaceState(null, '', location.pathname + location.search); // pas de relance si tu actualises
    scan(false);
  } else {
    showPill();
  }
})();
