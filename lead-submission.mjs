const HUB_ENDPOINT = 'https://gestao-sites-two.vercel.app/api/leads/forms/consultoria-rh';

const FORM_IDS = {
  'diagnostic-form': 'diagnostico_consultoria_vr',
  'contact-form': 'contato_consultoria_vr',
};

export const CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

export function deliveryContext(location, referrer, campaign = {}) {
  const context = {};
  if (location?.pathname.startsWith('/')) context.page_path = location.pathname.slice(0, 500);
  try {
    const address = new URL(referrer);
    if ((address.protocol === 'https:' || address.protocol === 'http:') && address.hostname !== location?.hostname) {
      context.referrer_domain = address.hostname;
    }
  } catch {
    // A direct visit has no referring URL.
  }
  for (const key of CAMPAIGN_KEYS) {
    if (typeof campaign[key] === 'string' && /^[a-zA-Z0-9_ .-]{1,120}$/.test(campaign[key])) {
      context[key] = campaign[key];
    }
  }
  return context;
}

export function createLeadSender(formId, request = fetch) {
  const hubFormId = FORM_IDS[formId];
  if (!hubFormId) throw new Error('Formulário de lead desconhecido');
  let attempt;

  return async (formData, context = {}) => {
    const fields = Object.create(null);
    for (const [name, value] of formData) {
      if (typeof value !== 'string') throw new Error('Arquivo não aceito neste formulário');
      if (!(name in fields)) fields[name] = value;
      else if (Array.isArray(fields[name])) fields[name].push(value);
      else fields[name] = [fields[name], value];
    }

    Object.assign(fields, context);
    const signature = JSON.stringify(fields);
    if (attempt?.signature !== signature) {
      attempt = { signature, id: crypto.randomUUID() };
    }

    const response = await request(HUB_ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ formId: hubFormId, submissionId: attempt.id, fields }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.accepted !== true) {
      throw new Error('Envio não confirmado', { cause: result?.error });
    }
    attempt = undefined;
  };
}
