import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const server = spawn(process.execPath, ['tools/test-leads-server.mjs'], { stdio: ['ignore', 'pipe', 'pipe'] });
const base = 'http://127.0.0.1:4175';
const fields = ['company', 'email', 'employees', 'name', 'operator', 'phone'];
const legacyPaths = ['/quiz-rede-aberta-ou-fechada/', '/ja-tenho-cartao/', '/contato/'];
let browser;

try {
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve);
    server.once('error', reject);
    server.once('exit', code => reject(new Error(`QA server exited: ${code}`)));
  });
  browser = await chromium.launch({
    headless: true,
    ...(process.env.QA_BROWSER_PATH ? { executablePath: process.env.QA_BROWSER_PATH } : {}),
  });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    const layer = window.dataLayer = [];
    const push = layer.push.bind(layer);
    layer.push = (...items) => {
      const events = JSON.parse(sessionStorage.getItem('qa:events') || '[]');
      events.push(...items.filter(item => item.event));
      sessionStorage.setItem('qa:events', JSON.stringify(events));
      return push(...items);
    };
  });

  const externalPosts = [];
  await context.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === base) return route.continue();
    if (request.method() === 'POST') externalPosts.push(url.href);
    return route.abort();
  });

  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const posts = [];
  page.on('request', request => {
    if (request.method() === 'POST') posts.push(request.url());
  });

  const dialog = page.locator('#consultoria-lead-dialog');
  const form = dialog.locator('[data-lead-form]');
  const field = name => form.locator('[name="' + name + '"]');
  const submit = form.locator('button[type=submit]');
  const choices = () => field('interests').evaluateAll(inputs => inputs.map(input => input.value));
  const verifyFields = async () => {
    await dialog.waitFor({ state: 'visible' });
    const required = await form.locator('.form-grid :is(input, select)').evaluateAll(controls =>
      controls.filter(control => control.required).map(control => control.name).sort());
    assert.deepEqual(required, fields);
    assert.equal(await form.locator('.form-grid :is(input, select, textarea)').count(), fields.length);
    assert.deepEqual(await field('operator').locator('option:not([value=""])').allTextContents(), ['Sim', 'Não']);
    assert.equal(await page.locator('.wizard-form, .wizard-result, [data-wizard]').count(), 0);
  };

  await page.setViewportSize({ width: 1440, height: 900 });
  const homeUrl = base + '/?utm_source=qa&utm_medium=test&utm_campaign=gate';
  await page.goto(homeUrl);
  const homeCta = page.locator('a[data-placement=hero]').first();
  assert.equal(await dialog.count(), 0);
  await homeCta.focus();
  await page.keyboard.press('Enter');
  await verifyFields();
  assert.equal(page.url(), homeUrl);
  const interests = await choices();
  assert.ok(interests.length >= 2);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await homeCta.evaluate(link => document.activeElement === link));

  await homeCta.click();
  const syntheticEmail = 'consultoriavr.qa.smoke@gmail.com';
  await field('name').fill('Teste local');
  await field('company').fill('Empresa fictícia QA');
  await field('email').fill(syntheticEmail);
  await field('phone').fill('11999991234');
  await field('employees').selectOption({ index: 2 });
  await field('operator').selectOption({ label: 'Sim' });
  await field('consent').check();
  await submit.click();
  assert.equal(posts.length, 0, 'At least one interest is required');
  assert.ok(await field('interests').first().evaluate(input => input.validity.customError));
  await field('interests').nth(0).check();
  await field('interests').nth(1).check();
  await field('phone').fill('123');
  await submit.click();
  assert.equal(posts.length, 0, 'Invalid phone must block submission');
  await field('phone').fill('11999991234');

  await context.request.get(base + '/__test__/fail-next');
  await submit.click();
  await page.waitForFunction(() => document.querySelector('.form-note').textContent.includes('Seus dados foram mantidos'));
  assert.equal(posts.length, 1);
  const failed = JSON.parse((await (await context.request.get(base + '/__test__/last')).json()).body);
  assert.equal(await field('email').inputValue(), syntheticEmail);
  assert.ok(await field('interests').nth(0).isChecked());
  assert.ok(await field('interests').nth(1).isChecked());
  assert.equal(await page.evaluate(() => window.dataLayer.filter(item => item.event === 'generate_lead').length), 0);

  await submit.click();
  await page.waitForURL('**/obrigado/');
  await page.getByText('Solicitação recebida', { exact: true }).waitFor();
  assert.deepEqual(posts, [base + '/__test__/submit', base + '/__test__/submit']);
  const successful = JSON.parse((await (await context.request.get(base + '/__test__/last')).json()).body);
  assert.deepEqual(successful, failed, 'Retry must preserve the complete payload and submission ID');
  assert.match(successful.submissionId, /^[0-9a-f-]{36}$/i);
  assert.equal(successful.formId, 'diagnostico_consultoria_vr');
  for (const name of fields) assert.ok(successful.fields[name], 'Missing submitted field: ' + name);
  assert.equal(successful.fields.email, syntheticEmail);
  assert.equal(successful.fields.operator, 'Sim');
  assert.deepEqual(successful.fields.interests, interests.slice(0, 2));
  assert.equal(successful.fields.page_path, '/');
  assert.equal(successful.fields.utm_campaign, 'gate');

  const events = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qa:events') || '[]'));
  assert.equal(events.filter(item => item.event === 'generate_lead').length, 1);
  assert.equal(events.filter(item => item.event === 'thank_you_view').length, 1);
  const storage = await page.evaluate(() => JSON.stringify(Object.entries(sessionStorage)));
  for (const value of [syntheticEmail, 'Teste local', '11999991234']) assert.ok(!storage.includes(value));
  console.log('Home popup, required fields, safe retry, confirmation and analytics passed.');

  await page.setViewportSize({ width: 390, height: 844 });
  const operatorUrl = base + '/operadoras/flash-beneficios/';
  await page.goto(operatorUrl);
  const operatorCta = page.locator('.operator-fit-actions .operator-page__button').first();
  await operatorCta.click();
  await verifyFields();
  assert.equal(page.url(), operatorUrl);
  assert.deepEqual(await choices(), interests);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const bounds = await dialog.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390);
  await dialog.getByRole('button', { name: 'Fechar formulário' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await operatorCta.evaluate(link => document.activeElement === link));

  for (const path of legacyPaths) {
    await page.goto(base + path);
    await verifyFields();
    assert.equal(page.url(), base + path);
    assert.deepEqual(await choices(), interests);
  }
  assert.equal(posts.length, 2, 'Opening the form must not submit it');
  assert.deepEqual(externalPosts, []);
  assert.deepEqual(errors, []);
  console.log('Mobile operator popup and legacy routes passed. No real leads sent.');
} finally {
  await browser?.close();
  server.kill();
}
