// Révisions : répétition espacée du jour et révision express de 10 minutes.
import { chapitresDisponibles, chapitre as contenuChapitre, toutesFormules } from '../contenu.js';
import { lire, modifier, chapitre as etatChapitre } from '../stockage.js';
import { aReviser, nouvelles, noter, ajouterErreurQuiz, NOTES } from '../srs.js';
import { md, echapper, definirTitre, melanger, minuteurTexte, quandQuitter, barre } from '../commun.js';
import { monterEntrainement } from './formules.js';

const sansP = (html) => html.replace(/^<p>|<\/p>$/g, '');

function nouvellesDuJour() {
  const liste = [];
  for (const c of chapitresDisponibles()) {
    for (const f of nouvelles(contenuChapitre(c.id).flashcards, c.id, 10)) liste.push({ type: 'flash', chap: c.id, id: f.id, nouveau: true });
  }
  return liste.slice(0, 10);
}

export function vueReviser(zone) {
  definirTitre('Réviser');
  const dues = aReviser();
  const flash = dues.filter((d) => d.type === 'flash').length;
  const quiz = dues.filter((d) => d.type === 'quiz').length;
  const neuves = nouvellesDuJour().length;
  zone.innerHTML = `<section class="carte">
      <h2>À réviser aujourd'hui</h2>
      <div class="chiffres"><div><strong>${flash}</strong><span>flashcards à revoir</span></div><div><strong>${quiz}</strong><span>questions ratées</span></div><div><strong>${neuves}</strong><span>nouvelles cartes</span></div></div>
      ${flash + quiz + neuves ? '<a class="bouton principal grand" href="#/session">Commencer la séance</a>' : "<p>Rien à réviser pour l'instant. Faites un quiz ou des exercices : les erreurs reviendront ici au bon moment.</p>"}
    </section>
    <section class="carte"><h2>⚡ Révision express (10 minutes)</h2><p>Un mélange chronométré : cartes à revoir, questions sur vos points faibles et un calcul à valeurs aléatoires.</p><a class="bouton principal" href="#/express">Lancer 10 minutes</a></section>
    <section class="carte"><h2>Comment ça marche ?</h2>${md("Chaque carte est notée **À revoir**, **Difficile**, **Bien** ou **Facile**. Une carte bien sue revient dans 1 jour, puis 3, puis de plus en plus tard ; une carte ratée revient le jour même. Une question de quiz ratée entre aussi dans vos révisions. C'est la **répétition espacée** : on révise juste avant d'oublier.")}</section>`;
}

// Affiche un élément de révision (flashcard ou question de quiz) ; appelle suite(note) après réponse.
function afficherElement(el, item, suite) {
  const c = contenuChapitre(item.chap);
  if (item.type === 'flash') {
    const f = c.flashcards.find((x) => x.id === item.id);
    if (!f) { suite(null); return; }
    el.innerHTML = `<p class="surtitre">${item.chap} · flashcard${item.nouveau ? ' · nouvelle' : ''}</p>
      <div class="flashcard carte"><div class="recto">${sansP(md(f.recto))}</div><div class="verso" hidden>${md(f.verso)}</div></div>
      <p class="aide">Répondez dans votre tête, puis retournez.</p><div class="actions"><button class="bouton principal" data-retourner>Retourner</button></div>`;
    const retourner = () => {
      el.querySelector('.verso').hidden = false;
      el.querySelector('.aide').textContent = 'Comment était-ce ?';
      el.querySelector('.actions').innerHTML = NOTES.map((n) => `<button class="bouton note n${n.valeur}" data-note="${n.valeur}">${n.libelle}</button>`).join('');
      el.querySelectorAll('[data-note]').forEach((b) => b.onclick = () => { const v = Number(b.dataset.note); noter('flash', item.chap, item.id, v); suite(v); });
    };
    el.querySelector('[data-retourner]').onclick = retourner;
    el.querySelector('.flashcard').onclick = retourner;
  } else if (item.type === 'quiz') {
    const q = c.quiz.find((x) => x.id === item.id);
    if (!q) { suite(null); return; }
    el.innerHTML = `<p class="surtitre">${item.chap} · question de quiz</p><section class="carte quiz"><h3>${echapper(q.question)}</h3><div class="choix">${q.choix.map((ch, k) => `<button class="choix-btn" data-k="${k}">${echapper(ch)}</button>`).join('')}</div><div class="explication" hidden></div><div class="actions"></div></section>`;
    el.querySelectorAll('.choix-btn').forEach((b) => b.onclick = () => {
      const juste = Number(b.dataset.k) === q.bonne;
      el.querySelectorAll('.choix-btn').forEach((x) => { x.disabled = true; if (Number(x.dataset.k) === q.bonne) x.classList.add('juste'); });
      if (!juste) b.classList.add('faux');
      const ex = el.querySelector('.explication');
      ex.hidden = false;
      ex.innerHTML = `<p class="${juste ? 'ok' : 'ko'}">${juste ? '✓ Bonne réponse' : '✗ Raté'}</p>${md(q.explication)}`;
      modifier(() => { const s = etatChapitre(item.chap).quiz[q.id] || { ok: 0, ko: 0 }; if (juste) s.ok++; else s.ko++; s.dernier = juste; etatChapitre(item.chap).quiz[q.id] = s; });
      if (juste) noter('quiz', item.chap, q.id, 2); else ajouterErreurQuiz(item.chap, q.id);
      el.querySelector('.actions').innerHTML = '<button class="bouton principal" data-suivant>Continuer →</button>';
      el.querySelector('[data-suivant]').onclick = () => suite(juste ? 2 : 0);
    });
  } else if (item.type === 'formule') {
    const f = toutesFormules().find((x) => x.id === item.id);
    el.innerHTML = `<p class="surtitre">${f.chap} · calcul</p><section class="carte"><h3>${echapper(f.nom)}</h3><div id="entr-x"></div><div class="actions"><button class="bouton principal" data-suivant hidden>Continuer →</button></div></section>`;
    monterEntrainement(el.querySelector('#entr-x'), f, (juste) => {
      const b = el.querySelector('[data-suivant]');
      b.hidden = false;
      b.onclick = () => suite(juste ? 2 : 0);
    });
  }
}

export function vueSession(zone) {
  definirTitre('Séance de révision');
  const file = melanger([...aReviser(), ...nouvellesDuJour()]);
  const total = file.length;
  let faits = 0;
  let rates = 0;
  const repris = new Set();
  const suivant = () => {
    if (!file.length) {
      zone.innerHTML = `<section class="carte centre"><h2>Séance terminée 🎉</h2><p>${faits} élément(s) révisé(s)${rates ? `, dont ${rates} à revoir bientôt` : ''}.</p><a class="bouton principal" href="#/">Tableau de bord</a></section>`;
      return;
    }
    const item = file.shift();
    zone.innerHTML = `<div class="compteur">${faits} / ${total} ${barre(faits / Math.max(1, total) * 100, 'Avancement')}</div><div id="elt"></div>`;
    afficherElement(zone.querySelector('#elt'), item, (note) => {
      faits++;
      const k = `${item.type}:${item.chap}:${item.id}`;
      if (note === 0) { rates++; if (!repris.has(k)) { repris.add(k); file.push({ ...item, nouveau: false }); } }
      suivant();
    });
  };
  if (!total) { zone.innerHTML = '<section class="carte"><p>Rien à réviser maintenant.</p><a href="#/reviser">Retour</a></section>'; return; }
  suivant();
}

// Révision express : 10 minutes, file composée automatiquement.
export function vueExpress(zone) {
  definirTitre('Révision express');
  const etat = lire();
  const dues = melanger(aReviser()).slice(0, 6);
  const neuves = nouvellesDuJour().slice(0, 3);
  const questions = [];
  for (const c of chapitresDisponibles()) {
    const contenu = contenuChapitre(c.id);
    const p = etat.chapitres[c.id];
    const triees = [...contenu.quiz].sort((a, b) => {
      const sa = p?.quiz?.[a.id]; const sb = p?.quiz?.[b.id];
      const poids = (s) => (s ? (s.dernier === false ? 0 : 2) : 1) + Math.random();
      return poids(sa) - poids(sb);
    });
    for (const q of triees.slice(0, 5)) questions.push({ type: 'quiz', chap: c.id, id: q.id });
  }
  const dejaQuiz = new Set(dues.filter((d) => d.type === 'quiz').map((d) => `${d.chap}:${d.id}`));
  const formules = toutesFormules();
  const pireFormule = [...formules].sort((a, b) => ((etat.formules[b.id]?.ko || 0) - (etat.formules[b.id]?.ok || 0)) - ((etat.formules[a.id]?.ko || 0) - (etat.formules[a.id]?.ok || 0)) || Math.random() - 0.5)[0];
  const file = [...dues, ...neuves, ...questions.filter((q) => !dejaQuiz.has(`${q.chap}:${q.id}`)).slice(0, 5), ...(pireFormule ? [{ type: 'formule', chap: pireFormule.chap, id: pireFormule.id }] : [])];
  const fin = Date.now() + 10 * 60 * 1000;
  let faits = 0;
  let justes = 0;
  zone.innerHTML = `<div class="chrono-barre"><span>⏱ <strong id="chrono">10:00</strong></span><span id="avance">0 / ${file.length}</span><button class="bouton petit" id="arreter">Terminer</button></div><div id="elt"></div>`;
  const chrono = zone.querySelector('#chrono');
  const terminer = (raison) => {
    clearInterval(minuteur);
    zone.innerHTML = `<section class="carte centre"><h2>${raison}</h2><p>${faits} élément(s) traité(s), ${justes} réussi(s).</p><p class="discret">Les erreurs sont ajoutées à vos révisions.</p><a class="bouton principal" href="#/">Tableau de bord</a> <a class="bouton" href="#/express">Relancer</a></section>`;
  };
  const minuteur = setInterval(() => {
    const reste = (fin - Date.now()) / 1000;
    chrono.textContent = minuteurTexte(reste);
    if (reste <= 0) terminer('Temps écoulé ⏰');
  }, 500);
  quandQuitter(() => clearInterval(minuteur));
  zone.querySelector('#arreter').onclick = () => terminer('Révision arrêtée');
  const suivant = () => {
    if (!file.length) { terminer('Révision express terminée 🎉'); return; }
    zone.querySelector('#avance').textContent = `${faits} / ${faits + file.length}`;
    afficherElement(zone.querySelector('#elt'), file.shift(), (note) => { faits++; if (note >= 2) justes++; suivant(); });
  };
  suivant();
}
