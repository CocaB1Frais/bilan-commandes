// Rendu du widget (page Amazon/Cdiscount) et du menu de l'extension : style minimaliste, clair/sombre automatique.
const WIDGET_CSS = `
  :host, .w, .pill { --bg: rgba(255,255,255,.86); --fg: #1d1d1f; --mut: rgba(60,60,67,.6); --sep: rgba(60,60,67,.16);
    --fill: rgba(0,0,0,.05); --acc: #0071e3; --ok: #34c759; --warn: #ff9500; --bad: #ff3b30;
    font: 13px/1.4 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
    letter-spacing: -.01em; -webkit-font-smoothing: antialiased; }
  @media (prefers-color-scheme: dark) {
    :host, .w, .pill { --bg: rgba(28,28,30,.92); --fg: #f5f5f7; --mut: rgba(235,235,245,.6); --sep: rgba(84,84,88,.55);
      --fill: rgba(255,255,255,.08); --acc: #0a84ff; --ok: #30d158; --warn: #ff9f0a; --bad: #ff453a; }
  }
  .w, .pill { background: var(--bg); color: var(--fg); box-shadow: 0 10px 40px rgba(0,0,0,.18), 0 0 0 .5px rgba(0,0,0,.08);
    -webkit-backdrop-filter: blur(24px) saturate(1.6); backdrop-filter: blur(24px) saturate(1.6); }
  .w { width: 300px; box-sizing: border-box; padding: 16px 18px 14px; border-radius: 22px; max-height: calc(100vh - 40px); overflow-y: auto; }
  button { all: unset; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--acc); outline-offset: 2px; border-radius: 8px; }
  .top { display: flex; align-items: center; gap: 4px; font-weight: 600; }
  .top b { flex: 1; } .ic { color: var(--mut); width: 26px; height: 26px; display: grid; place-items: center; border-radius: 13px; }
  .ic:hover { background: var(--fill); }
  .hero { display: flex; align-items: center; gap: 16px; margin: 14px 0 14px; }
  .big { font-size: 34px; font-weight: 600; letter-spacing: -.03em; line-height: 1; font-variant-numeric: tabular-nums; }
  .big small { font-size: 15px; font-weight: 500; color: var(--mut); }
  .lbl { font-weight: 600; margin-top: 4px; } .mut { color: var(--mut); font-size: 12px; }
  .row { display: flex; justify-content: space-between; align-items: baseline; padding: 8px 0; border-top: .5px solid var(--sep); }
  .row > span:first-child { color: var(--mut); }
  .row b { font-weight: 600; font-variant-numeric: tabular-nums; } .row i { font-style: normal; color: var(--mut); font-size: 11.5px; margin-left: 6px; }
  .wait { margin: 10px 0 2px; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--warn) 14%, transparent); }
  .wait b { color: var(--warn); } .wait div { display: flex; justify-content: space-between; font-size: 12px; margin-top: 3px; }
  .chart { border-top: .5px solid var(--sep); padding-top: 10px; margin-top: 2px; }
  .chart .cap { display: flex; justify-content: space-between; font-size: 11px; color: var(--mut); }
  .up { color: var(--bad); } .down { color: var(--ok); }
  details { border-top: .5px solid var(--sep); padding: 8px 0 0; margin-top: 10px; }
  summary { cursor: pointer; color: var(--acc); list-style: none; } summary::-webkit-details-marker { display: none; }
  ul { margin: 8px 0 2px; padding-left: 16px; color: var(--mut); font-size: 12px; } li { margin: 3px 0; }
  .fx { display: flex; justify-content: space-between; margin-top: 7px; } .fx b { font-variant-numeric: tabular-nums; color: var(--mut); }
  .fx b.pos { color: var(--ok); } .fx b.neg { color: var(--bad); } .fxd { color: var(--mut); font-size: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; margin-top: 6px; }
  td, th { padding: 4px 2px; text-align: right; border-top: .5px solid var(--sep); } th { color: var(--mut); font-weight: 500; border: 0; }
  td:first-child, th:first-child { text-align: left; }
  .btns { display: flex; gap: 8px; margin-top: 12px; }
  .btns button { flex: 1; text-align: center; padding: 8px; border-radius: 10px; background: var(--fill); font-weight: 500; }
  .btns button:first-child { background: var(--acc); color: #fff; }
  .foot { text-align: center; margin-top: 10px; font-size: 11px; color: var(--mut); }
  .discreet .amt { filter: blur(6px); }
  .pill { display: inline-flex; align-items: center; gap: 10px; padding: 9px 16px 9px 10px; border-radius: 999px; max-width: 300px; font-weight: 600; }
  .pill small { display: block; font-weight: 400; font-size: 11.5px; color: var(--mut); }
  .spin { animation: spin 1s linear infinite; transform-origin: center; }
  @keyframes spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
  /* --- iPhone : pastille "île" en haut, feuille qui monte du bas --- */
  .pill, .w, .scrim { pointer-events: auto; -webkit-tap-highlight-color: transparent; }
  .pill.island { position: fixed; top: calc(env(safe-area-inset-top) + 10px); left: 50%; transform: translateX(-50%);
    background: #000; color: #fff; padding: 6px 16px 6px 6px; min-height: 36px; box-sizing: border-box; white-space: nowrap;
    box-shadow: 0 8px 24px rgba(0,0,0,.28); -webkit-backdrop-filter: none; backdrop-filter: none; animation: drop .45s cubic-bezier(.32,.72,0,1); }
  .pill.island small { color: rgba(235,235,245,.6); white-space: normal; }
  .pill.island:has(small) { border-radius: 22px; max-width: calc(100vw - 24px); width: max-content; } /* message long : l'île s'élargit en carte */
  .pill.island:active { transform: translateX(-50%) scale(.96); transition: transform .1s ease-out; }
  .scrim { position: fixed; inset: 0; background: rgba(0,0,0,.24); animation: fade .3s ease; transition: opacity .3s ease; }
  .w.sheet { position: fixed; left: 0; right: 0; bottom: 0; width: auto; max-height: 86vh; max-height: 86dvh; border-radius: 22px 22px 0 0;
    padding: 6px 20px calc(16px + env(safe-area-inset-bottom)); overscroll-behavior: contain; font-size: 15px;
    animation: up .42s cubic-bezier(.32,.72,0,1); box-shadow: 0 -8px 30px rgba(0,0,0,.18); }
  .sheet .grab { width: 36px; height: 5px; border-radius: 3px; background: var(--sep); margin: 2px auto 8px; }
  .sheet .grab, .sheet .top { touch-action: none; cursor: grab; } /* glisser la feuille par le haut seulement */
  .sheet .ic { width: 36px; height: 36px; border-radius: 18px; }
  .sheet .btns button { padding: 13px; border-radius: 12px; }
  .sheet .row { padding: 11px 0; } .sheet .mut, .sheet .fxd, .sheet ul, .sheet .foot { font-size: 13px; }
  @keyframes up { from { transform: translateY(100%); } }
  @keyframes fade { from { opacity: 0; } }
  @keyframes drop { from { transform: translateX(-50%) translateY(-24px) scale(.6); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .w.sheet, .pill.island { animation: fade .2s ease; } }`;

const icon = paths => `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${paths}</svg>`;
const EYE = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
const scoreColor = s => s >= 65 ? 'var(--ok)' : s >= 45 ? 'var(--warn)' : 'var(--bad)';

// Anneau façon "Activité" : value de 0 à 100.
function ringSvg(value, size, stroke, color, cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, mid = size / 2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" class="${cls}">
    <circle cx="${mid}" cy="${mid}" r="${r}" fill="none" stroke="${color}" stroke-opacity=".2" stroke-width="${stroke}"/>
    <circle cx="${mid}" cy="${mid}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${(c * Math.max(0, Math.min(100, value)) / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${mid} ${mid})"/></svg>`;
}

// Petit bouton flottant. score = anneau de note, progress = 0..1 (ou true = en cours sans pourcentage).
// island = style iPhone (pastille noire en haut, comme la Dynamic Island).
function pillHtml({ act, title, sub = '', score = null, progress = null, island = false }) {
  const icon = score != null ? ringSvg(score, 24, 4, scoreColor(score))
    : progress === true ? ringSvg(25, 24, 4, 'var(--acc)', 'spin')
      : progress != null ? ringSvg(progress * 100, 24, 4, 'var(--acc)')
        : '<span aria-hidden="true" style="font-size:18px;line-height:1">📦</span>';
  const tag = act ? 'button' : 'div';
  return `<style>${WIDGET_CSS}</style><${tag} class="pill${island ? ' island' : ''}"${act ? ` data-act="${act}"` : ' role="status"'}>${icon}<span>${title}${sub ? `<small>${sub}</small>` : ''}</span></${tag}>`;
}

// actions : [["scan","Actualiser"], ["full","Tout relire"], ["close"]] ; opts.discreet floute les montants ;
// opts.sheet = feuille iPhone (fond assombri + poignée).
function widgetHtml(data, actions = [], opts = {}) {
  // Espace fine insécable → espace insécable normale : certaines polices de Firefox n'affichent pas la fine.
  const eur = (n, d = 0) => `<span class="amt">${n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: d, minimumFractionDigits: d }).replace(/ /g, ' ')}</span>`;
  const pct = (a, b) => b ? (a / b * 100).toFixed(1).replace('.', ',') + ' %' : '–';
  const head = `<style>${WIDGET_CSS}</style>${opts.sheet ? '<div class="scrim" data-act="close"></div>' : ''}<div class="w${opts.discreet ? ' discreet' : ''}${opts.sheet ? ' sheet' : ''}"${opts.sheet ? ' role="dialog" aria-label="Bilan commandes"' : ''}>${opts.sheet ? '<div class="grab" aria-hidden="true"></div>' : ''}<div class="top"><b>Bilan commandes</b>
    <button class="ic" data-act="discreet" aria-label="${opts.discreet ? 'Afficher' : 'Masquer'} les montants" title="${opts.discreet ? 'Afficher' : 'Masquer'} les montants">${icon(EYE + (opts.discreet ? '<path d="M3 3l18 18"/>' : ''))}</button>` +
    (actions.some(a => a[0] === 'close') ? `<button class="ic" data-act="close" aria-label="Réduire" title="Réduire">${icon('<path d="M6 6l12 12M18 6L6 18"/>')}</button>` : '') + '</div>';
  const btnList = actions.filter(a => a[0] !== 'close');
  const btns = btnList.length ? `<div class="btns">${btnList.map(([act, label]) => `<button data-act="${act}">${label}</button>`).join('')}</div>` : '';

  const sites = ['amazon', 'cdiscount'].filter(k => data[k]);
  const all = sites.flatMap(k => data[k].orders);
  if (!all.length) return head + '<p class="mut" style="margin:12px 0 4px">Pas encore d\'analyse. Ouvre tes commandes Amazon ou Cdiscount et lance l\'analyse.</p>' + btns + '</div>';

  const s = statsOf(all), sc = clientScore(s);
  const color = scoreColor(sc.score);

  // Remboursements en attente.
  const wait = all.filter(o => o.pending).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const waitBox = wait.length ? `<div class="wait"><b>En attente de remboursement · ${eur(wait.reduce((t, o) => t + o.amount, 0), 2)}</b>
    ${wait.map(o => `<div><span>Commande du ${o.date ? new Date(o.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '?'}</span><span>${eur(o.amount, 2)}</span></div>`).join('')}</div>` : '';

  // Courbe des dépenses par an.
  const byYear = {};
  for (const o of all) (byYear[o.date ? o.date.slice(0, 4) : '?'] ||= []).push(o);
  const years = Object.keys(byYear).filter(y => y !== '?').sort();
  let chart = '';
  if (years.length > 1) {
    const span = []; for (let y = +years[0]; y <= +years[years.length - 1]; y++) span.push(String(y));
    const vals = span.map(y => byYear[y] ? statsOf(byYear[y]).spent : 0), max = Math.max(...vals) || 1;
    const W = 264, H = 40, pts = vals.map((v, i) => [i * W / (span.length - 1), 4 + (H - 8) * (1 - v / max)]);
    const last = vals[vals.length - 1], prev = vals[vals.length - 2];
    // L'écart en % n'a de sens que si l'année d'avant n'est pas quasi vide.
    const delta = prev ? Math.round((last - prev) / prev * 100) : null;
    const deltaTxt = delta != null && Math.abs(delta) <= 300 ? ` <span class="${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${delta} %</span>` : '';
    chart = `<div class="chart"><div class="cap"><span>Dépenses par an</span><span>${span[span.length - 1]} : ${eur(last)}${deltaTxt}</span></div>
      <svg width="100%" viewBox="-4 0 ${W + 8} ${H}" role="img" aria-label="Dépenses par an : ${span.map((y, i) => `${y} ${Math.round(vals[i])} euros`).join(', ')}" style="display:block;margin:6px 0 2px">
        <polyline fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>
        ${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 3.5 : 2}" fill="var(--acc)"><title>${span[i]} : ${Math.round(vals[i])} €</title></circle>`).join('')}
      </svg><div class="cap"><span>${span[0]}</span><span>${span[span.length - 1]}</span></div></div>`;
  }

  const gift = all.filter(o => o.giftCard && o.status !== 'cancelled');
  const noPrice = all.filter(o => !o.amount && o.status !== 'cancelled').length;
  const money = t => t.replace(/(\d[\d  ]* ?€)/g, '<span class="amt">$1</span>'); // floutable en mode discret
  const sign = p => p > 0 ? `+${p}` : p < 0 ? `−${-p}` : '0';
  const factors = `<div class="fx"><span>Point de départ</span><b>50</b></div>` + sc.factors.map(k =>
    `<div class="fx"><span>${k.label}</span><b class="${k.pts > 0 ? 'pos' : k.pts < 0 ? 'neg' : ''}">${sign(k.pts)}</b></div><div class="fxd">${money(k.detail)}</div>`).join('');
  const notes = [
    ...(gift.length ? [`${gift.length} ${gift.length > 1 ? 'commandes payées' : 'commande payée'} par chèque-cadeau (${eur(gift.reduce((t, o) => t + o.amount, 0))}).`] : []),
    ...(noPrice ? [`${noPrice} commande(s) sans prix trouvé.`] : [])];
  const rows = years.slice().reverse().map(yr => {
    const t = statsOf(byYear[yr]);
    return `<tr><td>${yr}</td><td>${t.orders}</td><td>${eur(t.spent)}</td><td>${t.cancelled}</td><td>${t.refunded}</td></tr>`;
  }).join('');

  return head + `
    <div class="hero">${ringSvg(sc.score, 76, 9, color)}
      <div><div class="big">${sc.score}<small> /100</small></div><div class="lbl" style="color:${color}">${sc.label}</div>
      <div class="mut">${s.first ? `Client depuis ${s.first.slice(0, 4)}` : ''}</div></div></div>
    <div class="row"><span>Commandes</span><b>${s.orders}</b></div>
    <div class="row"><span>Dépensé</span><b>${eur(s.spent)}</b></div>
    <div class="row"><span>Annulées</span><b>${s.cancelled}<i>${pct(s.cancelled, s.orders)}</i></b></div>
    <div class="row"><span>Remboursées</span><b>${s.refunded}<i>${pct(s.refunded, s.orders)}</i></b></div>
    ${waitBox}${chart}
    <details><summary>Pourquoi ${sc.score} ?</summary>${factors}
      <ul>${notes.map(n => `<li>${n}</li>`).join('')}<li>Invisible pour l'extension : retours sans renvoi, réclamations « non reçu », litiges A-à-Z, rétrofacturations bancaires.</li></ul></details>
    <details><summary>Détail par année</summary><table><tr><th>Année</th><th>Cmd</th><th>Total</th><th>Ann.</th><th>Remb.</th></tr>${rows}</table></details>
    ${btns}
    <div class="foot">${sites.map(k => `${k === 'amazon' ? 'Amazon' : 'Cdiscount'} · ${new Date(data[k].scannedAt).toLocaleDateString('fr-FR')}`).join(' — ')} · note estimée</div></div>`;
}
