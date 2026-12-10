const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../precoiva-pro/index.html'), 'utf8');
for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  new vm.Script(match[1]);
}
for (const prefix of ['', 'cv-', 'ar-']) {
  for (const [field, value] of Object.entries({ cbs: '10,4', ibs: '0,1', red: '39,7' })) {
    assert(html.includes('id="' + prefix + field + '" inputmode="decimal" autocomplete="off" value="' + value + '"'));
  }
}
assert(html.includes("$('cbs').value = '10,4'"));
assert(html.includes("$('red').value = '39,7'"));

function harness(prefix, saved) {
  const upper = prefix.toUpperCase();
  const fields = {};
  const records = new Map(saved ? [['study', JSON.stringify(saved)]] : []);
  const context = vm.createContext({
    $: id => fields[id] ||= { value: '' },
    pn: value => Number(String(value).replace(',', '.')),
    localStorage: {
      getItem: key => records.get(key) ?? null,
      setItem: (key, value) => records.set(key, value),
    },
    arGet: key => fields['ar-' + key].value,
    arSet: (key, value) => { (fields['ar-' + key] ||= {}).value = value; },
  });
  const def = html.match(new RegExp('const ' + upper + '_DEF = [^\n]+'))[0];
  const functions = ['Load', 'Save'].map(suffix => {
    const name = prefix + suffix;
    return html.match(new RegExp('function ' + name + '\\(\\)\\{[\\s\\S]*?\\n\\}'))[0];
  }).join('\n');
  vm.runInContext(def + '\n' +
    'const ' + upper + '_KEY = "study";\n' +
    'const ' + upper + '_FIELDS = Object.keys(' + upper + '_DEF);\n' +
    'const ' + upper + '_EX = []; let ' + prefix + 'Rows = [];\n' +
    functions + '\n' + prefix + 'Load();', context);
  return { context, fields, records };
}

for (const [prefix, oldVersion, newVersion] of [['cv', 1, 2], ['ar', 2, 3]]) {
  for (const saved of [
    null,
    { defaultsVersion: oldVersion, params: { cbs: '11,2', red: '44,2' }, rows: [{ item: 'keep' }] },
  ]) {
    const { fields, records } = harness(prefix, saved);
    assert.equal(fields[prefix + '-cbs'].value, '10,4');
    assert.equal(fields[prefix + '-ibs'].value, '0,1');
    assert.equal(fields[prefix + '-red'].value, '39,7');
    const persisted = JSON.parse(records.get('study'));
    assert.equal(persisted.defaultsVersion, newVersion);
    if (saved) assert.deepEqual(persisted.rows, saved.rows);
  }
  for (const params of [
    { cbs: '12', ibs: '0,2', red: '25' },
  ]) {
    const { fields } = harness(prefix, { defaultsVersion: oldVersion, params });
    for (const [key, value] of Object.entries(params)) assert.equal(fields[prefix + '-' + key].value, value);
  }
  const current = harness(prefix, { defaultsVersion: newVersion, params: { cbs: '11,2', red: '44,2' } });
  assert.equal(current.fields[prefix + '-cbs'].value, '11,2');
  assert.equal(current.fields[prefix + '-red'].value, '44,2');
}
console.log('PASS: three-tab defaults, examples, migration, saved rows and custom rates.');
