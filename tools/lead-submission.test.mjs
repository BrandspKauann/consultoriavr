import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLeadSender, deliveryContext } from '../lead-submission.mjs';

test('encaminha todas as opções e confirma apenas o aceite do Hub', async () => {
  const ids = [];
  const send = createLeadSender('diagnostic-form', async (url, init) => {
    assert.match(url, /\/api\/leads\/forms\/consultoria-rh$/);
    const payload = JSON.parse(init.body);
    assert.equal(payload.formId, 'diagnostico_consultoria_vr');
    assert.deepEqual(payload.fields.interests, ['vale-alimentação', 'despesas']);
    assert.equal(payload.fields.page_path, '/contato/');
    ids.push(payload.submissionId);
    return Response.json({ accepted: ids.length > 1 });
  });
  const data = new FormData();
  data.append('interests', 'vale-alimentação');
  data.append('interests', 'despesas');
  const context = { page_path: '/contato/' };
  await assert.rejects(send(data, context));
  await send(data, context);
  await send(data, context);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2]);
});

test('guarda a página, só o domínio de referência e UTMs reconhecidas', () => {
  const result = deliveryContext(new URL('https://www.consultoriavr.com.br/contato/?private=1'),
    'https://search.example/resultado?texto=privado',
    { utm_source: 'google', utm_term: 'cartao vr', utm_content: 'botao', email: 'privado' });
  assert.deepEqual(result, {
    page_path: '/contato/', referrer_domain: 'search.example',
    utm_source: 'google', utm_term: 'cartao vr', utm_content: 'botao',
  });
});
