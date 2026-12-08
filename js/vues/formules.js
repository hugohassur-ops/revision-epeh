// Section « Règles et formules » : liste avec recherche, fiche détaillée, entraînement, aide-mémoire.
import { toutesFormules, formule as trouverFormule, chapitre as contenuChapitre, listeChapitres } from '../contenu.js';
import { modifier, lire } from '../stockage.js';
import { md, echapper, formater, definirTitre, etapesHtml, conclusionsHtml, avertissementVerif } from '../commun.js';
import { tirerVariables, evaluer } from '../expr.js';
import { remplir, reponseJuste, lireNombre } from '../format.js';
import { monterCalculateur } from './chapitre.js';

const normaliser = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

export function vueFormules(zone, _, params) {
  definirTitre('Règles et formules');
  const toutes = toutesFormules();
  const aVenir = listeChapitres().filter((c) => !c.disponible).length;
  zone.innerHTML = `<div class="carte">
      <label class="recherche-locale">🔍 <input type="search" id="filtre" placeholder="Rechercher une formule (ex. : seuil, RBE, marge)…" value="${echapper(params.get('q') || '')}" aria-label="Rechercher une formule"></label>
      <p class="discret">${toutes.length} formules disponibles · <a href="#/aide-memoire">Aide-mémoire (toutes les formules sur une page)</a></p>
    </div><div id="liste-f"></div>
    <p class="discret">Les formules des ${aVenir} chapitres encore à rédiger s'ajouteront ici automatiquement.</p>`;
  const afficher = () => {
    const q = normaliser(zone.querySelector('#filtre').value.trim());
    const filtrees = toutes.filter((f) => !q || normaliser(`${f.nom} ${f.expression} ${f.role} ${f.quand}`).includes(q));
    const parChap = new Map();
    for (const f of filtrees) { if (!parChap.has(f.chap)) parChap.set(f.chap, []); parChap.get(f.chap).push(f); }
    zone.querySelector('#liste-f').innerHTML = filtrees.length ? [...parChap].map(([chap, liste]) => {
      const c = contenuChapitre(chap);
      return `<section class="carte"><h3>${chap} – ${echapper(c.titre)}</h3><ul class="liste-formules">${liste.map((f) => {
        const s = lire().formules[f.id];
        return `<li><a href="#/formule/${f.id}"><strong>${echapper(f.nom)}</strong><code>${echapper(f.expression)}</code>${s ? `<small>entraînement : ${s.ok} réussi(s), ${s.ko} raté(s)</small>` : ''}</a></li>`;
      }).join('')}</ul></section>`;
    }).join('') : '<p class="carte">Aucune formule ne correspond.</p>';
  };
  zone.querySelector('#filtre').addEventListener('input', afficher);
  afficher();
}

export function vueFormule(zone, [id]) {
  const f = trouverFormule(id);
  if (!f) { zone.innerHTML = '<div class="carte">Formule introuvable.</div>'; return; }
  definirTitre(f.nom);
  const ex = etapesHtml(f.exemple.etapes, f.exemple.variables);
  zone.innerHTML = `<p><a href="#/formules">← Toutes les formules</a> · <a href="#/chapitre/${f.chap}/cours">Cours du chapitre ${f.chap}</a></p>
    <section class="carte fiche-formule">
      <h2>${echapper(f.nom)}</h2>
      <p class="formule-grande">${echapper(f.expression)}</p>
      ${f.aVerifier ? avertissementVerif(f.aVerifier) : ''}
      <h3>Signification des termes</h3>
      <div class="defilement-x"><table><thead><tr><th>Terme</th><th>Signification</th><th>Unité</th></tr></thead><tbody>${f.termes.map((t) => `<tr><td><strong>${echapper(t.symbole)}</strong></td><td>${echapper(t.sens)}</td><td>${echapper(t.unite)}</td></tr>`).join('')}</tbody></table></div>
      <div class="grille-2">
        <div><h3>À quoi elle sert</h3><p>${echapper(f.role)}</p></div>
        <div><h3>Quelle décision elle aide à prendre</h3><p>${echapper(f.decision)}</p></div>
        <div><h3>Quand l'utiliser</h3><p>${echapper(f.quand)}</p></div>
        <div><h3>Comment interpréter le résultat</h3><p>${echapper(f.interpretation)}</p></div>
      </div>
      <h3>Exemple chiffré pas à pas</h3><p>${echapper(f.exemple.contexte)}</p>${ex.html}
      <h3>Pièges à éviter</h3><ul class="pieges-courts">${f.pieges.map((p) => `<li>✗ ${echapper(p)}</li>`).join('')}</ul>
      <p class="discret">Sources : ${f.sources.map(echapper).join(' ; ')}</p>
    </section>
    <section class="carte"><h3>🧮 Calculateur</h3><div id="calc"></div></section>
    <section class="carte entrainement"><h3>🎯 Entraînement (valeurs aléatoires)</h3><div id="entr"></div></section>`;
  monterCalculateur(zone.querySelector('#calc'), f);
  monterEntrainement(zone.querySelector('#entr'), f);
}

// Exercice généré : énoncé aléatoire, réponse de l'élève, puis correction étape par étape.
export function monterEntrainement(el, f, auFinir) {
  const e = f.entrainement;
  const nouveau = () => {
    const vars = tirerVariables(e.variables, e.contraintes || []);
    const attendu = evaluer(e.reponse, vars);
    el.innerHTML = `<p class="enonce">${md(remplir(e.enonce, vars, e.variables)).replace(/^<p>|<\/p>$/g, '')}</p>
      <div class="saisie"><input type="text" inputmode="decimal" placeholder="Votre réponse" aria-label="Votre réponse"> <span class="unite">${e.unite === 'coef' ? '' : echapper(e.unite || '')}</span> <button class="bouton principal" data-verifier>Vérifier</button></div>
      <div class="retour"></div><div class="correction-entr" hidden></div>
      <div class="actions"><button class="bouton" data-nouveau>Nouvel énoncé</button></div>`;
    el.querySelector('[data-nouveau]').onclick = nouveau;
    const champ = el.querySelector('input');
    const verifier = () => {
      if (Number.isNaN(lireNombre(champ.value))) { el.querySelector('.retour').innerHTML = '<p class="ko">Saisissez un nombre.</p>'; return; }
      const juste = reponseJuste(champ.value, attendu, e.unite);
      modifier((etat) => { const s = etat.formules[f.id] || { ok: 0, ko: 0 }; if (juste) s.ok++; else s.ko++; etat.formules[f.id] = s; });
      el.querySelector('.retour').innerHTML = juste ? `<p class="ok">✓ Exact : ${formater(attendu, e.unite)}</p>` : `<p class="ko">✗ La réponse attendue est ${formater(attendu, e.unite)}.</p>`;
      const { html, env } = etapesHtml(e.etapes, vars);
      const corr = el.querySelector('.correction-entr');
      corr.hidden = false;
      corr.innerHTML = `<h4>Correction étape par étape</h4>${html}${conclusionsHtml(e.conclusions, env)}`;
      el.querySelector('[data-verifier]').disabled = true;
      if (auFinir) auFinir(juste);
    };
    el.querySelector('[data-verifier]').onclick = verifier;
    champ.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') verifier(); });
  };
  nouveau();
}

export function vueAideMemoire(zone) {
  definirTitre('Aide-mémoire');
  const toutes = toutesFormules();
  const parChap = new Map();
  for (const f of toutes) { if (!parChap.has(f.chap)) parChap.set(f.chap, []); parChap.get(f.chap).push(f); }
  zone.innerHTML = `<section class="carte aide-memoire"><div class="ligne-titre"><h2>Toutes les formules</h2><button class="bouton" onclick="window.print()">🖨 Imprimer</button></div>
    ${[...parChap].map(([chap, liste]) => `<h3>${chap} – ${echapper(contenuChapitre(chap).titre)}</h3>
      <div class="defilement-x"><table class="table-memo"><thead><tr><th>Notion</th><th>Formule</th><th>Lecture</th></tr></thead><tbody>
      ${liste.map((f) => `<tr><td><a href="#/formule/${f.id}">${echapper(f.nom)}</a></td><td><code>${echapper(f.expression)}</code></td><td>${echapper(f.interpretation.split('. ')[0])}.</td></tr>`).join('')}
      </tbody></table></div>`).join('')}
    </section>`;
}
