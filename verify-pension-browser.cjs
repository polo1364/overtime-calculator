// Run with Playwright available on NODE_PATH. Tests use an isolated browser profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = __dirname;
const server = http.createServer((request, response) => {
  let file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (file !== root && !file.startsWith(root + path.sep)) {
    response.writeHead(403).end();
    return;
  }
  if (file === root) file = path.join(root, 'index.html');
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
  try {
    response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    response.end(fs.readFileSync(file));
  } catch {
    response.writeHead(404).end();
  }
});

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    for (const [name, viewport] of [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]]) {
      const page = await browser.newPage({ viewport, serviceWorkers: 'block' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.getByRole('button', { name: '我瞭解了' }).click();
      await page.waitForFunction(() => document.getElementById('popupModal').getAttribute('aria-hidden') === 'true');
      assert.equal(await page.locator('#pensionSalary option').count(), 63);
      assert.equal(await page.locator('#pensionSalary option[value="60800"]').textContent(), '60,800 元');
      assert.equal(await page.locator('#pensionSalary option[value="61000"]').count(), 0);
      await page.locator('#baseSalary').fill('39668');
      await page.locator('#pensionRate').fill('6');
      const calculate = () => page.getByRole('button', { name: '立即計算薪資' }).click();
      await calculate();
      assert.equal(await page.locator('#dedPension').textContent(), '2,634', JSON.stringify({ errors, text: await page.locator('body').innerText() }));
      assert.match(await page.locator('#pensionCalculation').textContent(), /固定月薪估算/);
      const labor = await page.locator('#dedLabor').textContent();
      const health = await page.locator('#dedHealthP').textContent();
      await page.locator('#pensionSalary').selectOption('60800');
      await calculate();
      assert.equal(await page.locator('#dedPension').textContent(), '3,648');
      assert.equal(await page.locator('#dedLabor').textContent(), labor);
      assert.equal(await page.locator('#dedHealthP').textContent(), health);
      assert.match(await page.locator('#pensionCalculation').textContent(), /60,800 × 6%/);
      await page.locator('#leavePersonal').fill('8');
      await calculate();
      assert.equal(await page.locator('#dedPension').textContent(), '3,648');
      await page.locator('#pensionSalary').selectOption('');
      await calculate();
      assert.equal(await page.locator('#dedPension').textContent(), '2,634', 'leave must not lower the pension estimate');
      await page.locator('#leavePersonal').fill('0');
      // Tampered options must still be rejected by the calculation guard.
      await page.locator('#pensionSalary').evaluate(select => select.add(new Option('無效級距', '61000')));
      await page.locator('#pensionSalary').selectOption('61000');
      await calculate();
      assert.equal(await page.locator('#pensionSalary').getAttribute('aria-invalid'), 'true');
      assert.equal(await page.locator('#resultArea').isVisible(), false);
      await page.locator('#pensionSalary option[value="61000"]').evaluate(option => option.remove());
      await page.locator('#pensionSalary').selectOption('60800');
      await page.locator('#pensionRate').fill('6.1');
      await calculate();
      assert.equal(await page.locator('#pensionRate').getAttribute('aria-invalid'), 'true');
      await page.locator('#pensionRate').fill('5.5');
      await calculate();
      assert.equal(await page.locator('#dedPension').textContent(), '3,344');
      await page.locator('#pensionRate').fill('6');
      await calculate();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false, 'horizontal overflow');
      await page.locator('#pensionSalary').scrollIntoViewIfNeeded();
      const screenshot = path.join(os.tmpdir(), `overtime-pension-${name}.png`);
      await page.screenshot({ path: screenshot });
      assert.deepEqual(errors, []);
      console.log(`${name}: pension estimate, declared wage, leave, validation, rounding, unchanged insurance and layout passed. Screenshot: ${screenshot}`);
      await page.close();
    }
  } finally {
    await browser?.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
