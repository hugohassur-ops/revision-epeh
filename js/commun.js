// Éléments d'interface partagés entre les vues.
import { md, echapper, formater, calculerDansTexte } from './format.js';
import { evaluer, evaluerCondition } from './expr.js';
import { lire } from './stockage.js';

export { md, echapper, formater };

// Liste de fonctions à appeler quand on quitte la vue (minuteurs…).
const aNettoyer = [];
export function quandQuitter(fn) { aNettoyer.push(fn); }
export function nettoyer() { while (aNettoyer.length) { try { aNettoyer.pop()(); } catch { /* rien */ } } }

export function notifier(message) {
  const n = document.getElementById('notif');
  n.textContent = message;
  n.classList.add('visible');
  clearTimeout(notifier.t);
  notifier.t = setTimeout(() => n.classList.remove('visible'), 2600);
}

export function definirTitre(titre) {
  document.getElementById('titre-page').textContent = titre;
  document.title = `${titre} – Révision EPEH`;
}

export function barre(pourcentage, libelle = '') {
  const p = Math.round(Math.max(0, Math.min(100, pourcentage)));
  return `<div class="barre" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="${echapper(libelle)}"><span style="width:${p}%"></span></div>`;
}

export function avertissementVerif(texte) {
  return `<aside class="bloc averifier"><strong>⚠ À vérifier avec le professeur</strong>${md(texte)}</aside>`;
}

// Étapes de calcul : chaque étape affiche son texte et la valeur calculée.
export function etapesHtml(etapes, variables) {
  const env = { ...variables };
  const lignes = etapes.map((e, i) => {
    let valeur = '';
    if (e.expr) {
      try {
        const v = evaluer(e.expr, env);
        if (e.nom) env[e.nom] = v;
        valeur = formater(v, e.unite ?? '');
      } catch (err) { valeur = `<span class="erreur">${echapper(err.message)}</span>`; }
    }
    return `<li><span class="num">${i + 1}</span><span class="texte">${md(calculerDansTexte(e.texte, env)).replace(/^<p>|<\/p>$/g, '')}</span>${valeur ? `<strong class="valeur">${valeur}</strong>` : ''}</li>`;
  });
  return { html: `<ol class="etapes">${lignes.join('')}</ol>`, env };
}

export function conclusionsHtml(conclusions = [], variables) {
  const ok = conclusions.filter((c) => {
    try { return evaluerCondition(c.si, variables) && (!c.et || evaluerCondition(c.et, variables)); } catch { return false; }
  });
  return ok.map((c) => `<p class="conclusion">💡 ${md(c.texte).replace(/^<p>|<\/p>$/g, '')}</p>`).join('');
}

export function tableauHtml(t) {
  const tete = t.entetes ? `<thead><tr>${t.entetes.map((x) => `<th>${md(x).replace(/^<p>|<\/p>$/g, '')}</th>`).join('')}</tr></thead>` : '';
  const corps = t.lignes.map((l) => `<tr>${l.map((x) => `<td>${md(String(x)).replace(/^<p>|<\/p>$/g, '')}</td>`).join('')}</tr>`).join('');
  const large = (t.entetes || t.lignes[0] || []).length >= 4 ? ' class="large"' : '';
  return `<div class="defilement-x"><table${large}>${tete}<tbody>${corps}</tbody></table></div>${large ? '<p class="indice-defilement">↔ Faites glisser le tableau pour voir toutes les colonnes.</p>' : ''}`;
}

// Mélange de Fisher-Yates (copie).
export function melanger(tableau) {
  const t = [...tableau];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [t[i], t[j]] = [t[j], t[i]];
  }
  return t;
}

export function minuteurTexte(secondes) {
  const s = Math.max(0, Math.round(secondes));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min ${String(r).padStart(2, '0')} s` : `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function appliquerTheme() {
  const t = lire().reglages.theme;
  const sombre = t === 'sombre' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = sombre ? 'sombre' : 'clair';
  document.querySelector('meta[name="theme-color"]').content = sombre ? '#0b1220' : '#0f766e';
}
