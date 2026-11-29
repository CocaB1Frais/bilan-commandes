// Fonctions d'analyse partagées (content script, tableau de bord, et test.js sous Node).

const AMAZON_ID = /\b(?:\d{3}|D\d{2})-\d{7}-\d{7}\b/g;
// Cdiscount : on cherche "Commande n° XXXX" (au moins un chiffre pour éviter les mots ordinaires).
const CDISCOUNT_ID = /commande\s*(?:n[°o]\.?|num[ée]ro|#)?\s*:?\s*((?=[A-Z0-9]*\d)[A-Z0-9]{8,20})\b/gi;
const MONTHS = ['jan', 'fev', 'mar', 'avr', 'mai', 'juin', 'juil', 'aou', 'sep', 'oct', 'nov', 'dec'];

const clean = s => s.replace(/\s+/g, ' ').trim();

// Montants en euros au format français : "1 234,56 €", "45,99€", "EUR 12,00".
function parseAmounts(text) {
  const re = /(EUR\s*)?(\d{1,3}(?:[   .]\d{3})+|\d+),(\d{2})(\s*(?:€|EUR))?/g;
  const out = [];
  for (const m of text.matchAll(re)) {
    if (m[1] || m[4]) out.push(Number(m[2].replace(/[^\d]/g, '') + '.' + m[3]));
  }
  return out;
}

// Montant de la commande : celui qui suit "Total"/"Montant", sinon le plus gros montant du bloc.
function amountOf(text) {
  const i = text.search(/total|montant/i);
  if (i >= 0) {
    const near = parseAmounts(text.slice(i, i + 80));
    if (near.length) return near[0];
  }
  const all = parseAmounts(text);
  return all.length ? Math.max(...all) : 0;
}

// Page détail d'une commande. Amazon affiche "Total : 11,89 €" puis, si payé par chèque-cadeau,
// "Montant du chèque-cadeau : -11,89 €" et "Montant total TTC : 0,00 €". On veut le "Total :" (vrai prix),
// pas "Sous-total :", "Total hors TVA :" ni "Montant total TTC".
function detailAmount(text) {
  const m = /(?:^|[^\w-])Total\s*:/i.exec(text)
    || /montant total|total de la commande|total g[ée]n[ée]ral/i.exec(text);
  if (!m) return 0;
  const near = parseAmounts(text.slice(m.index, m.index + 60));
  if (!near.length) return 0;
  let total = near[0];
  // Bon de réduction = remise (on la retire) ; le chèque-cadeau, lui, est un vrai paiement (on le garde).
  const block = text.slice(m.index, m.index + 300);
  for (const r of block.matchAll(/(?:bon de réduction|remise|promotion)[^:€]{0,30}:\s*-\s*([\d   .]+,\d{2}\s*€)/gi)) {
    total -= parseAmounts(r[1])[0] || 0;
  }
  return Math.max(0, Math.round(total * 100) / 100);
}

const paidByGiftCard = text => /ch[èe]que-cadeau/i.test(text);

// Première date du bloc : "12 mars 2024", "1er déc. 2019" ou "12/03/2024". Retourne "AAAA-MM-JJ".
function parseDate(text) {
  const fr = /(\d{1,2})(?:er)?\s+(janv\S*|f[ée]vr\S*|mars|avr\S*|mai|juin|juil\S*|ao[uû]t|sept\S*|oct\S*|nov\S*|d[ée]c\S*)\s+(\d{4})/i.exec(text);
  const num = /(\d{2})\/(\d{2})\/(\d{4})/.exec(text);
  const pad = n => String(n).padStart(2, '0');
  let best = null;
  if (fr) {
    const key = fr[2].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const month = MONTHS.findIndex(p => key.startsWith(p)) + 1;
    if (month) best = { at: fr.index, v: `${fr[3]}-${pad(month)}-${pad(fr[1])}` };
  }
  if (num && (!best || num.index < best.at)) best = { at: num.index, v: `${num[3]}-${num[2]}-${num[1]}` };
  return best ? best.v : null;
}

function statusOf(text) {
  const t = text.toLowerCase();
  if (/annulé/.test(t)) return 'cancelled';
  if (/rembours|retourné|retour (terminé|effectué|reçu|enregistré)/.test(t)) return 'refunded';
  return 'ok';
}

// Retour en cours dont le remboursement n'est pas encore versé ("Retour demandé", "Retour reçu… nous traiterons").
function refundPending(text) {
  return /retour demandé|retour reçu|sera traité|traiterons votre remboursement|en attente de remboursement/i.test(text)
    && !/remboursement a été émis|retour terminé/i.test(text);
}

function idsIn(text, idRe) {
  const s = new Set();
  for (const m of text.matchAll(idRe)) s.add((m[1] || m[0]).toUpperCase());
  return s;
}

// Découpe la page en blocs "une commande" sans dépendre des classes CSS du site :
// un bloc = le plus grand élément qui contient exactement un numéro de commande.
function findBlocks(root, idRe) {
  const out = [];
  (function walk(el) {
    for (const c of el.children) {
      const ids = idsIn(c.textContent, idRe);
      if (ids.size === 1) out.push({ id: [...ids][0], text: clean(c.textContent) });
      else if (ids.size > 1) walk(c);
    }
  })(root);
  return out;
}

function parseOrders(root, idRe) {
  return findBlocks(root, idRe).map(b => orderFromText(b.id, b.text));
}

function orderFromText(id, text) {
  const status = statusOf(text);
  const o = { id, date: parseDate(text), amount: amountOf(text), status };
  if (status === 'refunded' && refundPending(text)) o.pending = true;
  return o;
}

// Statistiques d'une liste de commandes.
function statsOf(orders) {
  const n = orders.length;
  const cancelled = orders.filter(o => o.status === 'cancelled').length;
  const refunded = orders.filter(o => o.status === 'refunded').length;
  const valid = orders.filter(o => o.status !== 'cancelled');
  const spent = valid.reduce((s, o) => s + o.amount, 0);
  const dates = orders.map(o => o.date).filter(Boolean).sort();
  const years = dates.length ? (Date.now() - new Date(dates[0])) / 3.156e10 : 0;
  const biggest = valid.reduce((a, o) => (!a || o.amount > a.amount ? o : a), null);
  // Les 12 derniers mois comptent plus : c'est le comportement actuel.
  const since = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
  const recent = orders.filter(o => o.date && o.date >= since);
  return {
    orders: n, cancelled, refunded, spent, years, first: dates[0] || null, avg: valid.length ? spent / valid.length : 0, biggest,
    refundedAmount: orders.filter(o => o.status === 'refunded').reduce((t, o) => t + o.amount, 0),
    recentOrders: recent.filter(o => o.status !== 'cancelled').length,
    recentCancelled: recent.filter(o => o.status === 'cancelled').length,
  };
}

// Estimation maison : ni Amazon ni Cdiscount ne publient leur vraie note client.
// Chaque critère donne des points (+ ou -) avec une phrase, affichés dans "Pourquoi X ?".
function clientScore(s) {
  if (!s.orders) return { score: 0, label: 'Pas de données', factors: [], notes: [] };
  const { recentOrders = 0, recentCancelled = 0, refundedAmount = 0 } = s;
  const c = s.cancelled / s.orders, r = s.refunded / s.orders, rv = s.spent ? refundedAmount / s.spent : 0;
  const pct = v => (v * 100).toFixed(1).replace('.', ',') + ' %';
  const num = v => Math.round(v).toLocaleString('fr-FR').replace(/\s/g, ' '); // "5 327" avec une espace insécable normale
  const yrs = Math.max(0, s.years);
  const f = (label, pts, detail) => ({ label, pts: Math.round(pts) || 0, detail }); // || 0 : évite d'afficher "-0"
  const factors = [
    f('Ancienneté', Math.min(12, yrs * 2), yrs >= 1 ? `Client depuis ${Math.floor(yrs)} an(s).` : 'Compte récent (moins d\'un an d\'historique).'),
    f('Volume', Math.min(12, s.orders / 10), `${s.orders} commandes au total.`),
    f('Dépenses', Math.min(10, s.spent / 600), `${num(s.spent)} € dépensés (hors annulées).`),
    f('Activité récente', recentOrders >= 6 ? 6 : recentOrders >= 1 ? 3 : 0,
      recentOrders ? `${recentOrders} commande(s) sur les 12 derniers mois.` : 'Aucune commande sur les 12 derniers mois.'),
    f('Fiabilité', c < 0.03 && r < 0.05 ? 5 : 0, c < 0.03 && r < 0.05 ? 'Très peu d\'annulations et de retours.' : 'Bonus réservé aux comptes avec moins de 3 % d\'annulations et 5 % de retours.'),
    f('Taux d\'annulation', -Math.min(20, Math.max(0, c - 0.03) * 250),
      `${s.cancelled} annulée(s), soit ${pct(c)}${c <= 0.03 ? ' : normal.' : ' (au-delà de 3 %, ça pèse).'}`),
    f('Annulations récentes', -Math.min(10, Math.max(0, recentCancelled - 2) * 2.5),
      `${recentCancelled} annulation(s) sur les 12 derniers mois${recentCancelled > 2 ? ' : beaucoup en peu de temps.' : '.'}`),
    f('Taux de retour', -Math.min(25, Math.max(0, r - 0.05) * 300),
      `${s.refunded} retournée(s)/remboursée(s), soit ${pct(r)}${r <= 0.05 ? ' : faible.' : ' : le critère le plus surveillé.'}`),
    f('Montant remboursé', -Math.min(10, Math.max(0, rv - 0.15) * 40),
      `${num(refundedAmount)} € remboursés, soit ${pct(rv)} des dépenses${rv <= 0.15 ? '.' : ' (au-delà de 15 %, ça pèse).'}`),
  ];
  const x = Math.max(0, Math.min(100, 50 + factors.reduce((t, k) => t + k.pts, 0)));
  const label = x >= 80 ? 'Excellent client' : x >= 65 ? 'Bon client' : x >= 45 ? 'Client moyen' : 'Client à surveiller';
  return { score: x, label, factors, notes: factors.map(k => k.detail) };
}

if (typeof module !== 'undefined') {
  module.exports = { AMAZON_ID, CDISCOUNT_ID, parseAmounts, amountOf, detailAmount, paidByGiftCard, parseDate, statusOf, refundPending, orderFromText, findBlocks, parseOrders, statsOf, clientScore };
}
