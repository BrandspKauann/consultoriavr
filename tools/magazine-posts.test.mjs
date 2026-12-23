import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = (name) => readFile(new URL('../' + name, import.meta.url), 'utf8');
const features = JSON.parse(await read('content/magazine-posts.json'));
const library = await read('conteudo/index.html');
const sitemap = await read('sitemap.xml');
const now = new Date(process.env.BUILD_NOW || Date.now());

for (const feature of features) {
  test('Magazine story, sources, related links and dates — ' + feature.slug, async () => {
    const path = '/conteudo/' + feature.slug + '/';
    const canonical = 'https://www.consultoriavr.com.br' + path;
    const published = feature.status === 'published' && new Date(feature.publishAt) <= now;
    assert.equal(library.includes('href="' + path + '"'), published);
    assert.equal(sitemap.includes('<loc>' + canonical + '</loc>'), published);
    if (!published) return;
    const page = await read(path.slice(1) + 'index.html');
    assert.equal(page.match(/<h1>/g)?.length, 1);
    assert.ok(page.includes('<title>' + feature.seoTitle + '</title>'));
    assert.ok(page.includes('rel="canonical" href="' + canonical + '"'));
    assert.ok(page.includes('alt="' + feature.imageAlt + '"'));
    assert.equal(page.match(/<mark>/g)?.length, feature.sections.length);
    assert.equal(page.match(/<th scope="row">/g)?.length, feature.sections[1].table.rows.length);
    assert.ok(page.includes('href="' + feature.cta.href + '"'));
    for (const {url} of [...feature.sources, ...feature.related]) {
      assert.ok(page.includes('href="' + url + '"'), url);
      if (url.startsWith('/')) await read(url.slice(1) + 'index.html');
    }
    const entities = [...page.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
    const article = entities.map(match => JSON.parse(match[1])).find(entry => entry['@type'] === 'BlogPosting');
    assert.equal(article.headline, feature.title);
    assert.equal(article.mainEntityOfPage, canonical);
    assert.equal(article.datePublished, feature.publishAt);
    assert.deepEqual(article.citation, feature.sources.map(source => source.url));
    const record = sitemap.split('<url>').find(entry => entry.includes('<loc>' + canonical + '</loc>'));
    assert.ok(record.includes('<lastmod>' + (feature.updatedAt || feature.publishAt).slice(0,10) + '</lastmod>'));
  });
}
