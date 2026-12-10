const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '../ivaeq-pro-servicos/index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
for (const script of scripts) {
  if (!script[1].includes('application/octet-stream')) new vm.Script(script[2]);
}
const ctx = vm.createContext({ console });
for (const i of [2, 3, 4]) vm.runInContext(scripts[i][2], ctx);
const engine = ctx.ServicesEngine;
const plain = value => JSON.parse(JSON.stringify(value));
const cbs = [0.9, 10.4, 10.4, 10.5, 10.5, 10.5, 10.5, 10.5];
const ibs = [0.1, 0.1, 0.1, 1.95, 3.9, 5.85, 7.8, 19.5];
const iva = [1, 10.5, 10.5, 12.45, 14.4, 16.35, 18.3, 30];
const defaults = engine.annualDefaults();
engine.YEARS.forEach((y, i) => {
  assert.equal(defaults[y].cbs, cbs[i]);
  assert.equal(defaults[y].ibs, ibs[i]);
  assert.equal(defaults[y].iva, iva[i]);
  assert.equal(defaults[y].f, 50);
});
const exampleLine = html.match(/^const EXAMPLE43=(.+);$/m)[1];
const example = JSON.parse(exampleLine);
const originalServices = JSON.stringify(example.services);
const originalPolicy = JSON.stringify(example.equipmentPolicy);
engine.migrateTaxDefaults(example);
engine.YEARS.forEach((y, i) => {
  assert.equal(example.years[y].ibs, ibs[i]);
  assert.equal(example.years[y].cbs, cbs[i]);
  assert.equal(example.years[y].iva, iva[i]);
});
assert.equal(JSON.stringify(example.services), originalServices);
assert.equal(JSON.stringify(example.equipmentPolicy), originalPolicy);
const once = JSON.stringify(example);
engine.migrateTaxDefaults(example);
assert.equal(JSON.stringify(example), once);
const noSplit = JSON.parse(exampleLine);
for (const s of Object.values(noSplit.years)) { delete s.ibs; delete s.cbs; s.f = 42; }
engine.migrateTaxDefaults(noSplit);
engine.YEARS.forEach((y, i) => {
  assert.equal(noSplit.years[y].iva, iva[i]);
  assert.equal(noSplit.years[y].cbs, cbs[i]);
  assert.equal(noSplit.years[y].f, 42);
});
const custom = JSON.parse(exampleLine);
Object.assign(custom.years[2027], { iva: 15, ibs: 1, cbs: 14 });
Object.assign(custom.years[2028], { iva: 8.8, ibs: 0.2, cbs: 8.6 });
engine.migrateTaxDefaults(custom);
assert.deepEqual(plain(custom.years[2027]), {
  ...JSON.parse(exampleLine).years[2027], iva: 15, ibs: 1, cbs: 14,
});
assert.equal(custom.years[2028].cbs, 8.6);
const current = { taxDefaultsVersion: 1, years: { 2027: { iva: 8.8 } } };
engine.migrateTaxDefaults(current);
assert.equal(current.years[2027].iva, 8.8);
assert(html.includes('E.migrateTaxDefaults(pr);'));
assert(html.includes('migrateTaxDefaults(p);for(const y of YEARS)'));
console.log('PASS: 2026-2033 defaults and totals, example, migration, custom rates and unchanged quantities/policies.');
