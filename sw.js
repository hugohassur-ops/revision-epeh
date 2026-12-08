// Service worker : fonctionnement hors ligne.
// Changer VERSION à chaque mise en ligne pour que les appareils récupèrent la nouvelle version.
const VERSION = 'epeh-2026-12-08-36';

const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/commun.js',
  'js/contenu.js',
  'js/expr.js',
  'js/format.js',
  'js/progression.js',
  'js/srs.js',
  'js/stockage.js',
  'js/vues/chapitre.js',
  'js/vues/divers.js',
  'js/vues/examen.js',
  'js/vues/formules.js',
  'js/vues/revision.js',
  'contenu/sommaire.json',
  'contenu/methode.json',
  'contenu/chapitres/A5.json',
  'contenu/chapitres/A6.json',
  'contenu/chapitres/A7.json',
  'contenu/chapitres/A8.json',
  'contenu/chapitres/A9.json',
  'contenu/chapitres/A10.json',
  'contenu/chapitres/A11.json',
  'contenu/chapitres/A12.json',
  'contenu/chapitres/C1.json',
  'contenu/chapitres/A4.json',
  'contenu/chapitres/A3.json',
  'contenu/chapitres/A2.json',
  'contenu/chapitres/A1.json',
  'contenu/chapitres/B14.json',
  'contenu/chapitres/B13.json',
  'contenu/chapitres/B12.json',
  'contenu/chapitres/B11.json',
  'contenu/chapitres/B10.json',
  'contenu/chapitres/B9.json',
  'contenu/chapitres/B8.json',
  'contenu/chapitres/B7.json',
  'contenu/chapitres/B6.json',
  'contenu/chapitres/B5.json',
  'contenu/chapitres/B4.json',
  'contenu/chapitres/B3bis.json',
  'contenu/chapitres/B3.json',
  'contenu/chapitres/B2.json',
  'contenu/chapitres/B1.json',
  'contenu/chapitres/A13.json',
  'contenu/chapitres/A14.json',
  'contenu/chapitres/A15.json',
  'contenu/examens/e4-blanc-1.json',
  'contenu/examens/e4-entrainement-1.json',
  'icones/icone.svg',
  'icones/icone-192.png',
  'icones/icone-512.png',
  'icones/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Réseau d'abord (contenu à jour), cache en secours (hors ligne).
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const copie = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copie)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});
