// Progression enregistrée sur l'appareil (localStorage), avec export et import.
const CLE = 'epeh.v1';

const ETAT_VIDE = () => ({
  version: 1,
  reglages: { theme: 'auto', formeE5: 'ccf' },
  chapitres: {},
  srs: {},
  formules: {},
  examens: {},
  jury: {},
  activite: {},
});

let etat = charger();

function charger() {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return ETAT_VIDE();
    return fusionner(ETAT_VIDE(), JSON.parse(brut));
  } catch {
    return ETAT_VIDE();
  }
}

function fusionner(base, donnees) {
  const r = { ...base, ...donnees };
  for (const k of Object.keys(base)) {
    if (typeof base[k] === 'object' && base[k] && !Array.isArray(base[k])) r[k] = { ...base[k], ...(donnees?.[k] || {}) };
  }
  return r;
}

export function lire() { return etat; }

export function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { console.error('Sauvegarde impossible', e); }
}

export function modifier(fn) {
  fn(etat);
  noterActivite();
  sauver();
}

export function aujourdhui(decalageJours = 0) {
  const d = new Date();
  d.setDate(d.getDate() + decalageJours);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function noterActivite() {
  const j = aujourdhui();
  etat.activite[j] = (etat.activite[j] || 0) + 1;
}

export function chapitre(id) {
  if (!etat.chapitres[id]) etat.chapitres[id] = { sectionsLues: [], quiz: {}, exercices: {}, verifs: {} };
  const c = etat.chapitres[id];
  c.sectionsLues ??= []; c.quiz ??= {}; c.exercices ??= {}; c.verifs ??= {};
  return c;
}

// Nombre de jours consécutifs avec au moins une activité (jusqu'à aujourd'hui ou hier).
export function serie() {
  let n = 0;
  let decalage = etat.activite[aujourdhui()] ? 0 : -1;
  while (etat.activite[aujourdhui(decalage)]) { n++; decalage--; }
  return n;
}

export function exporter() {
  const donnees = JSON.stringify({ application: 'revision-epeh', exporteLe: new Date().toISOString(), etat }, null, 1);
  return new Blob([donnees], { type: 'application/json' });
}

export function importer(texte) {
  const obj = JSON.parse(texte);
  const donnees = obj?.application === 'revision-epeh' ? obj.etat : obj;
  if (!donnees || typeof donnees !== 'object' || !('chapitres' in donnees)) {
    throw new Error("Ce fichier n'est pas une sauvegarde de l'application.");
  }
  etat = fusionner(ETAT_VIDE(), donnees);
  sauver();
}

export function reinitialiser() {
  const reglages = etat.reglages;
  etat = ETAT_VIDE();
  etat.reglages = reglages;
  sauver();
}
