// Affiche la note (ex. "72") en petit sur l'icône de l'extension, mise à jour à chaque analyse.
// Chrome charge ce fichier seul (service worker) ; Firefox charge lib.js avant (voir manifest).
if (typeof clientScore === 'undefined' && typeof importScripts === 'function') importScripts('lib.js');
const ext = globalThis.browser ?? chrome;

async function updateBadge() {
  const d = await ext.storage.local.get(['amazon', 'cdiscount']);
  const all = [...(d.amazon?.orders || []), ...(d.cdiscount?.orders || [])];
  if (!all.length) return ext.action.setBadgeText({ text: '' });
  const { score } = clientScore(statsOf(all));
  await ext.action.setBadgeText({ text: String(score) });
  await ext.action.setBadgeBackgroundColor({ color: score >= 65 ? '#34c759' : score >= 45 ? '#ff9500' : '#ff3b30' });
  if (ext.action.setBadgeTextColor) await ext.action.setBadgeTextColor({ color: '#ffffff' });
}

ext.storage.onChanged.addListener(changes => { if (changes.amazon || changes.cdiscount) updateBadge(); });
ext.runtime.onStartup.addListener(updateBadge);
ext.runtime.onInstalled.addListener(updateBadge);
updateBadge();
