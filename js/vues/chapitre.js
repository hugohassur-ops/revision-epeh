// Vues : liste des chapitres, chapitre (onglets), exercice.
import { listeChapitres, chapitre as contenuChapitre, formule as trouverFormule } from '../contenu.js';
import { lire, modifier, chapitre as etatChapitre } from '../stockage.js';
import { noter, ajouterErreurQuiz, NOTES, element } from '../srs.js';
import { progressionChapitre } from '../progression.js';
import { md, echapper, formater, definirTitre, barre, avertissementVerif, etapesHtml, conclusionsHtml, tableauHtml, notifier } from '../commun.js';
import { evaluer } from '../expr.js';
import { reponseJuste, lireNombre } from '../format.js';

const ONGLETS = [
  ['objectifs', 'Objectifs'],
  ['cours', 'Cours'],
  ['essentiel', "L'essentiel"],
  ['pieges', 'Pièges'],
  ['flashcards', 'Flashcards'],
  ['quiz', 'Quiz'],
  ['exercices', 'Exercices'],
  ['formules', 'Formules'],
  ['sources', 'Sources'],
];

const sansP = (html) => html.replace(/^<p>|<\/p>$/g, '');

// ——— Liste des chapitres ———
export function vueChapitres(zone) {
  definirTitre('Chapitres');
  const chapitres = listeChapitres();
  const groupes = new Map();
  for (const c of chapitres) {
    const cle = `${c.livreTitre}|||${c.theme}`;
    if (!groupes.has(cle)) groupes.set(cle, { livre: c.livreTitre, theme: c.theme, annee: c.annee, epreuve: c.epreuve, liste: [] });
    groupes.get(cle).liste.push(c);
  }
  let html = '<p class="intro">Le sommaire suit vos manuels (même numérotation). Chaque chapitre a été vérifié (sources et recalculs, voir l\'onglet Sources et le fichier VERIFICATION.md).</p>';
  let livreCourant = '';
  for (const g of groupes.values()) {
    if (g.livre !== livreCourant) { html += `<h2 class="titre-livre">${echapper(g.livre)}</h2>`; livreCourant = g.livre; }
    html += `<section class="carte"><h3>${echapper(g.theme)} <span class="pastille">${g.annee}</span> <span class="pastille epreuve">${g.epreuve}</span></h3><ul class="liste-chapitres">`;
    for (const c of g.liste) {
      const p = c.disponible ? progressionChapitre(c.id) : null;
      html += c.disponible
        ? `<li><a class="ligne-chapitre" href="#/chapitre/${c.id}"><span class="num-chap">${c.numero}</span><span class="titre-chap">${echapper(c.titre)}<small>${c.referentiel}</small></span><span class="prog">${barre(p.global * 100, 'Progression')}<small>${Math.round(p.global * 100)} %</small></span></a></li>`
        : `<li><div class="ligne-chapitre indisponible"><span class="num-chap">${c.numero}</span><span class="titre-chap">${echapper(c.titre)}<small>${c.referentiel}${c.complement ? ' · fiche complémentaire' : ''}</small></span><span class="pastille">à venir</span></div></li>`;
    }
    html += '</ul></section>';
  }
  zone.innerHTML = html;
}

// ——— Chapitre ———
export function vueChapitre(zone, [id, onglet = 'objectifs', section]) {
  const c = contenuChapitre(id);
  if (!c) {
    const meta = listeChapitres().find((x) => x.id === id);
    definirTitre(meta ? `Chapitre ${meta.numero}` : 'Chapitre');
    zone.innerHTML = `<div class="carte"><h2>${echapper(meta?.titre || id)}</h2><p>Ce chapitre n'est pas encore rédigé. Il sera ajouté après validation du chapitre modèle, avec la même structure et les mêmes vérifications.</p><p><a href="#/chapitres">← Tous les chapitres</a></p></div>`;
    return;
  }
  definirTitre(`${c.livre}${c.numero} – ${c.titre}`);
  const p = progressionChapitre(id);
  const entete = `<div class="entete-chapitre carte">
      <p class="surtitre">Livre ${c.livre} · ${echapper(c.theme)}</p>
      <h2>${/^Fiche/.test(c.titre) ? '' : `Chapitre ${c.numero} – `}${echapper(c.titre)}</h2>
      <p><span class="pastille">${c.annee}</span> <span class="pastille epreuve">${echapper(c.epreuve)}</span> <span class="pastille">${c.referentiel.map((r) => r.code).join(', ')}</span></p>
      <div class="prog-detail">${barre(p.global * 100, 'Progression du chapitre')}<small>${Math.round(p.global * 100)} % · cours ${Math.round(p.cours * 100)} % · quiz ${Math.round(p.quiz * 100)} % · exercices ${Math.round(p.exercices * 100)} % · flashcards maîtrisées ${Math.round(p.flashcards * 100)} %</small></div>
    </div>`;
  const nav = `<nav class="onglets" aria-label="Parties du chapitre">${ONGLETS.map(([k, l]) => `<a href="#/chapitre/${id}/${k}" class="${k === onglet ? 'actif' : ''}" ${k === onglet ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
  zone.innerHTML = `${entete}${nav}<div id="onglet"></div>`;
  const cible = zone.querySelector('#onglet');
  const rendus = { objectifs, cours, essentiel, pieges, flashcards, quiz, exercices, formules, sources };
  (rendus[onglet] || objectifs)(cible, c, section);
  zone.querySelector('.onglets .actif')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function objectifs(el, c) {
  el.innerHTML = `<section class="carte"><h3>À la fin de ce chapitre, je sais…</h3><ul class="objectifs">${c.objectifs.map((o) => `<li>${sansP(md(o))}</li>`).join('')}</ul>
    <h3>Ce que dit le référentiel</h3>${c.referentiel.map((r) => `<p><strong>${r.code} – ${echapper(r.libelle)}</strong><br>${echapper(r.notions)}</p>`).join('')}
    <p class="discret">Durée de travail estimée : ${echapper(c.dureeEstimee)}.</p>
    <a class="bouton principal" href="#/chapitre/${c.id}/cours">Commencer le cours →</a></section>`;
}

function blocHtml(b, chapId) {
  switch (b.type) {
    case 'texte': return `<div class="bloc">${md(b.md)}</div>`;
    case 'definition': return `<div class="bloc definition"><h4>📌 ${echapper(b.terme)}</h4>${md(b.md)}</div>`;
    case 'attention': return `<aside class="bloc attention"><strong>Attention</strong>${md(b.md)}</aside>`;
    case 'averifier': return avertissementVerif(b.md);
    case 'tableau': return `<div class="bloc"><h4>${echapper(b.titre || '')}</h4>${tableauHtml(b)}${b.note ? `<p class="note">${echapper(b.note)}</p>` : ''}</div>`;
    case 'exemple': {
      const { html } = etapesHtml(b.etapes || [], b.variables || {});
      return `<div class="bloc exemple"><h4>🏨 ${echapper(b.titre)}</h4>${md(b.md)}${b.etapes ? html : ''}</div>`;
    }
    case 'question': return `<div class="bloc question" data-rappel><h4>🧠 À vous : répondez avant de regarder</h4><p>${echapper(b.question)}</p>
        <textarea rows="2" placeholder="Votre réponse (même brève)…" aria-label="Votre réponse"></textarea>
        <button class="bouton" data-voir>Voir la réponse</button><div class="reponse" hidden>${md(b.reponse)}</div></div>`;
    case 'cascade': return `<div class="bloc cascade"><h4>${echapper(b.titre)}</h4><ol class="cascade-liste">${b.niveaux.map((n, i) => `
        <li class="${n.total ? 'total' : ''}"><button class="cascade-ligne" aria-expanded="false" aria-controls="cas-${chapId}-${i}">
          <span class="signe">${n.signe || ''}</span><span class="lib">${echapper(n.libelle)}</span>${n.valeur !== undefined ? `<span class="val">${formater(n.valeur, '€', 0)}</span>` : ''}</button>
          <div class="cascade-expl" id="cas-${chapId}-${i}" hidden>${md(n.explication)}</div></li>`).join('')}</ol></div>`;
    case 'classement': { const nom = `cl-${Math.random().toString(36).slice(2, 9)}`; return `<div class="bloc classement" data-classement><h4>🗂 ${echapper(b.titre)}</h4><p class="discret">Choisissez une catégorie pour chaque élément, puis vérifiez.</p>
        <ol class="liste-classement">${b.elements.map((e, i) => `<li data-bonne="${e.bonne}" data-expl="${echapper(e.explication || '')}"><p>${echapper(e.texte)}</p>
          <div class="choix-classement" role="radiogroup">${b.categories.map((cat, k) => `<label><input type="radio" name="${nom}-${i}" value="${k}"> ${echapper(cat)}</label>`).join('')}</div>
          <p class="retour-classement" hidden></p></li>`).join('')}</ol>
        <button class="bouton principal" data-verifier-classement>Vérifier mon classement</button><p class="score-classement"></p></div>`; }
    case 'calculateur': return `<div class="bloc calculateur" data-calculateur="${echapper(b.formule)}" data-valeurs='${echapper(JSON.stringify(b.valeurs || {}))}'><h4>🧮 ${echapper(b.titre || 'Calculateur')}</h4><div class="zone-calc"></div></div>`;
    default: return '';
  }
}

export function monterCalculateurs(racine) {
  racine.querySelectorAll('[data-calculateur]').forEach((bloc) => {
    const f = trouverFormule(bloc.dataset.calculateur);
    if (!f) return;
    const valeurs = JSON.parse(bloc.dataset.valeurs || '{}');
    monterCalculateur(bloc.querySelector('.zone-calc'), f, valeurs);
  });
}

// Calculateur interactif : les variables non cachées de l'entraînement deviennent des champs.
export function monterCalculateur(el, f, valeurs = {}) {
  const defs = Object.entries(f.entrainement.variables).filter(([, d]) => !d.cache);
  const defaut = (nom, d) => valeurs[nom] ?? f.exemple?.variables?.[nom] ?? (d.min !== undefined ? (d.min + d.max) / 2 : 0);
  el.innerHTML = `<div class="champs">${defs.map(([nom, d]) => `<label>${echapper(d.libelle || nom)} ${d.unite ? `<small>(${d.unite})</small>` : ''}<input type="number" inputmode="decimal" step="any" data-var="${nom}" value="${defaut(nom, d)}"></label>`).join('')}</div><div class="sortie"></div>`;
  const calculer = () => {
    const vars = {};
    el.querySelectorAll('[data-var]').forEach((i) => { vars[i.dataset.var] = Number(i.value); });
    try {
      const { html, env } = etapesHtml(f.entrainement.etapes, vars);
      el.querySelector('.sortie').innerHTML = html + conclusionsHtml(f.entrainement.conclusions, env);
    } catch (e) { el.querySelector('.sortie').textContent = e.message; }
  };
  el.addEventListener('input', calculer);
  calculer();
}

function brancherBlocs(racine) {
  racine.querySelectorAll('[data-rappel] [data-voir]').forEach((b) => b.addEventListener('click', () => {
    const bloc = b.closest('[data-rappel]');
    if (!bloc.querySelector('textarea').value.trim() && !b.dataset.insiste) {
      b.dataset.insiste = '1';
      b.textContent = 'Voir quand même';
      notifier("Essayez d'écrire une réponse d'abord : c'est ce qui fait retenir.");
      return;
    }
    bloc.querySelector('.reponse').hidden = false;
    b.hidden = true;
  }));
  racine.querySelectorAll('.cascade-ligne').forEach((b) => b.addEventListener('click', () => {
    const expl = document.getElementById(b.getAttribute('aria-controls'));
    expl.hidden = !expl.hidden;
    b.setAttribute('aria-expanded', String(!expl.hidden));
    b.parentElement.classList.toggle('ouvert', !expl.hidden);
  }));
  racine.querySelectorAll('[data-classement]').forEach((bloc) => {
    bloc.querySelector('[data-verifier-classement]').addEventListener('click', () => {
      const items = [...bloc.querySelectorAll('li[data-bonne]')];
      if (items.some((li) => !li.querySelector('input:checked'))) { notifier('Classez tous les éléments avant de vérifier.'); return; }
      let justes = 0;
      items.forEach((li) => {
        const choix = Number(li.querySelector('input:checked').value);
        const ok = choix === Number(li.dataset.bonne);
        if (ok) justes++;
        li.classList.toggle('juste', ok);
        li.classList.toggle('faux', !ok);
        const retour = li.querySelector('.retour-classement');
        retour.hidden = false;
        const bonne = li.querySelectorAll('.choix-classement label')[Number(li.dataset.bonne)].textContent.trim();
        retour.textContent = `${ok ? '✓' : `✗ Réponse : ${bonne}.`} ${li.dataset.expl}`;
      });
      bloc.querySelector('.score-classement').innerHTML = `<strong>${justes} / ${items.length}</strong> bien classé(s).`;
    });
  });
  monterCalculateurs(racine);
}

function cours(el, c, sectionOuverte) {
  const lues = new Set(etatChapitre(c.id).sectionsLues);
  el.innerHTML = c.cours.map((s) => `
    <details class="carte section-cours" id="s-${s.id}" ${s.id === sectionOuverte || (!sectionOuverte && !lues.has(s.id) && s === c.cours.find((x) => !lues.has(x.id))) ? 'open' : ''}>
      <summary><span>${echapper(s.titre)}</span>${lues.has(s.id) ? '<span class="pastille ok">✓ lu</span>' : ''}</summary>
      ${s.blocs.map((b) => blocHtml(b, c.id)).join('')}
      <button class="bouton ${lues.has(s.id) ? '' : 'principal'}" data-lu="${s.id}">${lues.has(s.id) ? '✓ Partie lue' : "J'ai compris cette partie"}</button>
    </details>`).join('') + `<p class="suite"><a class="bouton" href="#/chapitre/${c.id}/essentiel">Fiche « l'essentiel » →</a></p>`;
  brancherBlocs(el);
  el.querySelectorAll('[data-lu]').forEach((b) => b.addEventListener('click', () => {
    modifier(() => { const e = etatChapitre(c.id); if (!e.sectionsLues.includes(b.dataset.lu)) e.sectionsLues.push(b.dataset.lu); });
    b.textContent = '✓ Partie lue';
    b.classList.remove('principal');
    const details = b.closest('details');
    details.open = false;
    const suivante = details.nextElementSibling;
    if (suivante?.tagName === 'DETAILS') { suivante.open = true; suivante.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }));
  if (sectionOuverte) document.getElementById(`s-${sectionOuverte}`)?.scrollIntoView({ block: 'start' });
}

function essentiel(el, c) {
  el.innerHTML = `<section class="carte fiche-synthese"><h3>L'essentiel à retenir</h3><ul>${c.essentiel.map((e) => `<li>${sansP(md(e))}</li>`).join('')}</ul>
    <button class="bouton" onclick="window.print()">🖨 Imprimer la fiche</button></section>`;
}

function pieges(el, c) {
  el.innerHTML = `<section class="carte"><h3>Erreurs fréquentes et pièges d'examen</h3><ul class="pieges">${c.pieges.map((p) => `<li><p class="piege">✗ ${echapper(p.piege)}</p><p class="correction">✓ ${sansP(md(p.correction))}</p></li>`).join('')}</ul></section>`;
}

// Flashcards du chapitre : toutes les cartes, notées pour la répétition espacée.
function flashcards(el, c) {
  let ordre = [...c.flashcards];
  let i = 0;
  const afficher = () => {
    if (i >= ordre.length) {
      el.innerHTML = `<section class="carte centre"><h3>Paquet terminé 🎉</h3><p>Les cartes notées reviendront dans « Réviser » au bon moment.</p><button class="bouton principal" data-recommencer>Recommencer</button> <a class="bouton" href="#/reviser">Aller aux révisions</a></section>`;
      el.querySelector('[data-recommencer]').onclick = () => { i = 0; ordre = [...c.flashcards].sort(() => Math.random() - 0.5); afficher(); };
      return;
    }
    const f = ordre[i];
    const e = element('flash', c.id, f.id);
    el.innerHTML = `<div class="compteur">Carte ${i + 1} / ${ordre.length}${e ? ` · prochaine échéance : ${e.echeance}` : ' · nouvelle'}</div>
      <div class="flashcard carte" tabindex="0"><div class="recto">${sansP(md(f.recto))}</div><div class="verso" hidden>${md(f.verso)}</div></div>
      <p class="aide">Formulez la réponse dans votre tête (ou à voix haute), puis retournez la carte.</p>
      <div class="actions"><button class="bouton principal" data-retourner>Retourner la carte</button></div>`;
    const retourner = () => {
      el.querySelector('.verso').hidden = false;
      el.querySelector('.aide').textContent = 'Comment était-ce ?';
      el.querySelector('.actions').innerHTML = NOTES.map((n) => `<button class="bouton note n${n.valeur}" data-note="${n.valeur}" title="${n.aide}">${n.libelle}</button>`).join('');
      el.querySelectorAll('[data-note]').forEach((b) => b.onclick = () => { noter('flash', c.id, f.id, Number(b.dataset.note)); i++; afficher(); });
    };
    el.querySelector('[data-retourner]').onclick = retourner;
    el.querySelector('.flashcard').onclick = retourner;
  };
  afficher();
}

// Quiz corrigé : une question à la fois, explication après chaque réponse.
function quiz(el, c) {
  const ordre = [...c.quiz];
  let i = 0;
  let score = 0;
  const afficher = () => {
    if (i >= ordre.length) {
      el.innerHTML = `<section class="carte centre"><h3>Score : ${score} / ${ordre.length}</h3>${barre(score / ordre.length * 100, 'Score')}<p>${score === ordre.length ? 'Parfait !' : 'Les questions ratées sont ajoutées à vos révisions du jour.'}</p><button class="bouton principal" data-refaire>Refaire le quiz</button> <a class="bouton" href="#/chapitre/${c.id}/exercices">Passer aux exercices →</a></section>`;
      el.querySelector('[data-refaire]').onclick = () => { i = 0; score = 0; afficher(); };
      return;
    }
    const q = ordre[i];
    el.innerHTML = `<section class="carte quiz"><div class="compteur">Question ${i + 1} / ${ordre.length}</div><h3>${echapper(q.question)}</h3>
      <div class="choix">${q.choix.map((ch, k) => `<button class="choix-btn" data-k="${k}">${echapper(ch)}</button>`).join('')}</div>
      <div class="explication" hidden></div><div class="actions"></div></section>`;
    el.querySelectorAll('.choix-btn').forEach((b) => b.onclick = () => {
      const k = Number(b.dataset.k);
      const juste = k === q.bonne;
      if (juste) score++;
      el.querySelectorAll('.choix-btn').forEach((x) => { x.disabled = true; if (Number(x.dataset.k) === q.bonne) x.classList.add('juste'); });
      if (!juste) b.classList.add('faux');
      const ex = el.querySelector('.explication');
      ex.hidden = false;
      ex.innerHTML = `<p class="${juste ? 'ok' : 'ko'}">${juste ? '✓ Bonne réponse' : '✗ Ce n\'est pas ça'}</p>${md(q.explication)}`;
      modifier(() => {
        const s = etatChapitre(c.id).quiz[q.id] || { ok: 0, ko: 0 };
        if (juste) s.ok++; else s.ko++;
        s.dernier = juste;
        etatChapitre(c.id).quiz[q.id] = s;
      });
      if (!juste) ajouterErreurQuiz(c.id, q.id);
      else if (lire().srs[`quiz:${c.id}:${q.id}`]) noter('quiz', c.id, q.id, 2);
      el.querySelector('.actions').innerHTML = `<button class="bouton principal" data-suivant>${i + 1 < ordre.length ? 'Question suivante →' : 'Voir mon score'}</button>`;
      el.querySelector('[data-suivant]').onclick = () => { i++; afficher(); };
      el.querySelector('[data-suivant]').focus();
    });
  };
  afficher();
}

function exercices(el, c) {
  const etat = etatChapitre(c.id);
  const niveaux = { facile: '🟢 Facile', moyen: '🟠 Moyen', examen: '🔴 Type examen' };
  el.innerHTML = `<section class="carte"><h3>Exercices progressifs</h3><p class="discret">Répondez avant de voir la correction : la correction détaillée s'affiche après votre essai.</p><ul class="liste-exos">${c.exercices.map((e) => {
    const faites = e.questions.filter((q) => etat.exercices[`${e.id}.${q.id}`]?.reussi).length;
    return `<li><a href="#/exercice/${c.id}/${e.id}"><span class="niveau ${e.niveau}">${niveaux[e.niveau]}</span><span>${echapper(e.titre)}</span><small>${faites} / ${e.questions.length} réussies</small></a></li>`;
  }).join('')}</ul></section>`;
}

function formules(el, c) {
  el.innerHTML = `<section class="carte"><h3>Formules du chapitre</h3><ul class="liste-formules">${c.formules.map((f) => `<li><a href="#/formule/${f.id}"><strong>${echapper(f.nom)}</strong><code>${echapper(f.expression)}</code></a></li>`).join('')}</ul></section>`;
}

function sources(el, c) {
  el.innerHTML = `<section class="carte"><h3>Sources et vérification</h3><p>Chaque notion a été recherchée dans une source de référence, recoupée avec une seconde source indépendante, puis chaque calcul a été refait par un test automatique. Le détail est dans le fichier VERIFICATION.md. Les points incertains sont signalés dans le cours par « À vérifier avec le professeur ».</p>
    <ul class="sources">${c.sources.map((s) => `<li><a href="${echapper(s.url)}" target="_blank" rel="noopener">${echapper(s.titre)}</a></li>`).join('')}</ul></section>`;
}

// ——— Exercice ———
export function vueExercice(zone, [chapId, exId]) {
  const c = contenuChapitre(chapId);
  const ex = c?.exercices.find((e) => e.id === exId);
  if (!ex) { zone.innerHTML = '<div class="carte">Exercice introuvable.</div>'; return; }
  definirTitre(ex.titre);
  const etat = etatChapitre(chapId);
  const env = { ...ex.variables };
  const blocs = ex.questions.map((q, k) => {
    const cle = `${ex.id}.${q.id}`;
    const deja = etat.exercices[cle];
    let corps;
    if (q.type === 'nombre') {
      const { html, env: e2 } = etapesHtml(q.etapes, env);
      Object.assign(env, e2);
      corps = `<div class="saisie"><input type="text" inputmode="decimal" placeholder="Votre résultat" aria-label="Votre résultat" data-reponse="${k}"> <span class="unite">${q.unite === 'coef' ? '' : echapper(q.unite || '')}</span> <button class="bouton principal" data-verifier="${k}">Vérifier</button></div>
        <div class="retour" data-retour="${k}"></div>
        <details class="correction" ${deja ? '' : 'hidden'}><summary>Correction pas à pas</summary>${html}</details>`;
    } else {
      corps = `<textarea rows="5" placeholder="Rédigez votre réponse…" aria-label="Votre réponse rédigée" data-redaction="${k}"></textarea>
        <button class="bouton" data-attendus="${k}">Comparer avec les éléments attendus</button>
        <div class="attendus" data-liste="${k}" hidden><p>Cochez les éléments présents dans votre réponse :</p>${q.attendus.map((a, j) => `<label class="case"><input type="checkbox" data-att="${k}.${j}"> ${echapper(a)}</label>`).join('')}<button class="bouton principal" data-valider-redac="${k}">Valider mon auto-correction</button></div>`;
    }
    return `<section class="carte question-exo" data-q="${k}"><h4>${q.id}. ${echapper(q.enonce)} ${deja?.reussi ? '<span class="pastille ok">✓ réussie</span>' : ''}</h4>${corps}</section>`;
  });
  zone.innerHTML = `<p><a href="#/chapitre/${chapId}/exercices">← Exercices du chapitre</a></p>
    <section class="carte contexte"><span class="niveau ${ex.niveau}">${{ facile: 'Facile', moyen: 'Moyen', examen: 'Type examen' }[ex.niveau]}</span><h2>${echapper(ex.titre)}</h2>${md(ex.contexte)}</section>${blocs.join('')}`;

  const enregistrer = (q, reussi) => modifier(() => {
    const cle = `${ex.id}.${q.id}`;
    const s = etatChapitre(chapId).exercices[cle] || { essais: 0, reussi: false };
    s.essais++;
    s.reussi = s.reussi || reussi;
    etatChapitre(chapId).exercices[cle] = s;
  });

  zone.querySelectorAll('[data-verifier]').forEach((b) => b.onclick = () => {
    const k = Number(b.dataset.verifier);
    const q = ex.questions[k];
    const saisie = zone.querySelector(`[data-reponse="${k}"]`).value;
    const retour = zone.querySelector(`[data-retour="${k}"]`);
    if (Number.isNaN(lireNombre(saisie))) { retour.innerHTML = '<p class="ko">Saisissez un nombre (ex. : 450000 ou 16,67).</p>'; return; }
    const attendu = evaluer(q.reponse, ex.variables);
    const juste = reponseJuste(saisie, attendu, q.unite);
    enregistrer(q, juste);
    retour.innerHTML = juste
      ? `<p class="ok">✓ Exact : ${formater(attendu, q.unite)}</p>`
      : `<p class="ko">✗ Pas tout à fait. Réessayez ou ouvrez la correction pas à pas.</p>`;
    const correction = zone.querySelector(`[data-q="${k}"] details.correction`);
    correction.hidden = false;
    if (!juste) correction.classList.add('a-voir');
  });
  zone.querySelectorAll('[data-attendus]').forEach((b) => b.onclick = () => {
    const k = Number(b.dataset.attendus);
    const texte = zone.querySelector(`[data-redaction="${k}"]`).value.trim();
    if (!texte && !b.dataset.insiste) { b.dataset.insiste = '1'; b.textContent = 'Voir quand même'; notifier('Rédigez au moins quelques lignes avant de comparer.'); return; }
    zone.querySelector(`[data-liste="${k}"]`).hidden = false;
    b.hidden = true;
  });
  zone.querySelectorAll('[data-valider-redac]').forEach((b) => b.onclick = () => {
    const k = Number(b.dataset.validerRedac);
    const cases = [...zone.querySelectorAll(`[data-att^="${k}."]`)];
    const coche = cases.filter((x) => x.checked).length;
    const reussi = coche >= Math.ceil(cases.length * 0.75);
    enregistrer(ex.questions[k], reussi);
    notifier(reussi ? 'Bien ! Réponse validée.' : `${coche} élément(s) sur ${cases.length} : relisez les éléments manquants.`);
  });
}
