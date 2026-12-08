// Chargement du contenu (fichiers JSON séparés du code) et index de recherche.
let sommaire = null;
let methode = null;
const chapitres = new Map();
const examens = new Map();

async function charger(chemin) {
  const r = await fetch(`contenu/${chemin}`);
  if (!r.ok) throw new Error(`Contenu introuvable : ${chemin}`);
  return r.json();
}

export async function initialiser() {
  sommaire = await charger('sommaire.json');
  const fichiers = listeChapitres().filter((c) => c.fichier);
  await Promise.all(fichiers.map(async (c) => chapitres.set(c.id, await charger(c.fichier))));
  await Promise.all((sommaire.examens || []).map(async (e) => examens.set(e.id, await charger(e.fichier))));
  methode = await charger('methode.json');
}

export const infos = () => sommaire;
export const methodeExamen = () => methode;
export const chapitre = (id) => chapitres.get(id);
export const examen = (id) => examens.get(id);
export const listeExamens = () => [...examens.values()];

// Liste à plat de tous les chapitres du sommaire, disponibles ou non.
export function listeChapitres() {
  const liste = [];
  for (const livre of sommaire.livres) {
    for (const theme of livre.themes) {
      for (const c of theme.chapitres) {
        liste.push({ ...c, livre: livre.id, livreTitre: livre.titre, theme: theme.titre, themeNumero: theme.numero, annee: theme.annee, epreuve: theme.epreuve, disponible: !!c.fichier });
      }
    }
  }
  return liste;
}

export const chapitresDisponibles = () => listeChapitres().filter((c) => c.disponible);

export function toutesFormules() {
  const r = [];
  for (const [id, c] of chapitres) for (const f of c.formules || []) r.push({ ...f, chap: id, chapTitre: c.titre });
  return r;
}

export function formule(id) {
  return toutesFormules().find((f) => f.id === id);
}

export function lexique() {
  const r = [];
  for (const [id, c] of chapitres) for (const l of c.lexique || []) r.push({ ...l, chap: id });
  return r.sort((a, b) => a.terme.localeCompare(b.terme, 'fr'));
}

const normaliser = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[*=]/g, '');

// Recherche globale : cours, formules, lexique, flashcards, quiz, pièges, méthode.
export function rechercher(requete) {
  const mots = normaliser(requete).split(/\s+/).filter((m) => m.length > 1);
  if (!mots.length) return [];
  const resultats = [];
  const tester = (texte) => { const n = normaliser(texte); return mots.every((m) => n.includes(m)); };
  const extrait = (texte) => {
    const t = String(texte).replace(/[*=]/g, '').replace(/\n/g, ' ');
    const i = normaliser(t).indexOf(mots[0]);
    const debut = Math.max(0, i - 50);
    return (debut > 0 ? '…' : '') + t.slice(debut, debut + 160) + (t.length > debut + 160 ? '…' : '');
  };
  for (const [id, c] of chapitres) {
    for (const s of c.cours) {
      for (const b of s.blocs) {
        const texte = [b.titre, b.terme, b.md, b.question, b.reponse, ...(b.lignes || []).flat(), ...(b.niveaux || []).map((n) => `${n.libelle} ${n.explication}`), ...(b.elements || []).map((e) => `${e.texte} ${e.explication || ''}`)].filter(Boolean).join(' ');
        if (tester(`${s.titre} ${texte}`)) { resultats.push({ type: 'Cours', titre: `${id} · ${s.titre}`, extrait: extrait(texte), lien: `#/chapitre/${id}/cours/${s.id}` }); break; }
      }
    }
    for (const f of c.formules || []) {
      const texte = `${f.nom} ${f.expression} ${f.role} ${f.interpretation}`;
      if (tester(texte)) resultats.push({ type: 'Formule', titre: f.nom, extrait: f.expression, lien: `#/formule/${f.id}` });
    }
    for (const l of c.lexique || []) {
      if (tester(`${l.terme} ${l.definition}`)) resultats.push({ type: 'Lexique', titre: l.terme, extrait: l.definition, lien: `#/lexique/${encodeURIComponent(l.terme)}` });
    }
    for (const q of c.quiz || []) {
      if (tester(`${q.question} ${q.explication}`)) resultats.push({ type: 'Quiz', titre: `${id} · ${q.question}`, extrait: q.explication, lien: `#/chapitre/${id}/quiz` });
    }
    for (const p of c.pieges || []) {
      if (tester(`${p.piege} ${p.correction}`)) resultats.push({ type: 'Piège', titre: `${id} · ${p.piege}`, extrait: p.correction, lien: `#/chapitre/${id}/pieges` });
    }
    for (const e of c.exercices || []) {
      if (tester(`${e.titre} ${e.contexte}`)) resultats.push({ type: 'Exercice', titre: `${id} · ${e.titre}`, extrait: extrait(e.contexte), lien: `#/exercice/${id}/${e.id}` });
    }
  }
  if (methode) {
    for (const q of methode.questionsJury) {
      if (tester(`${q.question} ${q.pistes}`)) resultats.push({ type: 'Jury E5', titre: q.question, extrait: q.pistes, lien: `#/jury/${q.id}` });
    }
    for (const m of methode.e4.methode) {
      if (tester(`${m.titre} ${m.md}`)) resultats.push({ type: 'Méthode E4', titre: m.titre, extrait: extrait(m.md), lien: '#/methode/e4' });
    }
  }
  return resultats;
}
