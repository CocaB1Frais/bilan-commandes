const ext = globalThis.browser ?? chrome; // Firefox : "browser" renvoie des promesses
const SITES = ['https://www.amazon.fr/*', 'https://*.cdiscount.com/*'];
const w = document.getElementById('w');

const render = () => ext.storage.local.get(['amazon', 'cdiscount', 'discreet'])
  .then(d => { w.innerHTML = widgetHtml(d, [], { discreet: d.discreet }); });
render();

w.addEventListener('click', e => {
  if (e.target.closest('[data-act="discreet"]')) {
    ext.storage.local.get('discreet').then(d => ext.storage.local.set({ discreet: !d.discreet })).then(render);
  }
});
document.querySelectorAll('[data-url]').forEach(b => b.onclick = () => { ext.tabs.create({ url: b.dataset.url }); window.close(); });

// Firefox peut installer l'extension sans l'accès aux sites : sans lui, aucun bouton n'apparaît sur Amazon.
const perm = document.getElementById('perm');
ext.permissions.contains({ origins: SITES }).then(ok => { perm.hidden = ok; });
perm.onclick = () => ext.permissions.request({ origins: SITES }).then(ok => { perm.hidden = ok; });
