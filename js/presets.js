// presets.js — parseo y validación de presets (YAML) para tempapp.
// Módulo puro: sin DOM. Ver presets.yml para el formato.
//
// Claves YAML por modo: serie | repeater | texto (también se acepta "series").
// Internamente los modos son: 'series' | 'repeater' | 'texto'.

import { load, dump, JSON_SCHEMA } from '../vendor/js-yaml.min.mjs';
import { buildSeriesWorkout, buildRepeaterWorkout } from './workoutBuilder.js';
import { parseWorkoutText } from './parseWorkoutText.js';

export const MODES = ['series', 'repeater', 'texto'];
const MODE_ALIASES = { serie: 'series', series: 'series', repeater: 'repeater', texto: 'texto' };

// Campos admitidos por modo (las claves del YAML).
export const FIELDS = {
  series: ['initialPrep', 'work', 'rest', 'restPrep', 'rounds'],
  repeater: ['initialPrep', 'work', 'rest', 'cycleRounds', 'betweenRest', 'betweenRestPrep', 'sets'],
  texto: ['initialPrep', 'text']
};

export function emptyPresets() {
  return { series: [], repeater: [], texto: [] };
}

function validatePreset(mode, p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) throw new Error('debe ser un objeto');
  if (typeof p.name !== 'string' || !p.name.trim()) throw new Error("falta 'name'");
  const allowed = ['name', ...FIELDS[mode]];
  for (const k of Object.keys(p)) {
    if (!allowed.includes(k)) throw new Error(`clave desconocida '${k}'`);
  }
  for (const k of FIELDS[mode]) {
    if (k === 'text') continue;
    if (k in p && (typeof p[k] !== 'number' || Number.isNaN(p[k]))) {
      throw new Error(`'${k}' debe ser un número`);
    }
  }
  try {
    if (mode === 'series') buildSeriesWorkout(p);
    else if (mode === 'repeater') buildRepeaterWorkout(p);
    else {
      if (typeof p.text !== 'string') throw new Error("falta 'text'");
      parseWorkoutText(p.text);
    }
  } catch (e) {
    throw new Error(e.message);
  }
  const out = { name: p.name.trim() };
  for (const k of FIELDS[mode]) if (k in p) out[k] = p[k];
  return out;
}

/**
 * @param {string} yamlText
 * @returns {{ presets: {series: object[], repeater: object[], texto: object[]}, errors: string[] }}
 */
export function parsePresets(yamlText) {
  const presets = emptyPresets();
  const errors = [];
  if (!yamlText || !yamlText.trim()) return { presets, errors };

  let doc;
  try {
    doc = load(yamlText, { schema: JSON_SCHEMA });
  } catch (e) {
    const m = e.mark;
    const where = m ? `Línea ${m.line + 1}, col ${m.column + 1}: ` : '';
    return { presets, errors: [`${where}${e.reason || e.message}`] };
  }
  if (doc == null) return { presets, errors };
  if (typeof doc !== 'object' || Array.isArray(doc)) {
    return { presets, errors: ['El YAML debe ser un objeto con la clave "presets"'] };
  }
  if ('version' in doc && doc.version !== 1) errors.push(`Versión no soportada: ${doc.version}`);
  const root = doc.presets;
  if (root == null) return { presets, errors: [...errors, 'Falta la clave "presets"'] };
  if (typeof root !== 'object' || Array.isArray(root)) {
    return { presets, errors: [...errors, '"presets" debe ser un objeto con serie/repeater/texto'] };
  }

  for (const [key, list] of Object.entries(root)) {
    const mode = MODE_ALIASES[key];
    if (!mode) { errors.push(`Modo desconocido "${key}"`); continue; }
    if (list == null) continue;
    if (!Array.isArray(list)) { errors.push(`"${key}" debe ser una lista`); continue; }
    list.forEach((raw, i) => {
      const label = raw && typeof raw.name === 'string' ? `"${raw.name}"` : `#${i + 1}`;
      try {
        const p = validatePreset(mode, raw);
        const dup = presets[mode].findIndex((x) => x.name === p.name);
        if (dup >= 0) presets[mode][dup] = p; else presets[mode].push(p);
      } catch (e) {
        errors.push(`Preset ${label} (${key}): ${e.message}`);
      }
    });
  }
  return { presets, errors };
}

/** Serializa presets (formato interno) a YAML con la clave 'serie' para series. */
export function dumpPresets(presets) {
  const out = {};
  const keys = { series: 'serie', repeater: 'repeater', texto: 'texto' };
  for (const mode of MODES) if (presets[mode] && presets[mode].length) out[keys[mode]] = presets[mode];
  return dump({ version: 1, presets: out }, { lineWidth: -1, quotingType: '"' });
}

/** Mezcla defaults + usuario por modo y nombre; el del usuario gana. */
export function mergePresets(defaults, user) {
  const merged = emptyPresets();
  for (const mode of MODES) {
    const byName = new Map();
    for (const p of defaults[mode] || []) byName.set(p.name, { ...p, source: 'default' });
    for (const p of user[mode] || []) {
      byName.set(p.name, { ...p, source: 'user', overrides: byName.has(p.name) });
    }
    merged[mode] = [...byName.values()];
  }
  return merged;
}
