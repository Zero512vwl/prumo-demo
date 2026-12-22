'use strict';

const kinds = {
  prazo: ['Prazo', 'Prazos', 'calendar-clock', 'Cumprir', 'Cumprido'],
  processo: ['Processo', 'Processos', 'briefcase-business', 'Arquivar', 'Arquivado'],
  cliente: ['Cliente', 'Clientes', 'users-round', 'Arquivar', 'Arquivado'],
  intimacao: ['Intimação', 'Intimações', 'gavel', 'Marcar como lida', 'Lida'],
  audiencia: ['Audiência', 'Audiências', 'landmark', 'Concluir', 'Realizada'],
  tarefa: ['Tarefa', 'Tarefas', 'list-checks', 'Concluir', 'Concluída'],
  documento: ['Documento', 'Documentos', 'files'],
  financeiro: ['Lançamento', 'Financeiro', 'wallet', 'Dar baixa', 'Liquidado'],
  andamento: ['Movimentação','Movimentações','gavel'],
  peca: ['Peça','Peças','pencil'],
  contrato: ['Contrato','Contratos','files'],
  equipe: ['Integrante', 'Equipe', 'circle-user-round']
};
const schedule = ['prazo', 'audiencia', 'tarefa'];
const tracked = [...schedule, 'intimacao'];
const money = cents => (cents / 100).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
const sum = rows => rows.reduce((total, row) => total + (row.category === 'Despesa' ? -row.cents : row.cents), 0);
const pad = n => String(n).padStart(2, '0');
const toISO = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const asDate = day => new Date(day + 'T12:00:00');
const today = () => toISO(new Date());
const formatDay = (day, opts = {day: '2-digit', month: 'short'}) =>
  asDate(day).toLocaleDateString('pt-BR', opts).replaceAll('.', '').replace(/ de (?=[a-z]{3}$)/, ' ');
const fullDate = day => formatDay(day, {weekday:'long', day:'numeric', month:'long', year:'numeric'});
function offset(day, count) {
  const date = asDate(day);
  date.setDate(date.getDate() + count);
  return toISO(date);
}
const monday = day => offset(day, -((asDate(day).getDay() + 6) % 7));
const diff = day => Math.round((asDate(day) - asDate(today())) / 86400000);
const byDate = (a,b) => (a.date + (a.time || '23:59')).localeCompare(b.date + (b.time || '23:59'));
const qty = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;
const clean = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);

function demoData() {
  const on = n => offset(today(), n);
  const team = [
    {id:'me', checkedOn:today(), kind:'equipe', title:'Marina Costa', role:'Advogada', email:'marina@prumo.example'},
    {id:'joao', kind:'equipe', title:'João Mendes', role:'Advogado', email:'joao@prumo.example'},
    {id:'ana', kind:'equipe', title:'Ana Lopes', role:'Assistente', email:'ana@prumo.example'}
  ];
  const clients = ['Helena Ribeiro', 'Rafael Martins', 'Clara Almeida', 'Fernando Alves', 'Lucas Castro',
    'Sofia Teixeira', 'Eduardo Lima', 'Pedro Nunes', 'Laura Brandão', 'Alice Rosa', 'Hugo Rocha', 'Juliana Mota']
    .map((title, i) => ({
      kind:'cliente', id:'c'+i, title, date:on(-3 * i), owner:i % 4 === 3 ? 'joao' : 'me',
      email:clean(title.split(' ')[0]) + '@example.com', phone:'(11) 00000-00' + pad(i)
    }));
  const cases = ['Ação de indenização', 'Reclamação trabalhista', 'Revisão contratual', 'Inventário familiar',
    'Ação de cobrança', 'Guarda compartilhada', 'Rescisão contratual', 'Acordo extrajudicial']
    .map((title, i) => ({
      kind:'processo', id:'p'+i, client:'c'+i, title, owner:clients[i].owner,
      number:`00000${pad(i + 1)}-00.2099.8.26.0000`, court:'TJSP', date:on(-30-i)
    }));
  const events = [
    ['prazo','Protocolar contestação',-1,0],
    ['prazo','Apresentar recurso ordinário',0,1],
    ['prazo','Juntar documentos',0,2],
    ['prazo','Manifestação sobre cálculos',1,3],
    ['prazo','Revisar minuta de acordo',3,4],
    ['prazo','Apresentar contrarrazões',4,5],
    ['prazo','Preparar defesa',4,6],
    ['prazo','Recolher custas',6,7],
    ['prazo','Enviar petição inicial',-2,6,'',true],
    ['prazo','Anexar procuração',-3,7,'',true],
    ['audiencia','Audiência de conciliação',0,0,'09:30'],
    ['tarefa','Reunião com cliente',0,2,'14:00'],
    ['tarefa','Revisão de contrato',0,4,'16:30'],
    ['audiencia','Audiência de instrução',2,1,'11:00'],
    ['tarefa','Conferir documentos',4,3,'14:30'],
    ['intimacao','Publicação de despacho',0,5],
    ['intimacao','Juntada de manifestação',-1,7],
    ['intimacao','Designação de audiência',-2,0,'',true]
  ].map(([kind,title,delta,p,time,done],i) => ({
    kind, title, id:'e'+i, date:on(delta), process:'p'+p, owner:cases[p].owner, time, done,
    place:kind === 'audiencia' ? 'Fórum Central · Sala 3' : '',
    notes:kind === 'intimacao' ? 'Publicação fictícia para revisão. Confira o processo antes de cadastrar um prazo.' : ''
  }));
  const finances = [
    ['Honorários','Entrada contratual',350000,-5,0,true],
    ['Despesa','Custas processuais',45000,-3,1,true],
    ['Honorários','Parcela mensal',210000,2,2,false],
    ['Receita','Consultoria',85000,-2,4,true]
  ].map(([category,title,cents,delta,p,done],i) => ({
    id:'f'+i, kind:'financeiro', title, category, cents, date:on(delta), process:'p'+p, done
  }));
  return [
    ...team, ...clients, ...cases, ...events, ...finances,
    {id:'d0',kind:'documento',title:'Minuta de acordo',date:on(-1),process:'p2',notes:'Rascunho para conferência com a cliente. Definir as datas das parcelas.'},
    {id:'w0',kind:'mensagem',client:'c0',title:'Bom dia! Está confirmada a audiência de hoje?',date:today(),time:'08:00',incoming:true}
  ];
}

const officeMode = document.documentElement.dataset.mode==='office';
let office=null, selfId='me';
const canEdit = () => !officeMode || ['admin','editor'].includes(office?.role);
const isAdmin = () => office?.role==='admin';
const isAccount = id => office?.members.some(m=>m.id===id);
const canChange = row => canEdit() && !isAccount(row.id) && !(officeMode && row.kind==='equipe' && !isAdmin())
  && !['contrato','andamento'].includes(row.kind) && !row.contract && !row.externalId;
const storageKey = 'prumo.demo.v1';
let serialized, storageError = false;
function loadData() {
  try {
    serialized = localStorage.getItem(storageKey);
    if (!serialized) return demoData();
    const saved = JSON.parse(serialized);
    if (!Array.isArray(saved) || !saved.some(row => row.id === 'me' && row.kind === 'equipe') ||
      saved.some(row => typeof row.id !== 'string' || !/^[\w-]+$/.test(row.id) ||
        [row.process,row.client,row.owner,row.contract].some(ref=>ref && !/^[\w-]+$/.test(ref)) ||
        (row.kind!=='equipe' && (!/^\d{4}-\d\d-\d\d$/.test(row.date) || toISO(asDate(row.date))!==row.date)) || !(Object.hasOwn(kinds, row.kind) || row.kind === 'mensagem')
        || typeof row.title !== 'string')) throw Error();
    return saved;
  } catch {
    storageError = true;
    return demoData();
  }
}
let data = officeMode ? [] : loadData();
let trialPhones = null;
function save(next,reason='') {
  try {
    checkRelations(next);
    if (officeMode && !trialPhones) return saveOffice(next,reason);
    next=next.map(row=>{
      if (row.kind!=='prazo') return row;
      const old=get(row.id);
      return old===row?row:{...row,history:deadlineHistory(old,row,reason,get(selfId).title)};
    });
  } catch (error) { notify(error.message); return false; }
  if (trialPhones) {
    data = next;
    return true;
  }
  try {
    if (storageError || localStorage.getItem(storageKey) !== serialized) {
      notify('Dados locais indisponíveis ou alterados em outra aba. Recarregue antes de salvar.');
      return false;
    }
    const updated = JSON.stringify(next);
    localStorage.setItem(storageKey, updated);
    serialized = updated;
    data = next;
    return true;
  } catch {
    notify('Não foi possível salvar. Confira o espaço livre e as permissões do navegador.');
    return false;
  }
}

const get = id => data.find(row => row.id === id);
const all = kind => data.filter(row => row.kind === kind);
const clientOf = row => get(row.client || get(row.process)?.client);
const inScope = row => !mine || (row.owner || get(row.process)?.owner || selfId) === selfId;
const pending = types => data.filter(row => types.includes(row.kind) && !row.done && inScope(row)).sort(byDate);
const urgent = row => schedule.includes(row.kind) && diff(row.date) <= 1 && !row.done;
const attention = () => pending(tracked).filter(row =>
  row.date!==today() || !['audiencia','tarefa'].includes(row.kind));
const alerts = () => pending(tracked).filter(row => urgent(row) || row.kind === 'intimacao');
const avatar = name => name.split(/\s+/).slice(0,2).map(p => p[0]).join('').toUpperCase();
const match = (row, query) => clean([row.title,row.number,row.court,row.email,row.role,row.phone,row.notes,
  row.place,row.category,clientOf(row)?.title,get(row.process)?.title,get(row.process)?.number,get(row.owner)?.title]
  .join(' ')).includes(clean(query.trim()));
function rowStatus(row) {
  if (row.done) return [kinds[row.kind][4], 'green'];
  if (row.kind === 'intimacao') return ['Não lida','orange'];
  if (row.kind === 'processo' || row.kind === 'cliente') return ['Ativo','green'];
  if (!schedule.includes(row.kind) && row.kind!=='financeiro') return [];
  const n = diff(row.date);
  if (n < 0) return [qty(-n,'dia','dias') + ' em atraso', 'red'];
  if (n === 0) return ['Hoje','orange'];
  if (n === 1) return ['Amanhã','gold'];
  return [formatDay(row.date),''];
}
