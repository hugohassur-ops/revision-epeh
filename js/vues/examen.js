// Méthode et examen : examens blancs chronométrés, méthode E4, préparation E5, questions de jury.
import { listeExamens, examen as trouverExamen, methodeExamen } from '../contenu.js';
import { lire, modifier } from '../stockage.js';
import { md, echapper, definirTitre, etapesHtml, tableauHtml, minuteurTexte, quandQuitter, melanger, notifier } from '../commun.js';

export function vueExamens(zone) {
  definirTitre('Méthode et examen');
  const m = methodeExamen();
  const forme = lire().reglages.formeE5;
  zone.innerHTML = `
    <section class="carte"><h2>📝 Épreuve E4 – écrit de 3 h (coef. 5)</h2>
      <p>Étude de cas sur le pilotage (pôle 4). C'est l'épreuve écrite qui porte la plus grande partie de l'EPEH.</p>
      <p><a class="bouton" href="#/methode/e4">Méthode de l'épreuve E4</a></p>
      <h3>Sujets d'entraînement chronométrés</h3>
      <ul class="liste-exos">${listeExamens().map((e) => {
        const s = lire().examens[e.id];
        const etat = s?.termine ? `terminé · ${s.note !== undefined ? `${s.note} / 20` : 'à corriger'}` : s?.debut ? 'en cours' : 'non commencé';
        return `<li><a href="#/examen/${e.id}"><span class="niveau examen">${e.dureeMinutes} min</span><span>${echapper(e.titre)}<small>${echapper(e.type)}</small></span><small>${etat}</small></a></li>`;
      }).join('')}</ul>
      <p class="discret">Conseil : faites d'abord le dossier d'entraînement d'1 h, puis l'examen blanc de 3 h dans les conditions réelles (sans cours, calculatrice autorisée), et corrigez-vous avec le barème.</p>
    </section>
    <section class="carte"><h2>🎤 Épreuve E5 – projet entrepreneurial (coef. 3)</h2>
      <p>Forme retenue dans vos réglages : <strong>${echapper(m.e5.formes[forme].libelle)}</strong> (modifiable dans <a href="#/reglages">Réglages</a>).</p>
      <p><a class="bouton" href="#/methode/e5">Préparer le dossier et la soutenance</a> <a class="bouton" href="#/jury">Entraînement aux questions du jury</a> <a class="bouton" href="#/soutenance">Simulation chronométrée de soutenance</a></p>
    </section>
    <section class="carte"><h2>Épreuve E6 – management (écrit 2 h, coef. 3)</h2><p>Les chapitres 1 à 4 du livre A (droit du travail) y sont évalués. Les entraînements E6 seront ajoutés avec ces chapitres.</p></section>
    <p class="discret">Source des modalités : ${echapper(m.source)}.</p>`;
}

export function vueExamen(zone, [id]) {
  const ex = trouverExamen(id);
  if (!ex) { zone.innerHTML = '<div class="carte">Sujet introuvable.</div>'; return; }
  definirTitre(ex.titre);
  const s = () => lire().examens[id];
  const pointsTotal = ex.dossiers.flatMap((d) => d.questions).reduce((n, q) => n + q.points, 0);

  const sujetHtml = (avecSaisie) => `
    <section class="carte contexte"><h2>${echapper(ex.titre)}</h2>${md(ex.contexte)}</section>
    ${ex.dossiers.map((d) => `<section class="carte"><h3>${echapper(d.titre)}</h3>${d.questions.map((q) => `
      <div class="question-examen"><h4>${q.id}. ${echapper(q.enonce)} <span class="pastille">${String(q.points).replace('.', ',')} point${q.points >= 2 ? 's' : ''}</span></h4>
      ${avecSaisie ? `<textarea rows="6" data-q="${q.id}" aria-label="Réponse à la question ${q.id}" placeholder="Votre réponse (calculs avec formules, puis analyse)…">${echapper(s()?.reponses?.[q.id] || '')}</textarea>` : ''}</div>`).join('')}</section>`).join('')}
    ${ex.annexes.map((a) => `<section class="carte annexe"><h3>${echapper(a.titre)}</h3>${a.tableau ? tableauHtml(a.tableau) : ''}${a.md ? md(a.md) : ''}</section>`).join('')}`;

  const accueil = () => {
    zone.innerHTML = `<section class="carte"><h2>${echapper(ex.titre)}</h2><p><strong>${echapper(ex.type)}</strong></p><p>${echapper(ex.note)}</p>
      <ul><li>Durée : <strong>${ex.dureeMinutes} minutes</strong>, chronomètre affiché en permanence (il continue si vous fermez l'application).</li><li>Barème indicatif sur ${pointsTotal} points.</li><li>Calculatrice autorisée ; pas de cours.</li><li>Vos réponses sont enregistrées automatiquement sur l'appareil.</li></ul>
      <button class="bouton principal grand" data-commencer>Commencer l'épreuve</button> <a class="bouton" href="#/methode/e4">Relire la méthode</a></section>`;
    zone.querySelector('[data-commencer]').onclick = () => {
      modifier((e) => { e.examens[id] = { debut: Date.now(), reponses: {}, termine: false }; });
      enCours();
    };
  };

  const enCours = () => {
    const fin = s().debut + ex.dureeMinutes * 60 * 1000;
    zone.innerHTML = `<div class="chrono-barre collant"><span>⏱ Temps restant : <strong id="chrono"></strong></span><button class="bouton petit principal" id="rendre">Rendre ma copie</button></div>${sujetHtml(true)}`;
    const chrono = zone.querySelector('#chrono');
    const tic = () => {
      const reste = (fin - Date.now()) / 1000;
      chrono.textContent = minuteurTexte(reste);
      chrono.classList.toggle('urgent', reste < 600);
      if (reste <= 0) { clearInterval(minuteur); terminer(true); }
    };
    const minuteur = setInterval(tic, 1000);
    tic();
    quandQuitter(() => clearInterval(minuteur));
    let attente;
    const saisie = (ev) => {
      if (!ev.target.dataset.q) return;
      clearTimeout(attente);
      attente = setTimeout(() => modifier((e) => { if (e.examens[id]) e.examens[id].reponses[ev.target.dataset.q] = ev.target.value; }), 400);
    };
    zone.addEventListener('input', saisie);
    quandQuitter(() => {
      zone.removeEventListener('input', saisie);
      clearTimeout(attente);
      const zones = [...zone.querySelectorAll('textarea[data-q]')];
      if (zones.length) modifier((e) => { if (e.examens[id]) zones.forEach((t) => { e.examens[id].reponses[t.dataset.q] = t.value; }); });
    });
    zone.querySelector('#rendre').onclick = () => { if (confirm('Rendre votre copie et voir le corrigé ?')) { clearInterval(minuteur); terminer(false); } };
  };

  const terminer = (tempsEcoule) => {
    zone.querySelectorAll('textarea[data-q]').forEach((t) => modifier((e) => { e.examens[id].reponses[t.dataset.q] = t.value; }));
    modifier((e) => { e.examens[id].termine = true; e.examens[id].finLe = Date.now(); });
    if (tempsEcoule) notifier('Temps écoulé : copie rendue.');
    correction();
  };

  const correction = () => {
    const etat = s();
    const points = etat.points || {};
    zone.innerHTML = `<section class="carte"><h2>Corrigé et barème indicatif</h2><p>Comparez votre réponse au corrigé et attribuez-vous les points honnêtement (barème indicatif, il ne remplace pas la correction de votre professeur).</p>
      <p class="note-totale">Note : <strong id="total">–</strong> / 20</p></section>
      ${ex.dossiers.map((d) => `<section class="carte"><h3>${echapper(d.titre)}</h3>${d.questions.map((q) => `
        <div class="question-examen"><h4>${q.id}. ${echapper(q.enonce)} <span class="pastille">${String(q.points).replace('.', ',')} point${q.points >= 2 ? 's' : ''}</span></h4>
          <details><summary>Ma réponse</summary><pre class="ma-reponse">${echapper(etat.reponses?.[q.id] || '(vide)')}</pre></details>
          <div class="corrige">${q.calculs ? etapesHtml(q.calculs, ex.variables).html : ''}${md(q.corrige)}</div>
          <label class="auto-note">Mes points : <input type="number" min="0" max="${q.points}" step="0.5" data-pts="${q.id}" value="${points[q.id] ?? ''}"> / ${String(q.points).replace('.', ',')}</label>
        </div>`).join('')}</section>`).join('')}
      <section class="carte"><button class="bouton" data-sujet>Revoir le sujet et les annexes</button> <button class="bouton" data-recommencer>Recommencer (efface mes réponses)</button></section><div id="sujet-revu"></div>`;
    const calculerTotal = () => {
      const saisis = [...zone.querySelectorAll('[data-pts]')];
      const somme = saisis.reduce((n, i) => n + Math.min(Number(i.max), Math.max(0, Number(i.value) || 0)), 0);
      const complet = saisis.every((i) => i.value !== '');
      const note = Math.round(somme / pointsTotal * 20 * 2) / 2;
      zone.querySelector('#total').textContent = complet ? String(note).replace('.', ',') : `${String(note).replace('.', ',')} (provisoire)`;
      modifier((e) => { e.examens[id].points = Object.fromEntries(saisis.map((i) => [i.dataset.pts, i.value === '' ? undefined : Number(i.value)])); if (complet) e.examens[id].note = note; });
    };
    zone.querySelectorAll('[data-pts]').forEach((i) => i.addEventListener('input', calculerTotal));
    calculerTotal();
    zone.querySelector('[data-sujet]').onclick = () => { zone.querySelector('#sujet-revu').innerHTML = sujetHtml(false); };
    zone.querySelector('[data-recommencer]').onclick = () => { if (confirm('Effacer vos réponses et recommencer ?')) { modifier((e) => { delete e.examens[id]; }); accueil(); } };
  };

  if (!s()?.debut) accueil();
  else if (s().termine || Date.now() > s().debut + ex.dureeMinutes * 60000) { if (!s().termine) modifier((e) => { e.examens[id].termine = true; }); correction(); }
  else enCours();
}

export function vueMethode(zone, [quoi]) {
  const m = methodeExamen();
  if (quoi === 'e4') {
    definirTitre('Méthode de l\'épreuve E4');
    zone.innerHTML = `<section class="carte"><h2>${echapper(m.e4.titre)}</h2>${tableauHtml({ lignes: m.e4.fiche })}</section>
      <section class="carte"><h3>Critères d'évaluation (texte officiel)</h3><ul>${m.e4.criteres.map((c) => `<li>${echapper(c)}</li>`).join('')}</ul></section>
      ${m.e4.methode.map((x) => `<section class="carte"><h3>${echapper(x.titre)}</h3>${md(x.md)}</section>`).join('')}
      <p><a class="bouton principal" href="#/examen">S'entraîner sur un sujet</a></p>`;
  } else {
    definirTitre('Préparer l\'épreuve E5');
    const forme = lire().reglages.formeE5;
    const autre = forme === 'ccf' ? 'ponctuel' : 'ccf';
    zone.innerHTML = `<section class="carte"><h2>${echapper(m.e5.titre)}</h2><h3>Objectifs de l'épreuve</h3><ul>${m.e5.objectifs.map((o) => `<li>${echapper(o)}</li>`).join('')}</ul></section>
      <section class="carte"><h3>Votre forme d'épreuve : ${echapper(m.e5.formes[forme].libelle)}</h3>${tableauHtml({ lignes: m.e5.formes[forme].fiche })}
        <details><summary>Voir l'autre forme : ${echapper(m.e5.formes[autre].libelle)}</summary>${tableauHtml({ lignes: m.e5.formes[autre].fiche })}</details></section>
      <section class="carte"><h3>Critères d'évaluation (texte officiel)</h3><ul>${m.e5.criteres.map((c) => `<li>${echapper(c)}</li>`).join('')}</ul></section>
      <section class="carte"><h3>Construire le dossier (20 pages hors annexes)</h3>${m.e5.conseilsDossier.map((c) => `<h4>${echapper(c.titre)}</h4>${md(c.md)}`).join('')}</section>
      <section class="carte"><h3>Réussir la soutenance</h3><ul>${m.e5.conseilsSoutenance.map((c) => `<li>${echapper(c)}</li>`).join('')}</ul>
        <p><a class="bouton principal" href="#/soutenance">Simulation chronométrée</a> <a class="bouton" href="#/jury">Questions du jury</a></p></section>`;
  }
}

// Entraînement aux questions du jury : réponse orale chronométrée, puis pistes.
export function vueJury(zone, [idQuestion]) {
  definirTitre('Questions du jury E5');
  const m = methodeExamen();
  const themes = [...new Set(m.questionsJury.map((q) => q.theme))];
  let filtre = '';
  let file = [];
  const tirer = () => { file = melanger(m.questionsJury.filter((q) => !filtre || q.theme === filtre)); };
  tirer();
  if (idQuestion) { const q = m.questionsJury.find((x) => x.id === idQuestion); if (q) file.unshift(q); }
  let minuteur;
  quandQuitter(() => clearInterval(minuteur));
  const afficher = () => {
    clearInterval(minuteur);
    if (!file.length) tirer();
    const q = file.shift();
    const travail = lire().jury[q.id]?.aRetravailler;
    zone.innerHTML = `<section class="carte"><label>Thème : <select id="theme"><option value="">Tous les thèmes</option>${themes.map((t) => `<option ${t === filtre ? 'selected' : ''}>${echapper(t)}</option>`).join('')}</select></label></section>
      <section class="carte jury"><p class="surtitre">${echapper(q.theme)}${travail ? ' · ⭐ à retravailler' : ''}</p><h2>« ${echapper(q.question)} »</h2>
        <p class="aide">Répondez à voix haute comme devant le jury (1 à 2 minutes), puis comparez avec les pistes.</p>
        <p class="chrono-petit">⏱ <span id="ch">0:00</span></p>
        <div class="actions"><button class="bouton principal" data-pistes>J'ai répondu : voir les pistes</button></div>
        <div class="pistes" hidden>${md(q.pistes)}<p class="discret">Pistes indicatives : les détails techniques sont vérifiés dans les chapitres concernés.</p>
          <div class="actions"><button class="bouton" data-travail>${travail ? 'Retirer de « à retravailler »' : '⭐ À retravailler'}</button> <button class="bouton principal" data-suivante>Question suivante →</button></div></div></section>`;
    const debut = Date.now();
    minuteur = setInterval(() => { zone.querySelector('#ch').textContent = minuteurTexte((Date.now() - debut) / 1000); }, 1000);
    zone.querySelector('#theme').onchange = (e) => { filtre = e.target.value; tirer(); afficher(); };
    zone.querySelector('[data-pistes]').onclick = (e) => { clearInterval(minuteur); zone.querySelector('.pistes').hidden = false; e.target.hidden = true; };
    zone.querySelector('[data-travail]').onclick = () => { modifier((et) => { et.jury[q.id] = { aRetravailler: !travail }; }); notifier(travail ? 'Retirée.' : 'Ajoutée aux questions à retravailler.'); };
    zone.querySelector('[data-suivante]').onclick = afficher;
  };
  afficher();
}

// Simulation de soutenance : présentation chronométrée puis entretien avec questions tirées au sort.
export function vueSoutenance(zone) {
  definirTitre('Simulation de soutenance E5');
  const m = methodeExamen();
  const forme = m.e5.formes[lire().reglages.formeE5];
  let minuteur;
  quandQuitter(() => clearInterval(minuteur));
  const phase = (titre, minutes, contenu, suite) => {
    clearInterval(minuteur);
    const fin = Date.now() + minutes * 60000;
    zone.innerHTML = `<div class="chrono-barre collant"><span>${titre} · ⏱ <strong id="ch"></strong></span><button class="bouton petit" id="passer">Passer à la suite</button></div><div id="phase">${contenu}</div>`;
    const tic = () => { const r = (fin - Date.now()) / 1000; const ch = zone.querySelector('#ch'); if (!ch) return; ch.textContent = minuteurTexte(r); ch.classList.toggle('urgent', r < 60); if (r <= 0) { clearInterval(minuteur); notifier('Temps écoulé'); suite(); } };
    minuteur = setInterval(tic, 1000);
    tic();
    zone.querySelector('#passer').onclick = () => { clearInterval(minuteur); suite(); };
  };
  const entretien = () => {
    const questions = melanger(m.questionsJury);
    let i = 0;
    phase('Entretien', forme.entretienMinutes, '<section class="carte jury"><p class="aide">Le jury vous interroge. Répondez à voix haute, puis passez à la question suivante.</p><h2 id="q"></h2><details><summary>Pistes</summary><div id="p"></div></details><button class="bouton principal" id="suiv">Question suivante →</button></section>', bilan);
    const montrer = () => { const q = questions[i % questions.length]; zone.querySelector('#q').textContent = `« ${q.question} »`; zone.querySelector('#p').innerHTML = md(q.pistes); };
    zone.querySelector('#suiv').onclick = () => { i++; montrer(); zone.querySelector('details').open = false; };
    montrer();
  };
  const bilan = () => {
    clearInterval(minuteur);
    zone.innerHTML = `<section class="carte"><h2>Bilan de la simulation</h2><p>Auto-évaluez-vous sur les critères officiels :</p><ul>${m.e5.criteres.slice(3).map((c) => `<li>${echapper(c)}</li>`).join('')}</ul><a class="bouton principal" href="#/soutenance">Recommencer</a> <a class="bouton" href="#/jury">Travailler les questions une par une</a></section>`;
  };
  zone.innerHTML = `<section class="carte"><h2>Simulation : ${echapper(forme.libelle)}</h2>
    <ol><li><strong>Présentation</strong> : ${forme.presentationMinutes} minutes au maximum. Présentez votre projet à voix haute (debout si possible).</li><li><strong>Entretien</strong> : ${forme.entretienMinutes} minutes au maximum, questions tirées au sort.</li></ol>
    <p class="discret">Pour changer de forme (CCF ou ponctuel), allez dans Réglages.</p>
    <button class="bouton principal grand" id="go">Commencer la présentation</button></section>`;
  zone.querySelector('#go').onclick = () => phase('Présentation', forme.presentationMinutes, '<section class="carte centre"><h2>À vous !</h2><p>Présentez : problématique, concept, marché, choix juridiques, montage financier, rentabilité, conclusion.</p></section>', entretien);
}
