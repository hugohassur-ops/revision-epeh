// Répétition espacée (variante simplifiée de SM-2).
// Chaque élément (flashcard ou question ratée) a une échéance ; noter 0 à 3 la fixe.
import { lire, modifier, aujourdhui } from './stockage.js';

export const NOTES = [
  { valeur: 0, libelle: 'À revoir', aide: 'Je ne savais pas' },
  { valeur: 1, libelle: 'Difficile', aide: 'Trouvé avec effort' },
  { valeur: 2, libelle: 'Bien', aide: 'Trouvé sans hésiter' },
  { valeur: 3, libelle: 'Facile', aide: 'Évident' },
];

export const cle = (type, chap, id) => `${type}:${chap}:${id}`;

export function element(type, chap, id) {
  return lire().srs[cle(type, chap, id)];
}

// Calcul pur, testable : renvoie le nouvel état de l'élément.
export function planifier(el, note, jour = aujourdhui()) {
  const e = { repetitions: 0, intervalle: 0, facilite: 2.5, erreurs: 0, ...el };
  if (note === 0) {
    e.repetitions = 0;
    e.intervalle = 0;
    e.erreurs += 1;
    e.facilite = Math.max(1.3, e.facilite - 0.2);
  } else {
    e.repetitions += 1;
    if (e.repetitions === 1) e.intervalle = note === 3 ? 3 : 1;
    else if (e.repetitions === 2) e.intervalle = note === 1 ? 2 : note === 3 ? 6 : 3;
    else e.intervalle = Math.max(1, Math.round(e.intervalle * e.facilite * (note === 1 ? 0.6 : note === 3 ? 1.3 : 1)));
    e.facilite = Math.max(1.3, e.facilite + (note === 1 ? -0.15 : note === 3 ? 0.15 : 0));
  }
  const d = new Date(`${jour}T12:00:00`);
  d.setDate(d.getDate() + e.intervalle);
  e.echeance = d.toISOString().slice(0, 10);
  e.derniereNote = note;
  return e;
}

export function noter(type, chap, id, note) {
  modifier((etat) => {
    const k = cle(type, chap, id);
    etat.srs[k] = { ...planifier(etat.srs[k], note), type, chap, id };
  });
}

// Une question de quiz ratée entre dans les révisions dès aujourd'hui.
export function ajouterErreurQuiz(chap, id) {
  modifier((etat) => {
    const k = cle('quiz', chap, id);
    const e = etat.srs[k] || { type: 'quiz', chap, id, repetitions: 0, intervalle: 0, facilite: 2.5, erreurs: 0 };
    e.erreurs = (e.erreurs || 0) + 1;
    e.repetitions = 0;
    e.intervalle = 0;
    e.echeance = aujourdhui();
    etat.srs[k] = e;
  });
}

export function aReviser(jour = aujourdhui()) {
  return Object.values(lire().srs).filter((e) => e.echeance && e.echeance <= jour);
}

// Flashcards jamais vues : elles sont proposées en plus des échéances (10 par jour au plus).
export function nouvelles(flashcards, chap, max = 10) {
  const srs = lire().srs;
  return flashcards.filter((f) => !srs[cle('flash', chap, f.id)]).slice(0, max);
}

export function maitrise(type, chap, id) {
  const e = element(type, chap, id);
  return !!e && e.intervalle >= 6;
}
