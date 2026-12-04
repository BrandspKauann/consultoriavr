import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLeadSender } from '../lead-submission.mjs';

test('encaminha todas as opções e confirma apenas o aceite do Hub', async () => {
  const ids = [];
  const send = createLeadSender('diagnostic-form', async (url, init) => {
    assert.match(url, /\/api\/leads\/formspree\/consultoria-rh$/);
    const payload = JSON.parse(init.body);
    assert.equal(payload.formId, 'diagnostico_consultoria_vr');
    assert.deepEqual(payload.fields.interests, ['vale-alimentação', 'despesas']);
    ids.push(payload.submissionId);
    return Response.json({ accepted: ids.length > 1 });
  });
  const data = new FormData();
  data.append('interests', 'vale-alimentação');
  data.append('interests', 'despesas');
  await assert.rejects(send(data));
  await send(data);
  await send(data);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2]);
});
