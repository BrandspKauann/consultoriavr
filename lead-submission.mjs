const HUB_ENDPOINT = 'https://gestao-sites-two.vercel.app/api/leads/formspree/consultoria-rh';

const FORM_IDS = {
  'diagnostic-form': 'diagnostico_consultoria_vr',
  'contact-form': 'contato_consultoria_vr',
};

export function createLeadSender(formId, request = fetch) {
  const hubFormId = FORM_IDS[formId];
  if (!hubFormId) throw new Error('Formulário de lead desconhecido');
  let attempt;

  return async (formData) => {
    const fields = Object.create(null);
    for (const [name, value] of formData) {
      if (typeof value !== 'string') throw new Error('Arquivo não aceito neste formulário');
      if (!(name in fields)) fields[name] = value;
      else if (Array.isArray(fields[name])) fields[name].push(value);
      else fields[name] = [fields[name], value];
    }

    const signature = JSON.stringify(fields);
    if (attempt?.signature !== signature) {
      attempt = { signature, id: crypto.randomUUID() };
    }

    const response = await request(HUB_ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ formId: hubFormId, submissionId: attempt.id, fields }),
    });
    if (!response.ok || (await response.json().catch(() => null))?.accepted !== true) {
      throw new Error('Envio não confirmado no Hub');
    }
    attempt = undefined;
  };
}
