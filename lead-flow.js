import { contactForm } from './lead-form.mjs?v=popup-v2';
import { CAMPAIGN_KEYS, createLeadSender, deliveryContext } from './lead-submission.mjs?v=validacao-v1';
import './site-motion.js';

const track = (event, parameters = {}) => {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...parameters });
  window.gtag?.('event', event, { ...parameters, send_to: 'G-FM1ZJGL2RN' });
};
const read = key => { try { return JSON.parse(sessionStorage.getItem(`vr:${key}`) || 'null'); } catch { return null; } };
const write = (key, value) => { try { sessionStorage.setItem(`vr:${key}`, JSON.stringify(value)); } catch { /* Storage is optional. */ } };
const fresh = key => { const value = read(key); return value?.expires > Date.now() ? value : null; };
const remember = (key, value) => write(key, { ...value, expires: Date.now() + 30 * 60 * 1000 });
const pathname = path => path.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
const contactPaths = new Set(['/contato/', '/quiz-rede-aberta-ou-fechada/', '/ja-tenho-cartao/']);

const search = new URLSearchParams(location.search);
const campaign = Object.fromEntries(CAMPAIGN_KEYS.map(key => [key, search.get(key)]));
const currentContext = deliveryContext(location, document.referrer, campaign);
const currentCampaign = Object.fromEntries(CAMPAIGN_KEYS.filter(key => currentContext[key]).map(key => [key, currentContext[key]]));
if (Object.keys(currentCampaign).length) remember('campaign', currentCampaign);
if (currentContext.referrer_domain) remember('referrer', { domain: currentContext.referrer_domain });

function setupForm(form) {
  const sendLead = createLeadSender(form.id);
  const field = name => form.elements.namedItem(name);
  const phone = field('phone');
  const interests = [...form.querySelectorAll('[name=interests]')];
  const status = form.querySelector('.form-note');
  const updateInterests = () => {
    interests[0].setCustomValidity(interests.some(input => input.checked) ? '' : 'Selecione pelo menos uma solução.');
  };
  interests.forEach(input => input.addEventListener('change', updateInterests));
  phone.addEventListener('input', () => phone.setCustomValidity(''));
  form.addEventListener('focusin', () => track('contact_form_start', { form_id: form.id }), { once: true });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('[type=submit]');
    if (button.disabled) return;
    const value = phone.value.trim();
    const digits = value.replace(/\D/g, '');
    const national = digits.length >= 12 && digits.startsWith('55') ? digits.slice(2) : digits;
    phone.setCustomValidity(/^\+?[\d ()-]+$/.test(value) && /^\d{10,11}$/.test(national) ? '' : 'Informe um telefone válido com DDD.');
    updateInterests();
    if (!form.reportValidity()) return;

    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Enviando…';
    form.setAttribute('aria-busy', 'true');
    status.textContent = 'Enviando sua solicitação…';
    try {
      const priorReferrer = fresh('referrer')?.domain;
      await sendLead(new FormData(form), deliveryContext(location, priorReferrer ? `https://${priorReferrer}` : document.referrer, fresh('campaign') || {}));
      globalThis.dispatchEvent?.(new CustomEvent('hirayama:receipt', { detail: 'ok' }));
      const metadata = { form_id: form.id, solution_kind: field('solution_kind').value, employee_range: field('employees').value, operator: field('operator').value };
      track('contact_submit', metadata);
      track('generate_lead', metadata);
      write('submitted', { at: Date.now(), metadata });
      form.reset();
      location.assign('/obrigado/');
    } catch (error) {
      globalThis.dispatchEvent?.(new CustomEvent('hirayama:receipt', { detail: 'error' }));
      status.textContent = ['incomplete_consultoria_vr', 'incomplete_diagnostic'].includes(error?.cause)
        ? 'Confira os dados de contato e da empresa e marque pelo menos uma solução antes de reenviar.'
        : 'Não foi possível confirmar o envio. Seus dados foram mantidos. Tente novamente.';
      track('contact_submit_error', { form_id: form.id });
    } finally {
      button.disabled = false;
      button.textContent = label;
      form.removeAttribute('aria-busy');
    }
  });
}

let dialog;
let opener;
const pageForm = document.querySelector('[data-lead-form]');
const pageButton = document.querySelector('.contact-page a[href="#diagnostico"]');

function showContact(trigger, id) {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'consultoria-lead-dialog';
    dialog.setAttribute('aria-labelledby', 'consultoria-lead-title');
    dialog.innerHTML = '<header class="lead-dialog-header"><h2 id="consultoria-lead-title">Solicitar análise de benefícios</h2><button type="button" class="lead-dialog-close" aria-label="Fechar formulário">×</button></header>';
    if (pageForm) dialog.append(pageForm);
    else dialog.insertAdjacentHTML('beforeend', contactForm(id));
    document.body.append(dialog);
    setupForm(dialog.querySelector('[data-lead-form]'));
    dialog.querySelector('.lead-dialog-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => (opener || pageButton)?.focus({ preventScroll: true }));
  }
  opener = trigger;
  if (!dialog.open) dialog.showModal();
}

if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function') {
  for (const link of document.querySelectorAll('a[href]')) {
    const url = new URL(link.href, location.href);
    if (url.origin === location.origin && (contactPaths.has(pathname(url.pathname)) || url.hash === '#diagnostico')) {
      link.setAttribute('aria-haspopup', 'dialog');
    }
  }
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    const path = pathname(url.pathname);
    if (url.origin !== location.origin || (!contactPaths.has(path) && url.hash !== '#diagnostico')) return;
    event.preventDefault();
    track('contact_cta_click', { placement: link.dataset.placement || 'page' });
    showContact(link, path === '/contato/' ? 'contact-form' : 'diagnostic-form');
  });
  if (pageForm || location.hash === '#diagnostico') showContact(null, 'diagnostic-form');
} else if (pageForm) {
  setupForm(pageForm);
}

if (document.querySelector('[data-thank-you]')) {
  const submission = read('submitted');
  if (submission?.at > Date.now() - 10 * 60 * 1000 && !submission.measured) {
    track('thank_you_view', { form_id: submission.metadata.form_id });
    write('submitted', { ...submission, measured: true });
  }
  document.querySelector('[data-whatsapp-after-submit]')?.addEventListener('click', () => track('whatsapp_after_submit'));
}
