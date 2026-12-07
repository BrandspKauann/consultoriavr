import { VOLUMES, INTERESTS } from './lead-core.mjs';

const options = values => ['<option value="">Selecione</option>', ...values.map(value => `<option>${value}</option>`)].join('');

export function contactForm(id = 'contact-form') {
  const formId = id === 'diagnostic-form' ? 'diagnostico_consultoria_vr' : 'contato_consultoria_vr';
  return `<form id="${id}" class="qualified-form vr-contact-form" data-lead-form action="https://gestao-sites-two.vercel.app/api/leads/forms/consultoria-rh?formId=${formId}" method="POST">
    <div class="form-grid">
      <label>Nome<input name="name" autocomplete="name" maxlength="120" required autofocus></label>
      <label>Empresa<input name="company" autocomplete="organization" maxlength="160" required></label>
      <label>E-mail<input name="email" type="email" autocomplete="email" placeholder="nome@exemplo.com" maxlength="160" required></label>
      <label>Telefone com DDD<input name="phone" type="tel" autocomplete="tel" placeholder="(11) 99999-9999" maxlength="24" required></label>
      <label>Número de funcionários<select name="employees" required>${options(VOLUMES)}</select></label>
      <label>Já tem operadora?<select name="operator" required>${options(['Sim', 'Não'])}</select></label>
    </div>
    <fieldset class="interest-fields"><legend>Soluções de interesse <small>Selecione pelo menos uma</small></legend>
      ${INTERESTS.map(value => `<label><input type="checkbox" name="interests" value="${value}"> ${value}</label>`).join('')}
    </fieldset>
    <label class="consent"><input type="checkbox" name="consent" value="Autorizo o contato para análise de benefícios e li a política de privacidade" checked required><span>Autorizo o contato da Hirayama sobre minha solicitação. <a href="/politica-de-privacidade/">Política de privacidade</a>.</span></label>
    <input type="hidden" name="solution_kind" value="Cartões e benefícios">
    <label class="form-honeypot" aria-hidden="true">Não preencha<input name="_gotcha" tabindex="-1" autocomplete="off"></label>
    <button class="button vr-contact-submit" type="submit">Solicitar análise</button>
    <p class="form-note" role="status" aria-live="polite"></p>
  </form>`;
}
