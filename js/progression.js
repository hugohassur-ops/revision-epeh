// Calcul de la progression et des points faibles à partir de l'état sauvegardé.
import { lire } from './stockage.js';
import { maitrise } from './srs.js';
import { chapitre as contenuChapitre, chapitresDisponibles } from './contenu.js';

export function progressionChapitre(id) {
  const c = contenuChapitre(id);
  if (!c) return null;
  const p = lire().chapitres[id] || { sectionsLues: [], quiz: {}, exercices: {} };
  const cours = (p.sectionsLues || []).filter((s) => c.cours.some((x) => x.id === s)).length / c.cours.length;
  const quizOk = c.quiz.filter((q) => p.quiz?.[q.id]?.dernier === true).length / c.quiz.length;
  const nbQuestionsExo = c.exercices.reduce((n, e) => n + e.questions.length, 0);
  const exoOk = c.exercices.reduce((n, e) => n + e.questions.filter((q) => p.exercices?.[`${e.id}.${q.id}`]?.reussi).length, 0) / nbQuestionsExo;
  const flash = c.flashcards.filter((f) => maitrise('flash', id, f.id)).length / c.flashcards.length;
  const global = (cours + quizOk + exoOk + flash) / 4;
  return { cours, quiz: quizOk, exercices: exoOk, flashcards: flash, global };
}

// Points faibles : questions de quiz et formules les plus ratées.
export function pointsFaibles(max = 5) {
  const etat = lire();
  const liste = [];
  for (const c of chapitresDisponibles()) {
    const contenu = contenuChapitre(c.id);
    const p = etat.chapitres[c.id];
    for (const q of contenu.quiz) {
      const s = p?.quiz?.[q.id];
      if (s && s.ko > 0 && s.dernier === false) liste.push({ score: s.ko - s.ok * 0.5, titre: q.question, chap: c.id, lien: `#/chapitre/${c.id}/quiz`, type: 'Quiz' });
    }
    for (const f of contenu.formules) {
      const s = etat.formules[f.id];
      if (s && s.ko > s.ok) liste.push({ score: s.ko - s.ok, titre: f.nom, chap: c.id, lien: `#/formule/${f.id}`, type: 'Formule' });
    }
    for (const e of contenu.exercices) {
      for (const q of e.questions) {
        const s = p?.exercices?.[`${e.id}.${q.id}`];
        if (s && !s.reussi && s.essais > 0) liste.push({ score: s.essais * 0.8, titre: `${e.titre} – ${q.enonce}`, chap: c.id, lien: `#/exercice/${c.id}/${e.id}`, type: 'Exercice' });
      }
    }
  }
  return liste.sort((a, b) => b.score - a.score).slice(0, max);
}
