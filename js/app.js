// Point d'entrée : navigation, thème, routeur.
import { initialiser } from './contenu.js';
import { lire, modifier } from './stockage.js';
import { nettoyer, notifier, appliquerTheme } from './commun.js';
import { vueTableau, vueLexique, vueRecherche, vueReglages, vuePlus } from './vues/divers.js';
import { vueChapitres, vueChapitre, vueExercice } from './vues/chapitre.js';
import { vueFormules, vueFormule, vueAideMemoire } from './vues/formules.js';
import { vueReviser, vueSession, vueExpress } from './vues/revision.js';
import { vueExamens, vueExamen, vueMethode, vueJury, vueSoutenance } from './vues/examen.js';

const NAV = [
  { lien: '#/', icone: '🏠', libelle: 'Tableau de bord', court: 'Accueil', mobile: true },
  { lien: '#/chapitres', icone: '📚', libelle: 'Chapitres', court: 'Cours', mobile: true },
  { lien: '#/formules', icone: '🧮', libelle: 'Règles et formules', court: 'Formules', mobile: true },
  { lien: '#/reviser', icone: '🔁', libelle: 'Réviser', court: 'Réviser', mobile: true },
  { lien: '#/examen', icone: '📝', libelle: 'Méthode et examen' },
  { lien: '#/aide-memoire', icone: '📋', libelle: 'Aide-mémoire' },
  { lien: '#/lexique', icone: '📖', libelle: 'Lexique' },
  { lien: '#/recherche', icone: '🔍', libelle: 'Recherche' },
  { lien: '#/reglages', icone: '⚙️', libelle: 'Réglages et sauvegarde' },
  { lien: '#/plus', icone: '☰', libelle: 'Plus', court: 'Plus', mobile: true, mobileSeulement: true },
];

const ROUTES = [
  [/^\/?$/, vueTableau],
  [/^\/chapitres$/, vueChapitres],
  [/^\/chapitre\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/, vueChapitre],
  [/^\/exercice\/([^/]+)\/([^/]+)$/, vueExercice],
  [/^\/formules$/, vueFormules],
  [/^\/formule\/([^/]+)$/, vueFormule],
  [/^\/aide-memoire$/, vueAideMemoire],
  [/^\/reviser$/, vueReviser],
  [/^\/session$/, vueSession],
  [/^\/express$/, vueExpress],
  [/^\/examen$/, vueExamens],
  [/^\/examen\/([^/]+)$/, vueExamen],
  [/^\/methode\/([^/]+)$/, vueMethode],
  [/^\/jury(?:\/([^/]+))?$/, vueJury],
  [/^\/soutenance$/, vueSoutenance],
  [/^\/lexique(?:\/([^/]+))?$/, vueLexique],
  [/^\/recherche$/, vueRecherche],
  [/^\/reglages$/, vueReglages],
  [/^\/plus$/, vuePlus],
];

function construireNavigation() {
  document.getElementById('nav-laterale').innerHTML = NAV.filter((n) => !n.mobileSeulement)
    .map((n) => `<li><a href="${n.lien}"><span aria-hidden="true">${n.icone}</span>${n.libelle}</a></li>`).join('');
  document.getElementById('nav-onglets').innerHTML = NAV.filter((n) => n.mobile)
    .map((n) => `<li><a href="${n.lien}"><span aria-hidden="true">${n.icone}</span>${n.court}</a></li>`).join('');
}

function marquerNavigation(chemin) {
  const racine = `#/${chemin.split('/')[1] || ''}`;
  const equivalents = { '#/chapitre': '#/chapitres', '#/exercice': '#/chapitres', '#/formule': '#/formules', '#/session': '#/reviser', '#/express': '#/reviser', '#/methode': '#/examen', '#/jury': '#/examen', '#/soutenance': '#/examen' };
  const cible = equivalents[racine] || racine;
  const plus = ['#/examen', '#/aide-memoire', '#/lexique', '#/recherche', '#/reglages'].includes(cible);
  document.querySelectorAll('.barre-laterale a, .barre-onglets a').forEach((a) => {
    const actif = a.getAttribute('href') === cible || (plus && a.getAttribute('href') === '#/plus' && a.closest('.barre-onglets'));
    a.classList.toggle('actif', !!actif);
    if (actif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

async function router() {
  nettoyer();
  const brut = decodeURI(location.hash.replace(/^#/, '') || '/');
  const [chemin, requete] = brut.split('?');
  const params = new URLSearchParams(requete || '');
  const zone = document.getElementById('contenu');
  marquerNavigation(chemin);
  document.getElementById('btn-retour').hidden = chemin === '/' || chemin === '';
  for (const [motif, vue] of ROUTES) {
    const m = chemin.match(motif);
    if (m) {
      if (!params.has('garder')) window.scrollTo(0, 0);
      try {
        await vue(zone, m.slice(1).map((x) => (x ? decodeURIComponent(x) : x)), params);
      } catch (e) {
        console.error(e);
        zone.innerHTML = `<div class="carte"><h2>Oups</h2><p>Cette page n'a pas pu s'afficher : ${e.message}</p><p><a href="#/">Revenir au tableau de bord</a></p></div>`;
      }
      zone.focus({ preventScroll: true });
      return;
    }
  }
  zone.innerHTML = '<div class="carte"><h2>Page introuvable</h2><p><a href="#/">Revenir au tableau de bord</a></p></div>';
}

async function demarrer() {
  construireNavigation();
  appliquerTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', appliquerTheme);
  document.getElementById('btn-theme').addEventListener('click', () => {
    const actuel = document.documentElement.dataset.theme;
    modifier((e) => { e.reglages.theme = actuel === 'sombre' ? 'clair' : 'sombre'; });
    appliquerTheme();
    notifier(`Mode ${document.documentElement.dataset.theme} activé`);
  });
  document.getElementById('btn-retour').addEventListener('click', () => history.back());
  try {
    await initialiser();
  } catch (e) {
    document.getElementById('contenu').innerHTML = `<div class="carte"><h2>Contenu indisponible</h2><p>${e.message}</p><p>Vérifiez la connexion pour le premier lancement : ensuite l'application fonctionne hors ligne.</p></div>`;
    return;
  }
  window.addEventListener('hashchange', router);
  router();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker non enregistré', e));
  }
}

demarrer();
