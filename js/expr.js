// Évaluateur d'expressions arithmétiques, sans eval().
// Sert aux exemples chiffrés, aux corrections pas à pas, aux calculateurs et aux tests.
// Syntaxe : nombres (point décimal), variables, + - * / ^, parenthèses, fonctions ci-dessous.

const FONCTIONS = {
  arrondi: (x, n = 0) => {
    const p = 10 ** n;
    return Math.sign(x) * Math.round((Math.abs(x) + Number.EPSILON) * p) / p;
  },
  min: Math.min,
  max: Math.max,
  abs: Math.abs,
  racine: Math.sqrt,
  plafond: Math.ceil,
  plancher: Math.floor,
};

function decouper(source) {
  const jetons = [];
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < source.length && /[0-9.]/.test(source[j])) j++;
      jetons.push({ type: 'nombre', valeur: parseFloat(source.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < source.length && /[A-Za-z0-9_]/.test(source[j])) j++;
      jetons.push({ type: 'nom', valeur: source.slice(i, j) });
      i = j;
      continue;
    }
    if ('+-*/^(),'.includes(c)) { jetons.push({ type: c }); i++; continue; }
    throw new Error(`Caractère inattendu « ${c} » dans « ${source} »`);
  }
  return jetons;
}

export function evaluer(source, variables = {}) {
  const jetons = decouper(String(source));
  let pos = 0;
  const voir = () => jetons[pos];
  const prendre = (type) => {
    const j = jetons[pos];
    if (!j || (type && j.type !== type)) throw new Error(`« ${type} » attendu dans « ${source} »`);
    pos++;
    return j;
  };

  function expression() {
    let v = terme();
    while (voir() && (voir().type === '+' || voir().type === '-')) {
      const op = prendre().type;
      const d = terme();
      v = op === '+' ? v + d : v - d;
    }
    return v;
  }
  function terme() {
    let v = facteur();
    while (voir() && (voir().type === '*' || voir().type === '/')) {
      const op = prendre().type;
      const d = facteur();
      v = op === '*' ? v * d : v / d;
    }
    return v;
  }
  function facteur() {
    // Le moins unaire est moins prioritaire que la puissance : -2^2 = -(2^2) = -4.
    if (voir() && voir().type === '-') { prendre(); return -facteur(); }
    if (voir() && voir().type === '+') { prendre(); return facteur(); }
    const base = primaire();
    if (voir() && voir().type === '^') { prendre(); return base ** facteur(); }
    return base;
  }
  function primaire() {
    const j = voir();
    if (!j) throw new Error(`Expression incomplète : « ${source} »`);
    if (j.type === 'nombre') { pos++; return j.valeur; }
    if (j.type === '(') { prendre('('); const v = expression(); prendre(')'); return v; }
    if (j.type === 'nom') {
      pos++;
      if (voir() && voir().type === '(') {
        const f = FONCTIONS[j.valeur];
        if (!f) throw new Error(`Fonction inconnue « ${j.valeur} »`);
        prendre('(');
        const args = [];
        if (voir() && voir().type !== ')') {
          args.push(expression());
          while (voir() && voir().type === ',') { prendre(','); args.push(expression()); }
        }
        prendre(')');
        return f(...args);
      }
      if (!(j.valeur in variables)) throw new Error(`Variable inconnue « ${j.valeur} » dans « ${source} »`);
      return Number(variables[j.valeur]);
    }
    throw new Error(`Jeton inattendu dans « ${source} »`);
  }

  const resultat = expression();
  if (pos !== jetons.length) throw new Error(`Fin d'expression inattendue dans « ${source} »`);
  return resultat;
}

// Évalue une suite d'étapes : chaque étape peut nommer son résultat (champ "nom")
// pour qu'il soit réutilisé par les suivantes. Renvoie les valeurs dans l'ordre.
export function evaluerEtapes(etapes, variables = {}) {
  const env = { ...variables };
  return etapes.map((e) => {
    if (!e.expr) return null;
    const v = evaluer(e.expr, env);
    if (e.nom) env[e.nom] = v;
    return v;
  });
}

// Tire des valeurs aléatoires selon { nom: { min, max, pas } } en respectant les contraintes.
export function tirerVariables(definitions, contraintes = [], alea = Math.random) {
  for (let essai = 0; essai < 500; essai++) {
    const vars = {};
    for (const [nom, d] of Object.entries(definitions)) {
      if (d.expr) continue;
      const pas = d.pas ?? 1;
      const n = Math.floor((d.max - d.min) / pas + 1e-9) + 1;
      vars[nom] = FONCTIONS.arrondi(d.min + Math.floor(alea() * n) * pas, 6);
    }
    for (const [nom, d] of Object.entries(definitions)) {
      if (d.expr) vars[nom] = evaluer(d.expr, vars);
    }
    if (contraintes.every((c) => evaluerCondition(c, vars))) return vars;
  }
  throw new Error('Impossible de tirer des valeurs respectant les contraintes');
}

// Condition simple « a OP b » avec OP parmi < <= > >= !=
export function evaluerCondition(condition, variables) {
  const m = String(condition).match(/^(.*?)(<=|>=|!=|<|>)(.*)$/);
  if (!m) throw new Error(`Condition illisible : ${condition}`);
  const a = evaluer(m[1], variables);
  const b = evaluer(m[3], variables);
  switch (m[2]) {
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    default: return a !== b;
  }
}

export const arrondi = FONCTIONS.arrondi;
