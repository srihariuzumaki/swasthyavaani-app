/**
 * Medicine name matching for label scans.
 *
 * Turns whatever a label reader produced (AI fields, raw text lines) into a ranked list of
 * names worth looking up. It:
 *   - throws away placeholders and label boilerplate ("Name", "N/A", "Tablets IP", "Mfg. Lic. No.")
 *   - fuzzy-corrects OCR slips against known Indian brands and generics ("D0L0 65O" -> "DOLO 650")
 *   - spots known brands anywhere in the label text, even when the AI missed them
 *
 * Browser-safe: depends only on fuzzball, so the in-browser Tesseract fallback uses it too.
 */
import * as fuzz from 'fuzzball';

/** Common Indian brand names and the generic they contain. Keys are lowercase, single or multi word. */
export const KNOWN_BRANDS = {
  dolo: 'paracetamol', crocin: 'paracetamol', calpol: 'paracetamol', panadol: 'paracetamol',
  paracip: 'paracetamol', pacimol: 'paracetamol', 'p 650': 'paracetamol', sumo: 'nimesulide',
  combiflam: 'ibuprofen', brufen: 'ibuprofen', advil: 'ibuprofen', ibugesic: 'ibuprofen',
  meftal: 'mefenamic acid', 'meftal spas': 'mefenamic acid', zerodol: 'aceclofenac', hifenac: 'aceclofenac',
  voveran: 'diclofenac', disprin: 'aspirin', ecosprin: 'aspirin', saridon: 'propyphenazone',
  cetzine: 'cetirizine', okacet: 'cetirizine', alerid: 'cetirizine', zyrtec: 'cetirizine',
  allegra: 'fexofenadine', levocet: 'levocetirizine', montair: 'montelukast', 'montek lc': 'montelukast',
  avil: 'pheniramine', sinarest: 'paracetamol', 'vicks action 500': 'paracetamol', 'd cold': 'paracetamol',
  benadryl: 'diphenhydramine', ascoril: 'salbutamol', grilinctus: 'dextromethorphan', asthalin: 'salbutamol',
  azithral: 'azithromycin', azee: 'azithromycin', zithromax: 'azithromycin', augmentin: 'amoxicillin',
  mox: 'amoxicillin', novamox: 'amoxicillin', clavam: 'amoxicillin', taxim: 'cefotaxime',
  mahacef: 'cefixime', 'taxim o': 'cefixime', zifi: 'cefixime', ciplox: 'ciprofloxacin', cifran: 'ciprofloxacin',
  oflox: 'ofloxacin', norflox: 'norfloxacin', metrogyl: 'metronidazole', flagyl: 'metronidazole',
  pan: 'pantoprazole', 'pan d': 'pantoprazole', pantocid: 'pantoprazole', pantodac: 'pantoprazole',
  omez: 'omeprazole', omep: 'omeprazole', prilosec: 'omeprazole', rantac: 'ranitidine', aciloc: 'ranitidine',
  razo: 'rabeprazole', rablet: 'rabeprazole', nexpro: 'esomeprazole', digene: 'antacid', gelusil: 'antacid',
  eno: 'antacid', cyclopam: 'dicyclomine', ondem: 'ondansetron', emeset: 'ondansetron', domstal: 'domperidone',
  imodium: 'loperamide', loperamide: 'loperamide', electral: 'oral rehydration salts', cremaffin: 'liquid paraffin',
  dulcolax: 'bisacodyl', glycomet: 'metformin', 'glycomet gp': 'metformin', fortamet: 'metformin',
  glucophage: 'metformin', janumet: 'sitagliptin', januvia: 'sitagliptin', galvus: 'vildagliptin',
  amaryl: 'glimepiride', glimestar: 'glimepiride', glimstar: 'glimepiride', gemer: 'glimepiride',
  telma: 'telmisartan', 'telma h': 'telmisartan', losar: 'losartan', amlong: 'amlodipine', amlokind: 'amlodipine',
  stamlo: 'amlodipine', concor: 'bisoprolol', metolar: 'metoprolol', 'met xl': 'metoprolol',
  atorva: 'atorvastatin', lipitor: 'atorvastatin', rosuvas: 'rosuvastatin', storvas: 'atorvastatin',
  clopilet: 'clopidogrel', thyronorm: 'levothyroxine', eltroxin: 'levothyroxine', thyrox: 'levothyroxine',
  shelcal: 'calcium carbonate', calcimax: 'calcium carbonate', 'uprise d3': 'cholecalciferol',
  becosules: 'vitamin b complex', neurobion: 'vitamin b complex', limcee: 'ascorbic acid', zincovit: 'multivitamin',
  supradyn: 'multivitamin', revital: 'multivitamin', evion: 'vitamin e', 'a to z': 'multivitamin',
  livogen: 'ferrous fumarate', dexorange: 'ferric ammonium citrate', folvite: 'folic acid',
  candid: 'clotrimazole', betadine: 'povidone iodine', soframycin: 'framycetin', burnol: 'aminacrine',
  volini: 'diclofenac', moov: 'diclofenac', otrivin: 'xylometazoline', 'nasivion': 'oxymetazoline',
  alprax: 'alprazolam', restyl: 'alprazolam', nexito: 'escitalopram', 'lonazep': 'clonazepam',
};

/** Generic names worth recognising directly (also fuzzy-corrected). */
export const KNOWN_GENERICS = [
  'paracetamol', 'acetaminophen', 'ibuprofen', 'aspirin', 'diclofenac', 'aceclofenac', 'nimesulide',
  'mefenamic acid', 'cetirizine', 'levocetirizine', 'fexofenadine', 'montelukast', 'loratadine',
  'azithromycin', 'amoxicillin', 'clavulanic acid', 'cefixime', 'ciprofloxacin', 'ofloxacin',
  'metronidazole', 'doxycycline', 'pantoprazole', 'omeprazole', 'rabeprazole', 'esomeprazole',
  'ranitidine', 'famotidine', 'domperidone', 'ondansetron', 'dicyclomine', 'loperamide', 'metformin',
  'glimepiride', 'sitagliptin', 'vildagliptin', 'telmisartan', 'losartan', 'amlodipine', 'metoprolol',
  'atenolol', 'bisoprolol', 'atorvastatin', 'rosuvastatin', 'clopidogrel', 'levothyroxine',
  'cholecalciferol', 'calcium carbonate', 'ascorbic acid', 'folic acid', 'salbutamol', 'prednisolone',
  'dexamethasone', 'alprazolam', 'escitalopram', 'sertraline', 'clotrimazole', 'fluconazole',
  'albendazole', 'ivermectin', 'hydroxychloroquine', 'insulin', 'vitamin d3', 'vitamin b12',
];

/** Words that are never a medicine name on their own. */
const PLACEHOLDERS = new Set([
  'name', 'names', 'medicine', 'medicine name', 'brand', 'brand name', 'generic', 'generic name', 'drug',
  'n a', 'na', 'n/a', 'none', 'null', 'unknown', 'not found', 'not visible', 'not available', 'unreadable',
  'tablet', 'tablets', 'tab', 'tabs', 'capsule', 'capsules', 'cap', 'syrup', 'suspension', 'injection',
  'cream', 'ointment', 'gel', 'drops', 'strip', 'pack', 'box', 'label', 'text', 'composition', 'each',
  'ip', 'bp', 'usp', 'mg', 'ml', 'rx', 'schedule', 'schedule h', 'warning', 'dosage', 'directions',
  'store', 'keep', 'lic', 'for', 'road', 'labs', 'limited', 'ltd', 'exp', 'mfg', 'mfd', 'batch', 'lot', 'price', 'mrp', 'india', 'made in india',
]);

/** Fragments that mark a line as boilerplate rather than a name. */
const BOILERPLATE = /\b(lic(ence|ense)?\.?\s*no|mfg\.?\s*lic|b\.?\s*no|batch|exp(iry)?|mfd|m\.?r\.?p|rs\.?|incl\.?|taxes|store|protect|keep out|reach of children|schedule\s*h|prescription|dosage|directions|manufactured|marketed|distributed|regd|registered|trade\s*mark|www\.|\.com|tablets?\s+i\.?p\.?|each\s+(film|uncoated|tablet))\b/i;

const clean = (s) => String(s ?? '').replace(/[*_`"“”]+/g, '').replace(/\s+/g, ' ').trim();
const normalize = (s) => clean(s).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** OCR commonly swaps these inside words: 0↔O, 1↔I/L, 5↔S, 8↔B. */
const deOcr = (word) => word.replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').replace(/8/g, 'b');

/** True when the text can't be a medicine name (placeholder, boilerplate, no letters, too short). */
export const isPlaceholderName = (text) => {
  const n = normalize(text);
  if (!n || n.length < 3) return true;
  if ((n.match(/[a-z]/g) || []).length < 3) return true;
  if (PLACEHOLDERS.has(n)) return true;
  // "Medicine Name: X" style echoes of the prompt
  if (/^(medicine|brand|generic|product)\s+name\b/.test(n)) return true;
  if (BOILERPLATE.test(clean(text))) return true;
  return false;
};

/** Pulls a strength like "650", "500 mg", "10mg" out of text. */
const strengthIn = (text) => {
  const m = clean(text).match(/\b(\d{1,4}(?:\.\d+)?)\s*(mg|mcg|g|ml|iu)?\b/i);
  return m ? m[1] : null;
};

const BRAND_KEYS = Object.keys(KNOWN_BRANDS);
const VOCABULARY = [...BRAND_KEYS, ...KNOWN_GENERICS];

/**
 * Fuzzy-corrects a candidate against known brands/generics.
 * Returns { name, generic, score, kind } or null when nothing is close enough.
 */
export const correctName = (candidate) => {
  const n = normalize(candidate);
  if (!n) return null;
  const words = n.split(' ');
  const letters = words.filter((w) => /[a-z]/.test(w)).map(deOcr);
  if (!letters.length) return null;

  let best = null;
  // Try the longest phrases first so "glycomet gp" beats "glycomet".
  for (let size = Math.min(3, letters.length); size >= 1; size--) {
    for (let i = 0; i + size <= letters.length; i++) {
      const phrase = letters.slice(i, i + size).join(' ');
      if (phrase.length < 3) continue;
      const [match] = fuzz.extract(phrase, VOCABULARY, { scorer: fuzz.ratio, limit: 1, cutoff: phrase.length <= 4 ? 88 : 80 });
      if (match && (!best || match[1] > best.score || (match[1] === best.score && match[0].length > best.name.length))) {
        best = { name: match[0], score: match[1] };
      }
    }
  }
  if (!best) return null;
  const isBrand = best.name in KNOWN_BRANDS;
  return {
    name: best.name,
    generic: isBrand ? KNOWN_BRANDS[best.name] : best.name,
    score: best.score,
    kind: isBrand ? 'brand' : 'generic',
  };
};

const titleCase = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** Finds known brands appearing anywhere in the label text, tolerant of OCR slips. */
export const knownBrandsInText = (text) => {
  const found = [];
  const lines = clean(text) ? String(text).split(/\n+/) : [];
  for (const line of lines) {
    if (BOILERPLATE.test(line) && !/\d{2,4}\s*mg/i.test(line)) continue;
    const corrected = correctName(line);
    if (corrected && corrected.kind === 'brand') {
      const strength = strengthIn(line);
      found.push({ ...corrected, strength, line: clean(line) });
    }
  }
  return found;
};

/**
 * Ranks names to look up, best first.
 *
 * @param {object} fields  AI-read fields: { brandName, genericName, strength, manufacturer }
 * @param {string} text    All label text (one line per printed line), for pattern and fuzzy matching
 * @param {string[]} patternNames  Extra names from the regex extractor, lowest priority
 * @returns {{ name: string, source: string, score: number }[]}
 */
export const rankCandidates = (fields = {}, text = '', patternNames = []) => {
  const out = [];
  const seen = new Set();
  const push = (name, source, score) => {
    const value = clean(name);
    if (!value || isPlaceholderName(value)) return;
    const key = normalize(value);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name: value, source, score });
  };

  const strength = fields.strength ? strengthIn(fields.strength) : null;
  const withStrength = (name) => {
    if (!strength || new RegExp(`\\b${strength}\\b`).test(name)) return name;
    return `${name} ${strength}`;
  };

  // 1. The brand the AI read, corrected against known brands when it is a near miss.
  if (fields.brandName && !isPlaceholderName(fields.brandName)) {
    const corrected = correctName(fields.brandName);
    if (corrected && corrected.kind === 'brand' && corrected.score >= 80 && !` ${normalize(fields.brandName)} `.includes(` ${corrected.name} `)) {
      push(withStrength(titleCase(corrected.name)), 'brand-fuzzy', corrected.score);
    }
    push(withStrength(fields.brandName), 'brand-ai', 95);
  }

  // 2. Known brands spotted in the text (catches labels where the AI picked the wrong field).
  for (const hit of knownBrandsInText(text)) {
    const name = titleCase(hit.name) + (hit.strength ? ` ${hit.strength}` : '');
    push(name, 'brand-text', hit.score);
  }

  // 3. The generic / composition: always resolvable even for brands we don't know.
  if (fields.genericName && !isPlaceholderName(fields.genericName)) {
    const first = clean(fields.genericName).split(/\s*(?:\+|,|&|\band\b)\s*/i)[0];
    const corrected = correctName(first);
    if (corrected && corrected.score >= 85) push(titleCase(corrected.generic), 'generic-fuzzy', corrected.score - 5);
    push(first.replace(/\b(i\.?p\.?|b\.?p\.?|u\.?s\.?p\.?)\b/gi, '').trim(), 'generic-ai', 85);
  }

  // 4. Generic names written anywhere on the label.
  for (const line of String(text).split(/\n+/)) {
    const corrected = correctName(line);
    if (corrected && corrected.kind === 'generic' && corrected.score >= 85) push(titleCase(corrected.name), 'generic-text', corrected.score - 10);
  }

  // 5. Whatever the regex extractor guessed: only when nothing better was found, since it
  //    happily picks up street names and pack text ("Road", "FOR 15").
  if (!out.length) for (const name of patternNames) push(name, 'pattern', 40);

  return out;
};

/** True when a looked-up record is really a "this isn't a medicine" answer. */
export const looksLikeNonMedicine = (record) => {
  if (!record || !record.name || isPlaceholderName(record.name)) return true;
  if (record.notAMedicine || record.unrecognized) return true;
  const blob = `${record.description || ''} ${record.genericName || ''}`.toLowerCase();
  return /placeholder|not a (real|recogni[sz]ed|known|valid)|does not correspond|no (such|known) (medicine|drug)|fictional|not (an? )?(fda[- ]approved|approved) (drug|medication|pharmaceutical)|unable to (identify|find)|n\/a\b/.test(blob);
};
