import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const source = html.slice(html.indexOf('const pensionSalaryTable2026 ='), html.indexOf('/* === 敏感資料儲存功能 === */'));
const { table, compute } = vm.runInNewContext(`${source}\n({ table: pensionSalaryTable2026, compute: computePensionContribution });`);
// Official BLI snapshot, downloaded 2026-10-07 from dataset 6274:
// https://apiservice.mol.gov.tw/OdService/download/A17000000J-020031-8So
const official = JSON.parse(fs.readFileSync(new URL('./fixtures/pension-2026-official.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
assert.equal(official.length, 62);
assert(official.every(row => row['生效日'] === '1150101'));
assert.deepEqual(Array.from(table), official.map(row => Number(row['月提繳工資金額/月提繳執行業務所得金額'])));

for (let index = 0; index < table.length; index++) {
  const upper = table[index];
  const lower = index === 0 ? 1 : table[index - 1] + 1;
  assert.equal(compute(lower, 6).salary, upper, `lower boundary ${lower}`);
  assert.equal(compute(upper, 6).salary, upper, `upper boundary ${upper}`);
  assert.equal(compute(1, 6, upper).salary, upper, 'declared bracket must take priority');
}
assert.equal(compute(43468, 6).amount, 2634);
assert.equal(compute(43468, 6, 60800).amount, 3648);
assert.equal(compute(43468, 6, 60800).estimated, false);
assert.equal(compute(43468, 6).estimated, true);
assert.equal(compute(60000, 6).amount, 3648);
assert.equal(compute(60801, 6).amount, 3828);
assert.equal(compute(69198, 6).amount, 4188);
assert.equal(compute(200000, 6).amount, 9000);
assert.equal(compute(60800, 0).amount, 0);
assert.equal(compute(60800, 5.5).amount, 3344);
assert.equal(compute(1500, 0.1).amount, 2, '1.5 must round up');
for (const rate of [-1, 6.1, 0.01, NaN, Infinity]) {
  assert.throws(() => compute(60800, rate), /自提比例/);
}
for (const salary of [0, -1, 60000, 61000, 150001, NaN, Infinity]) {
  assert.throws(() => compute(43468, 6, salary), /月提繳工資/);
}
for (const wage of [0, -1, NaN, Infinity]) {
  assert.throws(() => compute(wage, 6), /月工資/);
}
// Parse every inline script, so an isolated helper pass cannot hide syntax errors.
for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  if (match[1].trim()) new vm.Script(match[1]);
}
console.log('Pension verified: 62 official grades, 124 boundaries, declared wages, rounding and invalid inputs.');
