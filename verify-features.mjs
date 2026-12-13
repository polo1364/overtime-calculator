/**
 * 直接執行 index.html 內的純函式，檢查保險級距、區間切換與備份／歷史的資料驗證。
 * 執行: node verify-features.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');

// 取出具名函式的完整原始碼（以大括號配對找結尾）。
function extractFunction(name) {
  const start = html.indexOf(`function ${name}(`);
  assert(start !== -1, `找不到函式 ${name}`);
  let depth = 0;
  for (let i = html.indexOf('{', html.indexOf(')', start)); i < html.length; i += 1) {
    if (html[i] === '{') depth += 1;
    if (html[i] === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error(`函式 ${name} 不完整`);
}

const insuranceSource = html.slice(html.indexOf('const insuranceTable = ['), html.indexOf('const pensionSalaryTable2026 ='));
const constLine = name => {
  const match = html.match(new RegExp(`const ${name} = .*;`));
  assert(match, `找不到常數 ${name}`);
  return match[0];
};
const sandbox = vm.runInNewContext(`
  ${insuranceSource}
  ${constLine('ISO_DATE_PATTERN')}
  ${extractFunction('shiftIsoMonth')}
  ${extractFunction('formatDateForInput')}
  ${extractFunction('parseLocalDate')}
  ${extractFunction('isRealIsoDate')}
  ${extractFunction('isValidHours')}
  ${extractFunction('isValidHistoryEntry')}
  ${html.slice(html.indexOf('const pensionSalaryTable2026 ='), html.indexOf('/* === 敏感資料儲存功能 === */')).split('// 月提繳工資下拉選單')[0]}
  ({ pensionSalaryTable2026, pensionSalaryTable2027, getPensionSalaryTable, computePensionContribution, insuranceTable, insuranceTable2027, getInsuranceRow, shiftIsoMonth, isRealIsoDate, isValidHours, isValidHistoryEntry });
`);
const { insuranceTable, insuranceTable2027, getInsuranceRow, shiftIsoMonth, isRealIsoDate, isValidHours, isValidHistoryEntry } = sandbox;

// --- 保險級距：對照官方分擔金額 ---
const pick = (table, key) => Array.from(table, row => row[key]);
assert.deepEqual(pick(insuranceTable, 'salary').slice(0, 11),
  [29500, 30300, 31800, 33300, 34800, 36300, 38200, 40100, 42000, 43900, 45800], '2026 勞保 11 級');
assert.deepEqual(pick(insuranceTable, 'labor').slice(0, 11),
  [738, 758, 795, 833, 870, 908, 955, 1002, 1050, 1098, 1145], '2026 勞保自付額');
assert.deepEqual(pick(insuranceTable2027, 'salary').slice(0, 10),
  [30900, 31800, 33300, 34800, 36300, 38200, 40100, 42000, 43900, 45800], '2027 勞保 10 級');
assert.deepEqual(pick(insuranceTable2027, 'labor').slice(0, 10),
  [804, 827, 866, 905, 944, 993, 1042, 1092, 1142, 1191], '2027 勞保自付額');
assert.deepEqual(pick(insuranceTable2027, 'health').slice(0, 10),
  [479, 493, 516, 540, 563, 592, 622, 651, 681, 710], '健保自付額');
for (const [table, cap] of [[insuranceTable, 1145], [insuranceTable2027, 1191]]) {
  for (const row of table) {
    if (row.salary > 45800) assert.equal(row.labor, cap, `勞保超過 45,800 元不再增加（${row.salary}）`);
  }
  for (let i = 1; i < table.length; i += 1) assert(table[i].salary > table[i - 1].salary, '級距必須遞增');
  assert.equal(table.at(-1).salary, 150000);
}
assert.equal(insuranceTable.find(row => row.salary === 48200).health, 748);
assert.equal(insuranceTable.find(row => row.salary === 87600).health, 1359);

// --- 查表：依結算區間結束日選年度 ---
assert.equal(getInsuranceRow(43468, '2026-11-20').labor, 1098, '2026 年 43,900 級');
assert.equal(getInsuranceRow(43468, '2027-01-20').labor, 1142, '2027 年 43,900 級');
assert.equal(getInsuranceRow(20000, '2026-12-20').salary, 29500, '低於最低級以第 1 級計');
assert.equal(getInsuranceRow(20000, '2027-01-01').salary, 30900);
assert.equal(getInsuranceRow(30000, '2026-12-31').salary, 30300);
assert.equal(getInsuranceRow(30000, '2027-01-20').salary, 30900);
assert.equal(getInsuranceRow(60000, '2026-05-20').labor, 1145, '高薪勞保封頂');
assert.equal(getInsuranceRow(60000, '2026-05-20').health, 943);
assert.equal(getInsuranceRow(999999, '2026-05-20').salary, 150000, '超過表尾用最後一級');
assert.equal(getInsuranceRow(43468, '').labor, 1098, '沒有日期時用 2026 年表');
assert.equal(getInsuranceRow(43468, undefined).labor, 1098);

// --- 勞退分級表：2027 年只把第 26 級 30,300 改為 30,900 ---
const { pensionSalaryTable2026, pensionSalaryTable2027, getPensionSalaryTable, computePensionContribution } = sandbox;
assert.equal(pensionSalaryTable2027.length, 62);
assert.equal(pensionSalaryTable2027[25], 30900);
assert.equal(pensionSalaryTable2026[25], 30300);
assert.deepEqual(Array.from(pensionSalaryTable2027).filter((value, i) => value !== pensionSalaryTable2026[i]), [30900]);
assert.equal(getPensionSalaryTable('2026-12-20'), pensionSalaryTable2026);
assert.equal(getPensionSalaryTable('2027-01-20'), pensionSalaryTable2027);
assert.equal(getPensionSalaryTable(''), pensionSalaryTable2026);
const t27 = getPensionSalaryTable('2027-01-20');
assert.equal(computePensionContribution(30500, 6, null, t27).salary, 30900, '2027：29,501～30,900 落在 30,900 級');
assert.equal(computePensionContribution(30500, 6).salary, 31800, '2026：30,301 以上落在 31,800 級');
assert.equal(computePensionContribution(30901, 6, null, t27).salary, 31800);
assert.equal(computePensionContribution(1, 6, 30900, t27).amount, 1854);
assert.throws(() => computePensionContribution(1, 6, 30300, t27), /月提繳工資/, '2027 年沒有 30,300 級');
assert.throws(() => computePensionContribution(1, 6, 30900), /月提繳工資/, '2026 年沒有 30,900 級');
assert.equal(computePensionContribution(43468, 6, null, t27).amount, 2634, '其餘級距不變');

// --- 上一期／下一期 ---
assert.equal(shiftIsoMonth('2026-10-21', 1), '2026-11-21');
assert.equal(shiftIsoMonth('2026-11-20', 1), '2026-12-20');
assert.equal(shiftIsoMonth('2026-12-21', 1), '2027-01-21', '跨年往後');
assert.equal(shiftIsoMonth('2027-01-20', -1), '2026-12-20', '跨年往前');
assert.equal(shiftIsoMonth('2026-01-21', -1), '2025-12-21');
assert.equal(shiftIsoMonth('2026-01-31', 1), '2026-02-28', '月底不存在時退到月底');
assert.equal(shiftIsoMonth('2028-01-31', 1), '2028-02-29', '閏年');
assert.equal(shiftIsoMonth('2026-03-15', -14), '2025-01-15');
assert.equal(shiftIsoMonth('', 1), '');
assert.equal(shiftIsoMonth('not-a-date', 1), '');

// --- 備份與歷史的資料驗證 ---
assert.equal(isRealIsoDate('2026-02-28'), true);
assert.equal(isRealIsoDate('2026-02-30'), false, '不存在的日期');
assert.equal(isRealIsoDate('2026-2-3'), false);
assert.equal(isRealIsoDate(20260228), false);
assert.equal(isValidHours(0.5), true);
assert.equal(isValidHours(24), true);
assert.equal(isValidHours(0), false);
assert.equal(isValidHours(-1), false);
assert.equal(isValidHours(25), false);
assert.equal(isValidHours('8'), false);
assert.equal(isValidHours(NaN), false);
const entry = { start: '2026-10-21', end: '2026-11-20', net: 45025, add: 3214, ded: 1989, hours: 13, savedAt: '2026-12-13T00:00:00.000Z' };
assert.equal(isValidHistoryEntry(entry), true);
assert.equal(isValidHistoryEntry({ ...entry, net: '45025' }), false);
assert.equal(isValidHistoryEntry({ ...entry, start: '<img>' }), false);
assert.equal(isValidHistoryEntry(null), false);

// --- 介面約定：新功能的掛點必須存在 ---
for (const needle of [
  'id="resultStaleNote"', 'onclick="shiftPeriod(-1)"', 'onclick="shiftPeriod(1)"', 'onclick="goToCurrentPeriod()"',
  "const SENSITIVE_KEYS = ['baseSalary', 'extraPay', 'pensionRate', 'dependents', 'pensionSalary'];",
  '<meta name="theme-color" content="#ffd84e">',
]) assert(html.includes(needle), `index.html 缺少：${needle}`);
assert(!/\bconfirm\(/.test(html), '不應再使用瀏覽器內建的 confirm()');

console.log('verify-features: PASS');
