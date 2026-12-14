import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePresets, dumpPresets, mergePresets } from './presets.js';

test('presets.yml del repo es válido', () => {
  const { presets, errors } = parsePresets(readFileSync(new URL('../presets.yml', import.meta.url), 'utf8'));
  assert.deepEqual(errors, []);
  assert.ok(presets.texto.length + presets.repeater.length + presets.series.length > 0);
});

test('parsea los tres modos', () => {
  const { presets, errors } = parsePresets(`
version: 1
presets:
  serie: [{name: A, work: 20, rest: 10, rounds: 8}]
  repeater: [{name: B, work: 7, rest: 3, cycleRounds: 5, sets: 2}]
  texto: [{name: C, text: "(10''/20''x5 /3') x4"}]
`);
  assert.deepEqual(errors, []);
  assert.equal(presets.series[0].name, 'A');
  assert.equal(presets.repeater[0].cycleRounds, 5);
  assert.equal(presets.texto[0].text, "(10''/20''x5 /3') x4");
});

test('presets inválidos se omiten con mensaje, el resto sigue', () => {
  const { presets, errors } = parsePresets(`
presets:
  serie:
    - {name: Mal, work: 0}
    - {name: Typo, work: 5, restprep: 1}
    - {name: Bien, work: 5}
  texto:
    - {name: T, text: "10x"}
  cosa: []
`);
  assert.equal(presets.series.length, 1);
  assert.equal(presets.series[0].name, 'Bien');
  assert.equal(presets.texto.length, 0);
  assert.equal(errors.length, 4);
  assert.match(errors.join('\n'), /restprep/);
  assert.match(errors.join('\n'), /Modo desconocido "cosa"/);
});

test('error de sintaxis YAML incluye línea', () => {
  const { errors } = parsePresets('presets:\n  serie: [\n');
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^Línea \d+/);
});

test('texto vacío no da errores', () => {
  assert.deepEqual(parsePresets('').errors, []);
});

test('dump y parse son inversos', () => {
  const src = parsePresets(`presets:\n  texto:\n    - name: X\n      text: "(10''/20''x5 /3') x4"\n`).presets;
  const back = parsePresets(dumpPresets(src));
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.presets, src);
});

test('merge: el usuario gana por nombre', () => {
  const d = { series: [{ name: 'A', work: 1 }], repeater: [], texto: [] };
  const u = { series: [{ name: 'A', work: 2 }, { name: 'B', work: 3 }], repeater: [], texto: [] };
  const m = mergePresets(d, u);
  assert.equal(m.series.length, 2);
  assert.equal(m.series[0].work, 2);
  assert.equal(m.series[0].source, 'user');
  assert.equal(m.series[0].overrides, true);
});
