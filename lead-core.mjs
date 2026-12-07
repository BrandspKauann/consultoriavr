export const OPERATORS = ['VR', 'Pluxee', 'Flash', 'Caju', 'iFood Benefícios', 'ValeCard', 'Alelo', 'Ticket', 'Outra', 'Não temos'];
export const VOLUMES = ['Até 50', '51 a 200', '201 a 1.000', 'Mais de 1.000'];
export const PRIORITIES = ['Rede e aceitação', 'Rotina do RH', 'Custos e condições', 'Implantação ou troca'];
export const INTERESTS = ['VR e VA', 'Multibenefícios', 'Despesas', 'Frota', 'Outros'];
export const ROLES = ['RH', 'Financeiro', 'Diretoria ou sócio', 'Outro'];

const personalDomains = new Set(['gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.com.br', 'outlook.com', 'outlook.com.br', 'live.com', 'live.com.br', 'msn.com', 'yahoo.com', 'yahoo.com.br', 'ymail.com', 'icloud.com', 'me.com', 'aol.com', 'uol.com.br', 'bol.com.br', 'terra.com.br', 'proton.me', 'protonmail.com', 'mail.com']);

export function validCorporateEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !personalDomains.has(email.split('@')[1]);
}

export function validCnpj(value) {
  const cnpj = String(value || '').toUpperCase().replace(/[.\/\-\s]/g, '');
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  // Receita's alphanumeric format retains ASCII-48 values and the two numeric check digits.
  const digit = (base) => {
    let weight = 2;
    let sum = 0;
    for (let i = base.length - 1; i >= 0; i--) {
      sum += (base.charCodeAt(i) - 48) * weight;
      weight = weight === 9 ? 2 : weight + 1;
    }
    const remainder = sum % 11;
    return String(remainder < 2 ? 0 : 11 - remainder);
  };
  return digit(cnpj.slice(0, 12)) === cnpj[12] && digit(cnpj.slice(0, 13)) === cnpj[13];
}

export function maskCnpj(value) {
  const raw = String(value).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);
  return raw.replace(/^(.{2})(.)/, '$1.$2').replace(/^(.{2})\.(.{3})(.)/, '$1.$2.$3').replace(/^(.{2})\.(.{3})\.(.{3})(.)/, '$1.$2.$3/$4').replace(/^(.*\/.{4})(.)/, '$1-$2');
}

export function validPhone(value) {
  const phone = String(value || '').replace(/\D/g, '');
  const codes = ['11','12','13','14','15','16','17','18','19','21','22','24','27','28','31','32','33','34','35','37','38','41','42','43','44','45','46','47','48','49','51','53','54','55','61','62','63','64','65','66','67','68','69','71','73','74','75','77','79','81','82','83','84','85','86','87','88','89','91','92','93','94','95','96','97','98','99'];
  return /^\d{2}9\d{8}$/.test(phone) && codes.includes(phone.slice(0, 2));
}

const question = (id, title, options, hint = '') => ({ id, title, options: options.map(([label, points = 0, network = '']) => ({ label, points, network })), hint });

export const diagnosticQuestions = [
  question('acceptance', 'O cartão funciona onde o time precisa usar?', [['Sim, quase sempre'], ['Há recusas em alguns locais', 1], ['Há recusas frequentes ou falta de rede', 1]]),
  question('operations', 'Como estão o suporte e a rotina do RH?', [['Suporte resolve e a rotina é simples'], ['O suporte demora ou a rotina dá trabalho', 1], ['O suporte e a rotina precisam melhorar', 1]]),
  question('renewal', 'Como está o contrato atual?', [['Os custos estão claros e a revisão está planejada'], ['Precisamos conferir custos ou serviços incluídos', 1], ['A renovação está próxima ou a data é incerta', 1]])
];

export const quizQuestions = [
  question('geography', 'Onde a equipe trabalha e usa o benefício?', [['Em uma região, com locais de uso conhecidos', 2, 'closed'], ['Em várias cidades ou regiões', 2, 'open'], ['Há equipes concentradas e equipes espalhadas']]),
  question('stores', 'Onde o cartão precisa funcionar no dia a dia?', [['Em mercados e restaurantes já definidos', 1, 'closed'], ['Em uma variedade de comércios e restaurantes', 1, 'open'], ['Nos dois tipos de estabelecimento']]),
  question('policy', 'O que a empresa prioriza nos benefícios?', [['VA e VR com uma rede conhecida', 1, 'closed'], ['Mais liberdade de escolha ou outras categorias', 1, 'open'], ['Equilibrar rede, flexibilidade e custos']])
];

function selected(questions, answers) {
  return questions.map(q => q.options[answers[q.id]]);
}

export function diagnosticResult(answers) {
  const options = selected(diagnosticQuestions, answers);
  if (options.some(x => !x)) return null;
  const score = options.reduce((sum, x) => sum + x.points, 0);
  const category = score === 0 ? 'Bem servida' : score < 3 ? 'Pontos para ajustar' : 'Vale comparar o mercado';
  const reasons = [];
  if (answers.acceptance > 0) reasons.push('Confira a aceitação nos estabelecimentos usados pelo time, por cidade e turno.');
  if (answers.operations > 0) reasons.push('Meça o tempo de resolução de chamados e as horas que o RH gasta em tarefas manuais.');
  if (answers.renewal > 0) reasons.push('Confira a data de renovação, os custos e os serviços incluídos no contrato antes de negociar.');
  if (!reasons.length) reasons.push('Seu relato indica uma operação organizada. Manter a solução atual pode fazer sentido, com revisão periódica de rede, suporte e contrato.');
  return { score, category, reasons };
}

export function quizResult(answers) {
  const options = selected(quizQuestions, answers);
  if (options.some(x => !x)) return null;
  const open = options.filter(x => x.network === 'open').reduce((s, x) => s + x.points, 0);
  const closed = options.filter(x => x.network === 'closed').reduce((s, x) => s + x.points, 0);
  const difference = open - closed;
  const category = difference >= 2 ? 'Rede aberta' : difference <= -2 ? 'Rede fechada' : 'Modelo híbrido';
  const explanations = {
    'Rede aberta': 'Seu perfil dá mais peso à dispersão geográfica e à variedade de estabelecimentos. Vale investigar cartões com aceitação por bandeira, sempre testando a categoria do saldo e os locais de uso.',
    'Rede fechada': 'Seu perfil dá mais peso a uma rede credenciada e a uma rotina já previsível. Vale conferir cobertura local, suporte e condições do produto, sem presumir que toda rede credenciada atende ao seu time.',
    'Modelo híbrido': 'As respostas equilibram prioridades diferentes. Compare soluções credenciadas e por bandeira com a mesma amostra de estabelecimentos, regras de uso e necessidades do RH.'
  };
  const priorities = {
    'Rede aberta': [
      'Compare a aceitação em diferentes cidades e nos locais realmente usados pelo time, não apenas a presença de uma bandeira.',
      'Confira quais categorias de compra podem utilizar cada saldo e como o colaborador consulta essas regras.',
      'Teste atendimento, pedidos e relatórios com o RH antes de ampliar as modalidades contratadas.'
    ],
    'Rede fechada': [
      'Valide a rede credenciada do produto exato em supermercados e restaurantes relevantes para cada unidade e turno.',
      'Compare alimentação e refeição separadamente, considerando onde as pessoas compram alimentos e fazem suas refeições.',
      'Documente prazos de crédito, reposição de cartão e atendimento para manter a operação previsível.'
    ],
    'Modelo híbrido': [
      'Separe os públicos da empresa: escritório, campo, unidades regionais e trabalho remoto podem exigir critérios diferentes.',
      'Compare credenciamento e bandeira com os mesmos locais de uso, valores e regras de categoria.',
      'Confira se uma única modalidade atende a todos ou se combinar soluções merece entrar na análise.'
    ]
  };
  return { open, closed, category, explanation: explanations[category], priorities: priorities[category] };
}

export function answerLabels(questions, answers) {
  return Object.fromEntries(questions.map(q => [q.title, q.options[answers[q.id]]?.label || '']));
}
