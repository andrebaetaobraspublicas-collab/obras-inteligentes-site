const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '../credito-iva-sinapi/index.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
for (const script of scripts.slice(1)) new vm.Script(script[2]);
const context = vm.createContext({ console });
for (const script of scripts.slice(1, 4)) vm.runInContext(script[2], context);
const model = context.MOTOR;
const db = model.carregar(JSON.parse(scripts[0][2]));
const plain = value => JSON.parse(JSON.stringify(value));
const defaults = model.cfgInicial(db.uf);
const expectedCbs = [0.9, 10.4, 10.4, 10.5, 10.5, 10.5, 10.5, 10.5];
const expectedIbs = [0.1, 0.1, 0.1, 1.95, 3.9, 5.85, 7.8, 19.5];
assert.deepEqual(plain(defaults.cbs), expectedCbs);
assert.deepEqual(plain(defaults.ibs), expectedIbs);
assert(!html.includes('redutorGovernamental'));
assert(!html.includes('Redutor de compras governamentais'));

const old = plain(defaults);
delete old.taxDefaultsVersion;
old.cbs = [0.9, 11.2, 11.2, 11.3, 11.3, 11.3, 11.3, 11.3];
old.ibs = [0.1, 0.1, 0.1, 1.87, 3.74, 5.61, 7.48, 18.7];
old.icms.SP = 17;
const migrated = model.validarCfg(old, db.uf);
assert.deepEqual(plain(migrated.cbs), expectedCbs);
assert.deepEqual(plain(migrated.ibs), expectedIbs);
assert.equal(migrated.icms.SP, 17);
assert.deepEqual(plain(migrated.resid), plain(defaults.resid));
assert.deepEqual(plain(migrated.combustiveis), plain(defaults.combustiveis));

old.cbs[1] = 12;
old.ibs[4] = 4;
const custom = model.validarCfg(old, db.uf);
assert.equal(custom.cbs[1], 12);
assert.equal(custom.ibs[4], 4);
const current = plain(defaults);
current.cbs[1] = 11.2;
assert.equal(model.validarCfg(current, db.uf).cbs[1], 11.2);
assert.deepEqual(plain(model.validarCfg(plain(migrated), db.uf).cbs), expectedCbs);

const results = context.TESTES.executar();
assert.deepEqual(plain(results.filter(result => !result.ok)), []);
console.log('PASS: 2026-2033 rates, migration, custom values and ' + results.length + ' built-in checks.');
