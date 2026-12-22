'use strict';

let page = 'painel', mine = false, week = monday(today()), selected = today();
let query = '', filter = '', chatId = '', agendaKind = '';
const icon = (name, size=19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const ib = (action, name, label, extra='') =>
  `<button type="button" class="icon-btn ${extra}" data-do="${action}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name)}</button>`;
const btn = (action, text, name='', extra='') =>
  `<button type="button" class="btn ${extra}" data-do="${action}">${name ? icon(name,17) : ''}${esc(text)}</button>`;
const tag = (label, tone='') => `<span class="tag ${tone}">${esc(label)}</span>`;
const logo = '<div class="brand"><img src="prumo.svg" alt="" width="38" height="38">Prumo</div>';
const themeBtn = () => document.documentElement.dataset.theme === 'dark'
  ? ib('theme','sun','Ativar tema claro') : ib('theme','moon','Ativar tema escuro');
const empty = text => `<div class="empty">${icon('inbox',26)}${esc(text)}</div>`;
const options = (list, value) => list.map(([id,title]) =>
  `<option value="${esc(id)}" ${id===value?'selected':''}>${esc(title)}</option>`).join('');
const pageTitle = (title, hint, actions='') => `<div class="page-title"><div><h1>${esc(title)}</h1>
  <p>${esc(hint)}</p></div><div class="actions">${actions}</div></div>`;
const newButton = kind => !canEdit() || (kind==='equipe' && officeMode && !isAdmin()) ? '' : btn('new:'+kind, ({
  prazo:'Novo prazo',processo:'Novo processo',cliente:'Novo cliente',intimacao:'Nova intimação',
  peca:'Nova peça',contrato:'Novo contrato',equipe:'Novo integrante',financeiro:'Novo lançamento',documento:'Novo documento',
  tarefa:'Nova tarefa',audiencia:'Nova audiência'
})[kind] || 'Novo', 'plus','primary');
const demoEmail = 'marina@prumo.example', demoPassword = 'prumo-demo';

function loginView(register=false) {
  const creating=officeMode && register;
  return `<main class="login">
    <header class="identity">${logo}<span>Gestão jurídica</span></header>
    <section class="login-side">
      <form id="login" class="login-form" autocomplete="off">
        <div class="welcome"><h1>Boas-vindas</h1>${themeBtn()}</div>
        <p>${creating?'Crie o primeiro acesso do seu escritório local.':'Entre para acompanhar seu escritório.'}</p>
        ${creating?'<label>Escritório<input name="office" required maxlength="100"></label><label>Seu nome<input name="name" required maxlength="100"></label>':''}
        <label for="email">E-mail</label>
        <div class="input-wrap">${icon('mail')}<input type="email" name="email" id="email" value="${officeMode?'':demoEmail}" required autocomplete="${officeMode?'username':'off'}"></div>
        <label for="password">Senha</label>
        <div class="input-wrap">${icon('lock-keyhole')}<input type="password" id="password" name="password" value="${officeMode?'':demoPassword}" required ${officeMode?'minlength="12" maxlength="256"':''} autocomplete="${officeMode?(creating?'new-password':'current-password'):'off'}">
          ${ib('reveal','eye','Mostrar senha')}</div>
        <div id="login-error" role="alert"></div>
        <button class="btn primary login-go">${creating?'Criar escritório':'Entrar no painel'} ${icon('arrow-right',20)}</button>
        ${officeMode?`<div class="demo-note">${icon('lock-keyhole',20)}<div><strong>Acesso local · testes</strong>
          <p>${creating?'Use uma senha exclusiva com pelo menos 12 caracteres.':'Banco separado da demonstração. Use dados fictícios.'}</p>
          ${btn(creating?'signin':'register',creating?'Já tenho uma conta':'Criar escritório','','link')}
          ${creating?'':' · <a class="btn link" href="/demo">Ver demonstração</a>'}</div></div>`:
        `<div class="demo-note">${icon('flask-conical',21)}<div><strong>Modo demonstração</strong>
          <p>Os dados de acesso já estão preenchidos. Use apenas informações fictícias.</p></div></div>`}
      </form>
    </section>
  </main>`;
}

const navGroups = {
  Principal: [
    ['painel','Painel','layout-dashboard'], ['prazo','Prazos','calendar-clock'],
    ['processo','Processos','briefcase-business'], ['intimacao','Intimações','gavel'],
    ['agenda','Agenda e tarefas','calendar-days'], ['cliente','Clientes','users-round']
  ],
  Escritório: [
    ['documento','Documentos','files'], ['peca','Peças','pencil'], ['financeiro','Financeiro','wallet'],
    ['equipe','Equipe','circle-user-round'], ['relatorios','Relatórios','chart-no-axes-combined']
  ],
  Ferramentas: [['whatsapp','WhatsApp','message-circle'], ['assistente','Assistente IA','sparkles']]
};
const navLinks = Object.values(navGroups).flat();
function shell() {
  const me = get(selfId);
  const counts = {prazo: pending(['prazo']).length, intimacao: pending(['intimacao']).length};
  return `<div class="workspace">
    <div class="veil" data-do="close-menu"></div>
    <aside id="sidebar" aria-label="Menu principal">
      <div class="side-top">${logo}${ib('close-menu','x','Fechar menu','mobile')}</div>
      <nav>${Object.entries(navGroups).map(([heading,items]) => `<h2>${heading}</h2>${items.map(([key,label,name]) =>
        `<a href="#${key}" ${page===key?'aria-current="page"':''}>${icon(name)}${label}
        ${counts[key]?`<b>${counts[key]}</b>`:''}</a>`).join('')}`).join('')}</nav>
      <div class="side-bottom">${btn('settings','Configurações','settings','plain')}${btn('logout','Sair da conta','log-out','plain')}</div>
    </aside>
    <div class="work">
      <header class="topbar">
        <div class="bar-inner">
          ${logo}
          <nav aria-label="Atalhos">${navGroups.Principal.map(([key,label]) =>
            `<a href="#${key}" ${page===key?'aria-current="page"':''}>${key==='agenda'?'Agenda':label}</a>`).join('')}</nav>
          <button data-do="menu" class="more" aria-label="Mais opções e todos os módulos">${icon('menu')}<span>Mais</span></button>
          <span class="demo-tag">${officeMode?(canEdit()?'Local':'Leitura'):'Demo'}</span>
          ${ib('search','search','Buscar no escritório (Ctrl K)')}
          ${themeBtn()}${ib('alerts','bell','Notificações',alerts().length?'has-alert':'')}
          <button class="profile" data-do="settings" title="Perfil e configurações">
            <span class="avatar">${esc(avatar(me.title))}</span><span class="sr">${esc(me.title)} · Perfil e configurações</span></button>
        </div>
      </header>
      ${trialPhones?`<div class="trial-banner"><strong>Teste temporário</strong> Ao sair ou recarregar, as alterações serão descartadas.
        ${btn('end-trial','Encerrar teste','x')}</div>`:''}
      <main id="main">${storageError?'<p role="alert">Armazenamento indisponível. Alterações não poderão ser salvas.</p>':''}${currentView()}</main>
    </div></div>`;
}

function currentView() {
  switch (page) {
    case 'painel': return dashboard();
    case 'agenda': return calendar();
    case 'relatorios': return reports();
    case 'whatsapp': return chat();
    case 'assistente': return assistant();
    default: return listView();
  }
}

function itemSubtitle(row) {
  const details = {
    cliente:[row.email,row.phone], equipe:[row.role,row.email], processo:[clientOf(row)?.title,row.number],
    financeiro:[row.category,clientOf(row)?.title], documento:[row.filename, get(row.process)?.title]
  };
  const items = details[row.kind] || [clientOf(row)?.title, get(row.process)?.number || row.place || get(row.owner)?.title];
  return items.filter(Boolean).join(' · ') || kinds[row.kind][0];
}
function rowView(row, detailed=false) {
  const [kind,,name,action] = kinds[row.kind];
  const [state,tone] = rowStatus(row);
  const due = tracked.includes(row.kind) || row.kind==='financeiro';
  return `<div class="record">
    <button data-do="open:${row.id}" class="record-main">
      <span class="kind-icon ${row.kind}">${icon(name,18)}</span>
      <span class="record-text"><strong>${esc(row.title)}</strong><small>${esc(itemSubtitle(row))}</small></span>
      ${['financeiro','contrato'].includes(row.kind)?`<b class="amount">${money(sum([row]))}</b>`:''}
      ${detailed && row.date?`<span class="row-date">${esc(formatDay(row.date,{day:'2-digit',month:'2-digit',year:'numeric'}))} ${esc(row.time)}</span>`:''}
      ${state?tag(state,tone):''}
    </button>
    ${canEdit() && action && due && !row.done ? ib('toggle:'+row.id,'check',action+' · '+row.title,'quick-check') : ib('open:'+row.id,'chevron-right','Abrir '+kind)}
  </div>`;
}
const rowsView = (rows, detailed=false, message='Nenhum item encontrado.') =>
  rows.map(row => rowView(row,detailed)).join('') || empty(message);

function metric(action,title,name,count) {
  return `<button class="metric" data-do="${action}">${icon(name,18)}${title}<b>${count}</b>${icon('chevron-right',15)}</button>`;
}

function dashboard() {
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const deadlines = pending(['prazo']);
  const priority = pending(schedule).filter(urgent);
  const clients = all('cliente').filter(row => !row.done && inScope(row));
  const cases = all('processo').filter(row => !row.done && inScope(row));
  const due = deadlines.filter(r=>diff(r.date)===0).length;
  const commitments = pending(['audiencia','tarefa']).filter(row => row.date===today());
  const actions = `<div class="segment">
    <button data-do="scope:all" aria-pressed="${!mine}">Escritório</button>
    <button data-do="scope:mine" aria-pressed="${mine}">Meus itens</button></div>${newButton('')}`;
  const summary = `<section class="overview">
    <button class="metric lead" data-do="list:prazo">
      <span>Prazos abertos ${icon('arrow-up-right',20)}</span>
      <b>${deadlines.length}</b><span>${qty(due,'vence hoje','vencem hoje')}</span>
    </button>
    <div class="numbers">
      ${metric('urgent','Urgências','alarm-clock',priority.length)}
      ${metric('list:processo','Processos ativos','briefcase-business',cases.length)}
      ${metric('list:cliente','Clientes ativos','users-round',clients.length)}
    </div>
    <div id="week">${weekChart()}</div>
  </section>`;
  return `${pageTitle(greet+', '+get(selfId).title.split(' ')[0],fullDate(today()),actions)}
    ${summary}
    <div class="dashboard">
      <div class="stack">
        <section class="panel queue"><div class="panel-title"><h2>Prioridades</h2>${btn('queue','Ver tudo','arrow-right','link reverse')}</div>
          ${rowsView(attention().slice(0,5),false,'Tudo em dia.')}</section>
      </div>
      <div class="stack">
        <section class="panel schedule"><div class="panel-title"><h2>Agenda de hoje</h2>${canEdit()?ib('new:agenda','plus','Novo compromisso','outlined'):''}</div>
          ${commitments.map(row=>`<button data-do="open:${row.id}" class="appointment">
            <time>${esc(row.time || 'Dia todo')}</time><span class="stripe ${row.kind}"><strong>${esc(row.title)}</strong>
            <small>${esc(clientOf(row)?.title || row.place || kinds[row.kind][0])}</small></span></button>`).join('') || empty('Sem compromissos pendentes hoje.')}
          ${btn('today','Abrir agenda','arrow-right','link reverse')}</section>
        <section class="panel helper"><div class="panel-title"><h2>${icon('sparkles',21)} Assistente Prumo</h2></div>
          <p>Confira os prazos e compromissos que pedem atenção hoje.</p>${btn('summary','Resumir meu dia','arrow-right','reverse')}</section>
      </div>
    </div>`;
}

function weekChart() {
  const days = Array.from({length:7},(_,i) => offset(week,i));
  const open = pending(['prazo']);
  const counts = days.map(day => open.filter(row=>row.date===day).length);
  const peak = Math.max(2,...counts);
  const total = counts.reduce((sum,n)=>sum+n,0);
  const period = formatDay(week)+(days[0].slice(0,4)!==today().slice(0,4)?' '+week.slice(0,4):'')+' – '+formatDay(days[6]);
  return `<div class="panel-title"><div><h2>Prazos da semana</h2><small>${qty(total,'prazo em aberto','prazos em aberto')}</small></div>
    <div class="period">${ib('week:-7','chevron-left','Semana anterior')}
      <button data-do="week:0" title="Voltar à semana atual">${period}</button>
      ${ib('week:7','chevron-right','Próxima semana')}</div></div>
    <div class="bars">${days.map((day,i)=>`<button data-do="day:${day}" class="bar ${day===today()?'current':''} ${counts[i]?'':'zero'}"
      title="${fullDate(day)}, ${qty(counts[i],'prazo aberto','prazos abertos')}">
      <b aria-hidden="true">${counts[i] || ''}</b><i style="height:${counts[i] ? 80*counts[i]/peak : 5}px"></i>
      <span>${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i]} ${day.slice(-2)}</span><span class="sr">, ${qty(counts[i],'prazo aberto','prazos abertos')}</span></button>`).join('')}</div>`;
}

const pageDescriptions = {
  prazo:'Organize os vencimentos e registre o cumprimento dos prazos.',
  processo:'Consulte os processos e seus registros vinculados.',
  cliente:'Gerencie os contatos do escritório.',
  peca:'Crie uma minuta, revise o texto e exporte para Word ou PDF.',
  intimacao:officeMode?'Registros manuais. Nenhum tribunal é consultado.':'Simulação local de uma publicação por dia de acesso. Nenhum tribunal é consultado.',
  documento:'Guarde apenas arquivos fictícios.',
  financeiro:'Acompanhe honorários, receitas e despesas.',
  equipe:'Cadastre responsáveis para distribuir as atividades do escritório.'
};
function filteredRows() {
  let rows = all(page).filter(row=>inScope(row) && match(row,query));
  if (filter==='open') rows = rows.filter(r=>!r.done);
  else if (filter==='done') rows = rows.filter(r=>r.done);
  else if (filter==='late') rows = rows.filter(r=>!r.done && diff(r.date)<0);
  else if (filter) rows = rows.filter(r=>r.category===filter);
  if (page==='prazo' || page==='financeiro') rows.sort((a,b)=>Number(!!a.done)-Number(!!b.done) || byDate(a,b));
  if (page==='intimacao') rows.sort((a,b)=>byDate(b,a));
  return rowsView(rows,true);
}
function listView() {
  const items = [['','Todos']];
  if (kinds[page][3]) items.push(['open',({processo:'Ativos',cliente:'Ativos',intimacao:'Não lidas'})[page] || 'Em aberto'],
    ['done',({processo:'Arquivados',cliente:'Arquivados',intimacao:'Lidas',financeiro:'Liquidados'})[page] || 'Cumpridos']);
  if (['prazo','financeiro'].includes(page)) items.push(['late','Em atraso']);
  if (page==='financeiro') items.push(...['Honorários','Receita','Despesa'].map(n=>[n,n]));
  const actions = (page==='financeiro'?btn('contracts','Contratos','files')+newButton('contrato'):'')
    +(page==='equipe' && isAdmin()?btn('accounts','Acessos','lock-keyhole'):'')
    +(page==='intimacao' && !officeMode?btn('simulate','Simular publicação','refresh-cw'):'') + newButton(page);
  return `${pageTitle(kinds[page][1],pageDescriptions[page],actions)}
    ${page==='financeiro'?financeSummary():''}
    <section class="panel"><div class="toolbar">
      <div class="input-wrap">${icon('search')}<input type="search" id="filter-search" placeholder="Buscar em ${kinds[page][1].toLowerCase()}" aria-label="Filtrar registros" value="${esc(query)}"></div>
      ${items.length>1?`<select id="filter-state" aria-label="Filtrar por situação">${options(items,filter)}</select>`:''}
      ${['cliente','processo','intimacao','prazo','financeiro'].includes(page)?`<label class="checkbox"><input type="checkbox" id="mine" ${mine?'checked':''}>Meus itens</label>`:''}</div>
      <div id="results">${filteredRows()}</div></section>`;
}
function financeSummary() {
  const entries = all('financeiro').filter(inScope);
  const paid = entries.filter(row=>row.done);
  const pending = entries.filter(row=>!row.done);
  return `<div class="totals">${[['Saldo realizado',sum(paid)],['A receber',sum(pending.filter(r=>r.category!=='Despesa'))],
    ['A pagar',-sum(pending.filter(r=>r.category==='Despesa'))]].map(([label,value])=>
    `<div class="panel"><small>${label}</small><b>${money(value || 0)}</b></div>`).join('')}</div>`;
}

function calendar() {
  const first = selected.slice(0,8) + '01';
  const start = monday(first);
  const rows = data.filter(r=>schedule.includes(r.kind) && inScope(r) && (!agendaKind || r.kind===agendaKind)).sort(byDate);
  const hasSix = offset(start,35).slice(0,7)===first.slice(0,7);
  return `${pageTitle('Agenda e tarefas',mine?'Somente meus prazos e compromissos.':'Prazos, audiências e compromissos do escritório.',newButton('agenda'))}
  <div class="calendar-grid">
    <section class="panel"><div class="panel-title">
      <h2 class="capitalize">${formatDay(first,{month:'long',year:'numeric'})}</h2>
      <div class="actions">${ib('month:-1','chevron-left','Mês anterior')+btn('today','Hoje')+ib('month:1','chevron-right','Próximo mês')}</div>
    </div>
    <div class="month">${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'].map(label=>`<b>${label}</b>`).join('')}
    ${Array.from({length:hasSix?42:35},(_,i)=>{
      const day = offset(start,i);
      const events = rows.filter(row=>row.date===day);
      return `<button class="${day.slice(0,7)!==first.slice(0,7)?'outside':''} ${day===today()?'current':''}" data-do="day:${day}" aria-pressed="${day===selected}"
        aria-label="${fullDate(day)}, ${qty(events.length,'registro','registros')}">${Number(day.slice(-2))}
        <span>${schedule.filter(k=>events.some(r=>r.kind===k)).map(k=>`<i class="${k}"></i>`).join('')}</span></button>`;
    }).join('')}</div>
    <div class="legend">${[['','Todos'],...schedule.map(k=>[k,kinds[k][1]])].map(([k,text])=>
       `<button data-do="calendar-kind:${k}" aria-pressed="${k===agendaKind}"><i class="${k}"></i>${text}</button>`).join('')}</div>
    </section>
    <section class="panel day-list">
      <div class="panel-title"><h2 class="capitalize">${formatDay(selected,{weekday:'long',day:'numeric',month:'long'})}</h2>${canEdit()?ib('new:agenda','plus','Agendar neste dia','outlined'):''}</div>
      ${rowsView(rows.filter(r=>r.date===selected),true,'Sem registros neste dia.')}
    </section>
  </div>`;
}

function reports() {
  const groups = [['prazo','Prazos cumpridos'],['audiencia','Audiências realizadas'],['tarefa','Tarefas concluídas'],
     ['intimacao','Intimações lidas'],['financeiro','Lançamentos liquidados']];
  return `${pageTitle('Relatórios','Histórico completo do escritório.')}
    <section class="panel progress-list">
      <div class="panel-title"><h2>Financeiro por vencimento</h2><label>Mês · vazio para todos<input type="month" id="report-month"></label></div>
      <div id="breakdown">${financeReport()}</div></section>
    <section class="panel progress-list"><h2>Atividades concluídas</h2>
    ${groups.map(([k,label])=>{
      const rows=all(k), total=rows.length, done=rows.filter(r=>r.done).length;
      return `<label>${label}<b>${done} de ${total}</b><progress value="${done}" max="${total || 1}"></progress></label>`;
    }).join('')}</section>
    <section class="panel"><h2>Histórico de prazos cumpridos</h2>
      ${rowsView(all('prazo').filter(r=>r.done).sort((a,b)=>byDate(b,a)),true)}</section>`;
}

let chatProcess='';
const quickReplies=[
  ['Recepção','Olá! Recebemos sua mensagem. Como podemos ajudar?'],
  ['Documentos','Recebemos os documentos. A equipe vai conferir e retornar.'],
  ['Agendamento','Pode nos indicar dois horários para conversarmos? A equipe confirmará a disponibilidade.']
];
const chatHistory=()=>all('mensagem').filter(m=>m.client===chatId && (!chatProcess || m.process===chatProcess));
function chatList(clients) {
  const last=new Map();
  for (const m of all('mensagem')) if (!m.internal && m.client) last.set(m.client,m);
  const ordered=[...clients].sort((a,b)=>{
    const x=last.get(a.id), y=last.get(b.id);
    return x && y ? byDate(y,x) : Number(!!y)-Number(!!x);
  });
  return `<div class="contact-list">${ordered.map(c=>{
    const m=last.get(c.id);
    return `<button data-do="chat:${c.id}" aria-pressed="${chatId===c.id}">
      <span class="avatar">${esc(avatar(c.title))}</span>
      <span class="record-text"><strong>${esc(c.title)}</strong><small>${m?esc(formatDay(m.date))+' · '+(m.incoming?'Recebida':m.externalId?'Enviada':'Simulada'):'Sem mensagens'}</small></span></button>`;
  }).join('')}</div>`;
}
function chat() {
  const clients = all('cliente');
  if (!clients.some(c=>c.id===chatId)) chatId=clients[0]?.id;
  const cases = all('processo').filter(p=>p.client===chatId);
  if (!cases.some(p=>p.id===chatProcess)) chatProcess='';
  const trial = trialPhones?.has(chatId);
  const start = trialPhones || officeMode ? '' : btn('start-trial','Testar com contatos','phone');
  const channel=office?.whatsapp;
  const hint=channel?.enabled?'Canal Meta configurado. O campo abaixo é de simulação. Respostas reais exigem confirmação.':
    'Central de atendimento · simulação. Nenhuma mensagem é enviada pelo Prumo.';
  return `${pageTitle('WhatsApp',hint,start+(channel?.enabled?btn('refresh','Atualizar','refresh-cw'):''))}
    ${incomingQueue()}
    ${trial?`<section class="panel handoff"><div><h2>${esc(get(chatId).title)} · final ${trialPhones.get(chatId).slice(-2)}</h2>
      <p>Abre a conversa no WhatsApp sem incluir o texto da simulação. O número vai na URL e pode ficar no histórico do navegador.</p></div>
      ${btn('open-wa','Abrir no WhatsApp','arrow-up-right','primary')}</section>`:''}
    <section class="panel chat">${clients.length?`<div class="inbox"><div class="contacts">
      <label>Cliente<select id="recipient">${options(clients.map(c=>[c.id,c.title]),chatId)}</select></label>
      ${chatList(clients)}</div><div class="conversation">
      <label>Vincular ao processo<select id="chat-case">${options([['','Todos · registrar sem vínculo'],...cases.map(c=>[c.id,c.title+' · '+c.number])],chatProcess)}</select></label>
    <div id="messages" role="log">${chatHistory().map(m=>`<div class="bubble ${m.internal?'internal':m.incoming?'incoming':''}">
      <small>${m.externalId?(m.incoming?'WhatsApp · recebida':'Aceita pela Meta'):m.internal?'Nota interna · equipe':m.incoming?'Simulação recebida':'Simulação'}${m.process?' · '+esc(get(m.process)?.title):''}</small>${esc(m.title)}
      <small>${esc(get(m.owner)?.title)} ${formatDay(m.date)} · ${esc(m.time)} ${canChange(m)?ib('delete:'+m.id,'trash-2','Excluir mensagem'):''}</small>${messageActions(m)}</div>`).join('') || empty('Nenhuma mensagem nesta seleção.')}</div>
    ${canEdit()?`<div class="actions replies">${quickReplies.map(([label],i)=>btn('quick:'+i,label)).join('')}
      ${btn('suggest:chat','Secretária IA','sparkles','link')}</div>
    <form id="message">
      <select aria-label="Tipo de registro" name="type">${options([['sent','Simular envio'],['incoming','Simular recebimento'],['note','Nota interna']])}</select>
      <input name="text" aria-label="Mensagem" placeholder="Digite uma mensagem fictícia" maxlength="1000" required>
      ${ib('send','send','Registrar','primary')}</form>`:''}</div></div>`:canEdit()?btn('new:cliente','Cadastrar cliente','plus'):empty('Sem clientes neste escritório.')}</section>`;
}
async function saveMessage(fields) {
  const title=fields.get('text').trim();
  if (!canEdit() || !title || !chatId) return;
  const message={id:crypto.randomUUID(),kind:'mensagem',client:chatId,process:chatProcess,title,owner:selfId,
    incoming:fields.get('type')==='incoming',internal:fields.get('type')==='note',date:today(),time:new Date().toTimeString().slice(0,5)};
  if (await save([...data,message])) {render();document.querySelector('#message input')?.focus();}
}

const prompts = {
  summary: ['Resumo do dia',()=>pending(schedule).filter(r=>diff(r.date)<=0)],
  deadline: ['Próximos prazos',()=>pending(['prazo']).slice(0,5)],
  notices: ['Intimações não lidas',()=>pending(['intimacao'])]
};
function assistant(key = 'summary') {
  const [heading,items]=prompts[key];
  const rows=items();
  return `${pageTitle('Assistente Prumo',(mine?'Meus itens. ':'')+'Os painéis abaixo usam regras locais. A consulta a um modelo exige revisão do texto.')}
    <section class="panel"><div class="actions">${Object.keys(prompts).map(k=>btn('prompt:'+k,prompts[k][0],'',k===key?'primary':'')).join('')}</div>
    <div class="answer"><h2>${icon('sparkles')} ${heading}</h2>
    <p>${rows.length?`${qty(rows.length,'item para conferir','itens para conferir')}. Comece por “${esc(rows[0].title)}”.`:'Não há pendências nesta seleção.'}</p></div>
    ${canEdit() && rows.length?`<div class="actions">${btn('suggest:summary','Organizar com IA','sparkles')}${isAdmin()?btn('provider','Configurar IA','settings'):''}
    <input type="hidden" id="summary-key" value="${key}"></div>`:''}
    ${rowsView(rows,false,'Tudo em dia.')}</section>`;
}
