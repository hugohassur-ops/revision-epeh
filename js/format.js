// Mise en forme des nombres et des textes courts (Markdown très simplifié).
import { evaluer, arrondi } from './expr.js';

const nf = (dec) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: dec });

// Unités reconnues : €, %, jours, couverts, chambres, coef, h, '' (nombre seul)
export function formater(valeur, unite = '', decimales) {
  if (valeur === null || valeur === undefined || Number.isNaN(valeur)) return '—';
  const dec = decimales ?? (unite === 'r' ? 3 : 2);
  const v = arrondi(valeur, dec);
  const texte = nf(dec).format(v).replace(/ /g, ' ');
  switch (unite) {
    case '€': return `${texte} €`;
    case '%': return `${texte} %`;
    case 'coef': return texte;
    case 'r': return texte;
    case '': return texte;
    default: return `${texte} ${unite}`;
  }
}

export function echapper(texte) {
  return String(texte ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Remplace {nom} par la valeur formatée de la variable (unité tirée des définitions).
export function remplir(modele, variables, definitions = {}) {
  return String(modele).replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (tout, nom) => {
    if (!(nom in variables)) return tout;
    const d = definitions[nom] || {};
    return formater(variables[nom], d.unite ?? '', d.decimales);
  });
}

// Texte de type « [[expr|unité|décimales]] » : calcule et formate dans un texte.
export function calculerDansTexte(modele, variables) {
  return String(modele).replace(/\[\[([^|\]]+)(?:\|([^|\]]*))?(?:\|(\d+))?\]\]/g, (_, expr, unite = '', dec) =>
    formater(evaluer(expr, variables), unite, dec === undefined ? undefined : Number(dec)));
}

// Markdown minimal : **mot-clé**, *italique*, ==à retenir==, listes, paragraphes, sauts de ligne.
export function md(source) {
  const lignes = echapper(source ?? '').split('\n');
  let html = '';
  let liste = null;
  const fermer = () => { if (liste) { html += `</${liste}>`; liste = null; } };
  const enLigne = (t) => t
    .replace(/\*\*(.+?)\*\*/g, '<strong class="cle">$1</strong>')
    .replace(/==(.+?)==/g, '<mark>$1</mark>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>');
  let paragraphe = [];
  const viderParagraphe = () => {
    if (paragraphe.length) { html += `<p>${paragraphe.map(enLigne).join('<br>')}</p>`; paragraphe = []; }
  };
  for (const ligne of lignes) {
    const puce = ligne.match(/^\s*[-•]\s+(.*)$/);
    const num = ligne.match(/^\s*\d+[.)]\s+(.*)$/);
    if (puce || num) {
      viderParagraphe();
      const type = puce ? 'ul' : 'ol';
      if (liste !== type) { fermer(); html += `<${type}>`; liste = type; }
      html += `<li>${enLigne((puce || num)[1])}</li>`;
    } else if (ligne.trim() === '') {
      viderParagraphe(); fermer();
    } else {
      fermer();
      paragraphe.push(ligne);
    }
  }
  viderParagraphe(); fermer();
  return html;
}

// Comparaison tolérante d'une réponse numérique saisie (virgule acceptée, espaces ignorés).
export function lireNombre(saisie) {
  if (saisie === null || saisie === undefined) return NaN;
  const t = String(saisie).replace(/[\s  €%]/g, '').replace(',', '.');
  if (t === '') return NaN;
  return Number(t);
}

export function reponseJuste(saisie, attendu, unite = '') {
  const v = lireNombre(saisie);
  if (Number.isNaN(v)) return false;
  const entier = ['couverts', 'chambres', 'nuitées', 'personnes'].includes(unite);
  const tolerance = entier ? 0.5
    : unite === 'r' ? 0.006
    : unite === '%' || unite === 'coef' ? 0.06
    : unite === '' ? Math.max(0.05, Math.abs(attendu) * 0.001)
    : Math.max(1, Math.abs(attendu) * 0.001);
  return Math.abs(v - attendu) <= tolerance;
}
