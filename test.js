// node test.js
const assert = require('assert');
const L = require('./lib.js');

assert.deepStrictEqual(L.parseAmounts('Total 1 234,56 € et 45,99€ et EUR 12,00 mais pas 3,50'), [1234.56, 45.99, 12]);
assert.strictEqual(L.amountOf('Commande effectuée le 12 mars 2024 Total 45,99 € Livraison 2,99 €'), 45.99);
assert.strictEqual(L.amountOf('Article 10,00 € Article 25,50 €'), 25.5);
assert.strictEqual(L.detailAmount('Sous-total des articles : 40,00 € Livraison : 4,99 € Total : 44,99 €'), 44.99);
assert.strictEqual(L.parseDate('Commande effectuée le 1er déc. 2019'), '2019-12-01');
assert.strictEqual(L.parseDate('le 7 juillet 2021 puis 01/02/2022'), '2021-07-07');
assert.strictEqual(L.parseDate('Passée le 05/03/2023'), '2023-03-05');
assert.strictEqual(L.parseDate('rien'), null);
assert.strictEqual(L.statusOf('Commande annulée'), 'cancelled');
assert.strictEqual(L.statusOf('Annuler des articles'), 'ok');
assert.strictEqual(L.statusOf('Remboursement émis'), 'refunded');
assert.strictEqual(L.statusOf('Retourner ou remplacer des articles'), 'ok');

// Faux DOM : liste contenant deux cartes de commande.
const el = (text, children = []) => ({ textContent: text || children.map(c => c.textContent).join(' '), children });
const card1 = el('', [el('Commande effectuée le 12 mars 2024'), el('Total 45,99 €'), el('N° de commande 405-1234567-1234567')]);
const card2 = el('', [el('Annulée'), el('Total 10,00 €'), el('N° de commande 171-7654321-7654321')]);
const page = el('', [el('', [card1, card2])]);
const orders = L.parseOrders(page, L.AMAZON_ID);
assert.deepStrictEqual(orders, [
  { id: '405-1234567-1234567', date: '2024-03-12', amount: 45.99, status: 'ok' },
  { id: '171-7654321-7654321', date: null, amount: 10, status: 'cancelled' },
]);
assert.deepStrictEqual([...'Commande n° 2311ABC123 et commande disponible'.matchAll(L.CDISCOUNT_ID)].map(m => m[1]), ['2311ABC123']);

// Texte au format des pages Amazon (données fictives) (espaces insécables fines dans les montants).
const real = el('', [el('', [
  el('', [el('Commande effectuée le 16 octobre 2026 Total 1 694,42 € Livraison à Jean Test N° de commande 405-0000001-0000001'),
    el('Retour demandé Votre remboursement sera traité lorsque nous aurons reçu votre article.')]),
  el('Commande effectuée le 16 octobre 2026 N° de commande 405-0000002-0000002 Annulé(s) Téléphone exemple'),
  el('Commande effectuée le 14 septembre 2024 Total 0,00 € Livraison à Amazon Locker N° de commande 405-0000003-0000003 Article exemple'),
]), el('Acheter à nouveau Produit A 7,89 € Produit B 26,99 €')]);
assert.deepStrictEqual(L.parseOrders(real, L.AMAZON_ID), [
  { id: '405-0000001-0000001', date: '2026-10-16', amount: 1694.42, status: 'refunded', pending: true },
  { id: '405-0000002-0000002', date: '2026-10-16', amount: 0, status: 'cancelled' },
  { id: '405-0000003-0000003', date: '2024-09-14', amount: 0, status: 'ok' },
]);
// Page détail (format réel, montants fictifs) payée par chèque-cadeau.
const gift = 'Mode de paiement Chèque-cadeau Amazon Récapitulatif de commande Articles : 9,91 € Livraison : 0,00 € Total hors TVA : 9,91 € Estimation de la TVA : 1,98 € Total : 11,89 € Montant du chèque-cadeau : -11,89 € Montant total TTC : 0,00 €';
assert.strictEqual(L.detailAmount(gift), 11.89);
assert.ok(L.paidByGiftCard(gift));
assert.strictEqual(L.detailAmount('Montant total : 0,00 €'), 0);
assert.strictEqual(L.detailAmount('Total hors TVA : 36,55 € Total : 41,90 € Bon de réduction: -2,99 € Montant du chèque-cadeau : -38,91 € Montant total TTC : 0,00 €'), 38.91);

// Textes de retours au format Amazon.
assert.ok(L.refundPending('Retour demandé Votre remboursement sera traité lorsque nous aurons reçu votre article'));
assert.ok(L.refundPending('Retour reçu Nous traiterons votre remboursement dans 2 à 3 jours.'));
assert.ok(!L.refundPending('Retour terminé Votre retour a été traité. Votre remboursement a été émis.'));

const s = L.statsOf(orders);
assert.strictEqual(s.spent, 45.99);
assert.strictEqual(s.cancelled, 1);
// Note : un critère à la fois, le reste identique (profil de base fictif).
const base = { orders: 100, cancelled: 2, refunded: 3, spent: 3000, years: 5, refundedAmount: 150, recentOrders: 10, recentCancelled: 0 };
const pts = (s, label) => L.clientScore(s).factors.find(k => k.label === label).pts;
const score = s => L.clientScore(s).score;
assert.ok(score({ ...base, years: 8 }) > score(base), 'ancienneté');
assert.ok(score({ ...base, orders: 120, cancelled: 2, refunded: 3 }) > score(base), 'volume');
assert.ok(score({ ...base, spent: 6000, refundedAmount: 150 }) > score(base), 'dépenses');
assert.strictEqual(pts({ ...base, recentOrders: 0 }, 'Activité récente'), 0);
assert.strictEqual(pts(base, 'Fiabilité'), 5);
assert.strictEqual(pts({ ...base, cancelled: 10 }, 'Fiabilité'), 0);
assert.ok(pts({ ...base, cancelled: 10 }, 'Taux d\'annulation') < 0, 'annulations');
assert.strictEqual(pts({ ...base, recentCancelled: 2 }, 'Annulations récentes'), 0); // 2 en un an : toléré
assert.ok(pts({ ...base, recentCancelled: 5 }, 'Annulations récentes') < 0, 'annulations récentes');
assert.ok(pts({ ...base, refunded: 15 }, 'Taux de retour') < 0, 'taux de retour');
assert.strictEqual(pts(base, 'Montant remboursé'), 0); // 5 % des dépenses : normal
assert.ok(pts({ ...base, refundedAmount: 1500 }, 'Montant remboursé') < 0, 'montant remboursé');
// Le score est bien 50 + la somme des points affichés.
const sc = L.clientScore(base);
assert.strictEqual(sc.score, Math.max(0, Math.min(100, 50 + sc.factors.reduce((t, k) => t + k.pts, 0))));
// Montants lisibles dans le détail : séparateur des milliers = espace insécable normale.
assert.strictEqual(L.clientScore({ ...base, spent: 5327.22 }).factors[2].detail, '5 327 € dépensés (hors annulées).');
// Profils extrêmes.
const good = L.clientScore({ orders: 300, cancelled: 3, refunded: 6, spent: 9000, years: 10, refundedAmount: 200, recentOrders: 30 });
const bad = L.clientScore({ orders: 50, cancelled: 10, refunded: 15, spent: 900, years: 1, refundedAmount: 400, recentOrders: 2, recentCancelled: 6 });
assert.ok(good.score >= 80 && bad.score < 45, `${good.score} / ${bad.score}`);
// statsOf : 12 derniers mois et montant remboursé.
const today = new Date().toISOString().slice(0, 10);
const st = L.statsOf([{ id: 'a', date: today, amount: 50, status: 'refunded' }, { id: 'b', date: today, amount: 0, status: 'cancelled' }, { id: 'c', date: '2015-01-01', amount: 20, status: 'ok' }]);
assert.deepStrictEqual([st.refundedAmount, st.recentOrders, st.recentCancelled], [50, 1, 1]);
console.log('OK - tous les tests passent');
