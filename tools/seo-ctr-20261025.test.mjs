import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('commercial operator SEO reflects the decisions of an employer', async () => {
  for (const slug of ['vr-beneficios', 'caju-beneficios']) {
    const html = await fs.readFile(new URL(`../operadoras/${slug}/index.html`, import.meta.url), 'utf8');
    assert.equal((html.match(/<title>/g) || []).length, 1);
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    assert.match(html, /compare antes de contratar|comparar na proposta/);
    assert.match(html, /rel="canonical"/);
    assert.doesNotMatch(html, /economia garantida/);
  }
  const flash = await fs.readFile(new URL('../operadoras/flash-beneficios/index.html', import.meta.url), 'utf8');
  assert.match(flash, /<title>Flash Benefícios vale a pena\? Compare antes de contratar<\/title>/);
  assert.match(flash, /<h1>Flash Benefícios vale a pena para sua empresa\?<\/h1>/);
  const ticket = await fs.readFile(new URL('../operadoras/ticket-beneficios/index.html', import.meta.url), 'utf8');
  assert.match(ticket, /<h1>Qual cartão Ticket contratar para a empresa\?<\/h1>/);
  for (const html of [flash, ticket]) {
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
    const page = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
    assert.match(description, /empresa/);
    assert.equal(page.name, title);
    assert.equal(page.description, description);
    assert.ok(html.includes(`property="og:title" content="${title}"`));
    assert.ok(html.includes(`name="twitter:description" content="${description}"`));
  }
});

test('the two comparison guides answer different questions and have accessible tables', async () => {
  const guides = ['comparativo-vr-flash-caju-pluxee', 'comparar-vr-flash-caju-ifood-valecard-pluxee'];
  const [shifts, offers] = await Promise.all(guides.map(async slug => {
    const html = await fs.readFile(new URL(`../conteudo/${slug}/index.html`, import.meta.url), 'utf8');
    const article = html.split('<footer')[0];
    const tables = [...article.matchAll(/<table>([\s\S]*?)<\/table>/g)];
    assert.equal(tables.length, 2);
    for (const [, table] of tables) {
      assert.match(table, /<caption id="[^"]+">[^<]+<\/caption>/);
      assert.match(table, /<th scope="col">/);
      assert.match(table, /<th scope="row">/);
    }
    return article;
  }));
  assert.doesNotMatch(shifts, /iFood|ValeCard|Ticket/i);
  assert.match(shifts, /<h1>[^<]*turno/);
  assert.match(offers, /VR, Flash, Caju, iFood Benefícios, ValeCard e Pluxee/);
  assert.match(offers, /<h1>[^<]*6 cartões/);
  const paragraphs = html => [...html.matchAll(/<p\b[^>]*>(.*?)<\/p>/g)].map(m => m[1]).filter(p => p.length > 45);
  const other = new Set(paragraphs(offers));
  assert.deepEqual(paragraphs(shifts).filter(p => other.has(p)), []);
});
