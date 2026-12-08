// Tableau de bord, lexique, recherche globale, réglages (thème, export, import), menu « Plus ».
import { listeChapitres, chapitresDisponibles, lexique as lireLexique, rechercher, infos, listeExamens } from '../contenu.js';
import { lire, modifier, serie, exporter, importer, reinitialiser } from '../stockage.js';
import { aReviser, nouvelles } from '../srs.js';
import { progressionChapitre, pointsFaibles } from '../progression.js';
import { chapitre as contenuChapitre } from '../contenu.js';
import { md, echapper, definirTitre, barre, notifier, appliquerTheme } from '../commun.js';

export function vueTableau(zone) {
  definirTitre('Tableau de bord');
  const etat = lire();
  const dues = aReviser().length;
  const neuves = chapitresDisponibles().reduce((n, c) => n + nouvelles(contenuChapitre(c.id).flashcards, c.id, 10).length, 0);
  const tous = listeChapitres().filter((c) => !c.complement);
  const dispo = chapitresDisponibles();
  const progs = dispo.map((c) => ({ c, p: progressionChapitre(c.id) }));
  const dispoManuels = dispo.filter((c) => !c.complement);
  const nbFiches = dispo.length - dispoManuels.length;
  const global = progs.filter((x) => !x.c.complement).reduce((n, x) => n + x.p.global, 0) / tous.length;
  const faibles = pointsFaibles(5);
  const s = serie();
  const examens = listeExamens().map((e) => ({ e, s: etat.examens[e.id] }));
  zone.innerHTML = `
    <section class="carte bienvenue">
      <h2>Bonjour 👋</h2>
      <p>${s ? `🔥 ${s} jour${s > 1 ? 's' : ''} de révision d'affilée.` : 'Commencez votre série de révisions aujourd\'hui.'}</p>
      <div class="prog-globale">${barre(global * 100, 'Progression globale')}<small>Programme EPEH : ${Math.round(global * 100)} % (${dispoManuels.length} chapitre${dispoManuels.length > 1 ? 's' : ''} rédigé${dispoManuels.length > 1 ? 's' : ''} sur ${tous.length}${nbFiches ? ` + ${nbFiches} fiche${nbFiches > 1 ? 's' : ''} complémentaire${nbFiches > 1 ? 's' : ''}` : ''})</small></div>
    </section>
    <div class="grille-cartes">
      <section class="carte accent">
        <h3>📅 À réviser aujourd'hui</h3>
        <p class="gros">${dues + Math.min(neuves, 10)}</p><p>${dues} à revoir · ${Math.min(neuves, 10)} nouvelle(s)</p>
        <a class="bouton principal" href="#/${dues + neuves ? 'session' : 'reviser'}">${dues + neuves ? 'Réviser maintenant' : 'Voir les révisions'}</a>
      </section>
      <section class="carte">
        <h3>⚡ Révision express</h3><p>10 minutes chrono sur vos points faibles.</p>
        <a class="bouton" href="#/express">Lancer</a>
      </section>
      <section class="carte">
        <h3>📝 Examen</h3>
        ${examens.map(({ e, s: x }) => `<p><a href="#/examen/${e.id}">${echapper(e.titre)}</a><br><small>${x?.termine ? `fait · ${x.note !== undefined ? `${x.note}/20` : 'à corriger'}` : x?.debut ? 'en cours' : 'pas encore fait'}</small></p>`).join('')}
        <a class="bouton" href="#/examen">Méthode et examen</a>
      </section>
    </div>
    <section class="carte">
      <h3>🎯 Points faibles</h3>
      ${faibles.length ? `<ul class="faibles">${faibles.map((f) => `<li><a href="${f.lien}"><span class="pastille">${f.type}</span> ${echapper(f.titre)} <small>(${f.chap})</small></a></li>`).join('')}</ul>` : '<p class="discret">Aucun point faible repéré pour l\'instant : faites des quiz, exercices et entraînements de formules.</p>'}
    </section>
    <section class="carte">
      <h3>📈 Progression par chapitre</h3>
      <ul class="liste-prog">${progs.map(({ c, p }) => `<li><a href="#/chapitre/${c.id}"><span>${c.id} – ${echapper(c.titre)}</span>${barre(p.global * 100, c.titre)}<small>Cours ${Math.round(p.cours * 100)} % · Quiz ${Math.round(p.quiz * 100)} % · Exercices ${Math.round(p.exercices * 100)} % · Cartes ${Math.round(p.flashcards * 100)} %</small></a></li>`).join('')}</ul>
      <p class="discret">${tous.length - dispo.length} chapitres à venir. <a href="#/chapitres">Voir le sommaire complet</a></p>
    </section>
    <section class="carte discret-carte"><p>${echapper(infos().diplome)}. Épreuves : ${infos().epreuves.map((e) => `${e.code} (coef. ${e.coefficient})`).join(', ')}.</p></section>`;
}

export function vueLexique(zone, [terme]) {
  definirTitre('Lexique');
  const liste = lireLexique();
  zone.innerHTML = `<div class="carte"><label class="recherche-locale">🔍 <input type="search" id="filtre-lex" placeholder="Filtrer le lexique…" aria-label="Filtrer le lexique" value="${echapper(terme || '')}"></label></div><div id="lex"></div>`;
  const afficher = () => {
    const q = zone.querySelector('#filtre-lex').value.trim().toLowerCase();
    const f = liste.filter((l) => !q || `${l.terme} ${l.definition}`.toLowerCase().includes(q));
    let lettre = '';
    zone.querySelector('#lex').innerHTML = `<section class="carte"><dl class="lexique">${f.map((l) => {
      const L = l.terme[0].toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const titre = L !== lettre ? `<h3 class="lettre">${(lettre = L)}</h3>` : '';
      return `${titre}<dt>${echapper(l.terme)} <a class="pastille" href="#/chapitre/${l.chap}/cours">${l.chap}</a></dt><dd>${md(l.definition).replace(/^<p>|<\/p>$/g, '')}</dd>`;
    }).join('')}</dl>${f.length ? '' : '<p>Aucun terme.</p>'}</section>`;
  };
  zone.querySelector('#filtre-lex').addEventListener('input', afficher);
  afficher();
}

export function vueRecherche(zone, _, params) {
  definirTitre('Recherche');
  zone.innerHTML = `<div class="carte"><label class="recherche-locale">🔍 <input type="search" id="q" placeholder="Rechercher dans tout le contenu…" aria-label="Rechercher" value="${echapper(params.get('q') || '')}"></label></div><div id="res"></div>`;
  const champ = zone.querySelector('#q');
  const afficher = () => {
    const q = champ.value.trim();
    const r = q.length > 1 ? rechercher(q) : [];
    zone.querySelector('#res').innerHTML = q.length < 2 ? '<p class="discret carte">Tapez au moins 2 lettres (ex. : « point mort », « RBE », « franchise »).</p>'
      : r.length ? `<section class="carte"><p class="discret">${r.length} résultat(s)</p><ul class="resultats">${r.map((x) => `<li><a href="${x.lien}"><span class="pastille">${x.type}</span> <strong>${echapper(x.titre)}</strong><small>${echapper(x.extrait)}</small></a></li>`).join('')}</ul></section>`
      : '<p class="carte">Aucun résultat. Le contenu des chapitres à venir n\'est pas encore indexé.</p>';
  };
  champ.addEventListener('input', () => { afficher(); history.replaceState(null, '', `#/recherche?q=${encodeURIComponent(champ.value)}`); });
  afficher();
  champ.focus();
}

export function vueReglages(zone) {
  definirTitre('Réglages et sauvegarde');
  const r = lire().reglages;
  zone.innerHTML = `
    <section class="carte"><h2>Apparence</h2>
      <div class="segments" role="radiogroup" aria-label="Thème">${[['auto', 'Automatique'], ['clair', 'Clair'], ['sombre', 'Sombre']].map(([v, l]) => `<label><input type="radio" name="theme" value="${v}" ${r.theme === v ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    </section>
    <section class="carte"><h2>Mon épreuve E5</h2><p>D'après le règlement d'examen 2027, la forme dépend de votre statut : CCF pour les élèves des établissements publics ou privés sous contrat et les apprentis des centres habilités ; oral ponctuel pour les établissements privés hors contrat, les centres non habilités et l'enseignement à distance. Demandez confirmation à votre professeur.</p>
      <div class="segments" role="radiogroup" aria-label="Forme de l'épreuve E5">${[['ccf', 'CCF (15 + 30 min)'], ['ponctuel', 'Ponctuel (20 + 40 min)']].map(([v, l]) => `<label><input type="radio" name="e5" value="${v}" ${r.formeE5 === v ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    </section>
    <section class="carte"><h2>Transférer ma progression (PC ⇄ iPhone)</h2>
      <p>Votre progression est enregistrée uniquement sur cet appareil. Pour la transférer : exportez un fichier ici, envoyez-le sur l'autre appareil (mail à vous-même, AirDrop, iCloud Drive…), puis importez-le là-bas.</p>
      <p><button class="bouton principal" id="exporter">⬇ Exporter ma progression</button></p>
      <p><label class="bouton" for="fichier">⬆ Importer un fichier</label><input type="file" id="fichier" accept=".json,application/json" hidden></p>
      <details><summary>Importer en collant le texte du fichier</summary><textarea id="colle" rows="4" placeholder="Collez ici le contenu du fichier exporté"></textarea><button class="bouton" id="importer-texte">Importer ce texte</button></details>
      <p class="discret">⚠ L'import remplace la progression de cet appareil.</p>
    </section>
    <section class="carte"><h2>Installer l'application</h2>
      <p><strong>iPhone :</strong> ouvrez l'adresse dans <strong>Safari</strong>, touchez le bouton Partager (carré avec une flèche), puis « Sur l'écran d'accueil ».</p>
      <p><strong>PC (Chrome ou Edge) :</strong> cliquez sur l'icône d'installation à droite de la barre d'adresse.</p>
      <p>Après la première ouverture, l'application fonctionne <strong>hors ligne</strong>.</p>
    </section>
    <section class="carte"><h2>Remise à zéro</h2><button class="bouton danger" id="raz">Effacer toute ma progression</button></section>
    <p class="discret">Contenu : version ${echapper(infos().versionContenu)} · Application gratuite, sans compte ni publicité.</p>`;
  zone.querySelectorAll('input[name="theme"]').forEach((i) => i.onchange = () => { modifier((e) => { e.reglages.theme = i.value; }); appliquerTheme(); notifier('Thème enregistré'); });
  zone.querySelectorAll('input[name="e5"]').forEach((i) => i.onchange = () => { modifier((e) => { e.reglages.formeE5 = i.value; }); notifier('Forme E5 enregistrée'); });
  zone.querySelector('#exporter').onclick = async () => {
    const blob = exporter();
    const nom = `epeh-progression-${new Date().toISOString().slice(0, 10)}.json`;
    const fichier = new File([blob], nom, { type: 'application/json' });
    if (navigator.canShare?.({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier], title: 'Progression EPEH' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    notifier('Fichier exporté');
  };
  const faireImport = (texte) => {
    try {
      if (!confirm('Remplacer la progression de cet appareil par celle du fichier ?')) return;
      importer(texte);
      appliquerTheme();
      notifier('Progression importée ✓');
      location.hash = '#/';
    } catch (e) { alert(`Import impossible : ${e.message}`); }
  };
  zone.querySelector('#fichier').onchange = async (ev) => { const f = ev.target.files[0]; if (f) faireImport(await f.text()); ev.target.value = ''; };
  zone.querySelector('#importer-texte').onclick = () => faireImport(zone.querySelector('#colle').value);
  zone.querySelector('#raz').onclick = () => { if (confirm('Effacer définitivement toute votre progression sur cet appareil ?')) { reinitialiser(); notifier('Progression effacée'); location.hash = '#/'; } };
}

export function vuePlus(zone) {
  definirTitre('Plus');
  zone.innerHTML = `<section class="carte"><ul class="menu-plus">
    <li><a href="#/examen">📝 Méthode et examen</a></li>
    <li><a href="#/aide-memoire">📋 Aide-mémoire des formules</a></li>
    <li><a href="#/lexique">📖 Lexique</a></li>
    <li><a href="#/recherche">🔍 Recherche globale</a></li>
    <li><a href="#/reglages">⚙️ Réglages et sauvegarde</a></li>
  </ul></section>`;
}
