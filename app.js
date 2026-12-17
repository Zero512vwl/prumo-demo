'use strict';

const app = document.getElementById('app');
let logged = false, toastTimer;
try {
  logged = sessionStorage.getItem('prumo.entered') === 'yes';
  document.documentElement.dataset.theme = localStorage.getItem('prumo.theme') || 'light';
} catch { /* A demonstração continua navegável sem persistência. */ }

function notify(message) {
  clearTimeout(toastTimer);
  const toast = document.getElementById('toast');
  if (modal.open) {
    let note = modal.querySelector('[role="alert"]');
    if (!note) {
      note = document.createElement('div');
      note.setAttribute('role','alert');
      modal.append(note);
    }
    note.textContent = message;
    note.scrollIntoView({block:'nearest'});
    return;
  }
  toast.textContent = message;
  toastTimer = setTimeout(()=>toast.textContent='',3500);
}

function render() {
  if (logged && !storageError && get('me').checkedOn!==today()) simulate(true);
  const link = navLinks.find(([key])=>key===location.hash.slice(1)) || navLinks[0];
  page = link[0];
  document.title = (logged ? link[1] : 'Entrar') + ' · Prumo';
  app.innerHTML = logged ? shell() : loginView();
  if (logged && page==='whatsapp') {
    const messages=document.getElementById('messages');
    if (messages) messages.scrollTop=messages.scrollHeight;
  }
}
function navigate(key, preset='', preserveScope=false) {
  modal.close();
  closeMenu();
  if (!preserveScope) mine=false;
  query='';
  filter=preset;
  if (location.hash!=='#'+key) history.pushState(null,'','#'+key);
  render();
  window.scrollTo(0,0);
}
function finish(message) {
  modal.close();
  render();
  notify(message);
}
function closeMenu() {
  document.body.classList.remove('menu-open');
  document.querySelector('.work')?.removeAttribute('inert');
}
function session(active) {
  logged=active;
  try {sessionStorage.setItem('prumo.entered',active?'yes':'no');} catch {}
  modal.close();
  closeMenu();
  mine=false;
  query=filter=agendaKind=chatId='';
  week=monday(today());
  selected=today();
  history.replaceState(null,'',location.pathname + location.search + (active?'#painel':''));
  render();
}
function simulate(automatic=false) {
  const processes = all('processo').filter(r=>!r.done && (automatic || inScope(r)));
  if (!processes.length) {
    if (!automatic) notify('Cadastre um processo ativo para simular um andamento.');
    return;
  }
  const row = processes[all('intimacao').length % processes.length];
  const notice = {id:crypto.randomUUID(), kind:'intimacao', title:'Novo despacho · Simulação',
    process:row.id, owner:row.owner, date:today(), notes:'Exemplo de publicação no diário eletrônico. Revise e defina o prazo manualmente.'};
  const next = data.map(r=>r.id==='me' ? {...r,checkedOn:today()} : r);
  if (save([notice,...next]) && !automatic) {
    query=filter='';
    render();
    details(notice);
  }
}

function run(action, value, button) {
  const row=get(value);
  switch(action) {
    case 'theme': {
      const root=document.documentElement;
      root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
      try {localStorage.setItem('prumo.theme',root.dataset.theme);} catch {}
      document.querySelector('#app [data-do="theme"]').outerHTML=themeBtn();
      if (modal.open) settings();
      break;
    }
    case 'reveal': {
      const input=document.getElementById('password');
      const visible=input.type==='password';
      input.type=visible?'text':'password';
      button.innerHTML=icon(visible?'eye-off':'eye');
      button.title=visible?'Ocultar senha':'Mostrar senha';
      button.setAttribute('aria-label',button.title);
      break;
    }
    case 'restore': document.getElementById('login').reset(); document.getElementById('login-error').textContent=''; break;
    case 'logout': session(false); break;
    case 'menu':
      document.body.classList.add('menu-open');
      document.querySelector('.work').inert=true;
      document.querySelector('#sidebar button').focus();
      break;
    case 'close-menu': closeMenu(); document.querySelector('[data-do="menu"]').focus(); break;
    case 'close': modal.close(); break;
    case 'settings': closeMenu(); settings(); break;
    case 'search': searchDialog(); break;
    case 'scope': mine=value==='mine'; render(); break;
    case 'list': navigate(value,'open',true); break;
    case 'urgent': show('Urgências',rowsView(pending(schedule).filter(urgent),true,'Nada pendente até amanhã.')); break;
    case 'queue': show('Fila de atenção',rowsView(attention(),true)); break;
    case 'alerts': show('Notificações',rowsView(alerts(),true,'Nenhuma notificação pendente.')); break;
    case 'week':
      week=Number(value)?offset(week,Number(value)):monday(today());
      document.getElementById('week').innerHTML=weekChart();
      break;
    case 'today': case 'day':
      selected=value || today();
      if (page!=='agenda' || action==='today') agendaKind='';
      if (page!=='agenda') navigate('agenda','',true);
      else render();
      break;
    case 'month': {
      const date=asDate(selected.slice(0,8)+'01');
      date.setMonth(date.getMonth()+Number(value));
      selected=toISO(date);
      render();
      break;
    }
    case 'calendar-kind': agendaKind=value; render(); break;
    case 'summary': navigate('assistente','',true); break;
    case 'prompt': document.getElementById('main').innerHTML=assistant(value); break;
    case 'chat': chatId=value; navigate('whatsapp'); break;
    case 'send': document.getElementById('message').requestSubmit(); break;
    case 'simulate': simulate(); break;
    case 'download': download(row); break;
    case 'open': details(row); break;
    case 'edit': editor(row.kind,row); break;
    case 'new': if (!value || value==='agenda') newMenu(value==='agenda'); else editor(value); break;
    case 'case': editor('processo',{client:value}); break;
    case 'deadline': editor('prazo',{process:row.process || value,owner:row.owner}); break;
    case 'delete': deleteDialog(row); break;
    case 'remove':
      if (row.id!=='me' && !links(row).length && save(data.filter(r=>r!==row))) finish('Registro excluído.');
      break;
    case 'toggle':
      if (save(data.map(r=>r===row?{...r,done:!r.done}:r))) finish(row.done?'Registro reaberto.':'Situação atualizada.');
      break;
  }
}

document.addEventListener('click',event=>{
  const item=event.target.closest('[data-do],nav a');
  if (!item) return;
  if (item.tagName==='A') {
    event.preventDefault();
    if (item.hash==='#agenda') {selected=today();agendaKind='';}
    if (item.hash==='#painel') week=monday(today());
    return navigate(item.hash.slice(1));
  }
  const [action,value]=item.dataset.do.split(':');
  run(action,value,item);
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !modal.open) closeMenu();
  if (logged && (event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k') {
    event.preventDefault();
    if (!modal.open) searchDialog();
  }
});
document.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target;
  const fields=new FormData(form);
  if (form.id==='login') {
    if (fields.get('email')!==demoEmail || fields.get('password')!==demoPassword) {
      document.getElementById('login-error').innerHTML='Use apenas o acesso de demonstração. '+btn('restore','Restaurar dados','','link');
      return;
    }
    if (serialized===null && !storageError && !save(data)) storageError=true;
    session(true);
  } else if (form.id==='editor') {
    submitEditor(form);
  } else if (form.id==='message') {
    const text=fields.get('text').trim();
    if (!text) return;
    const message={id:crypto.randomUUID(),kind:'mensagem',client:chatId,title:text,date:today(),time:new Date().toTimeString().slice(0,5)};
    if (save([...data,message])) {render();document.querySelector('#message input').focus();}
  }
});
document.addEventListener('input',({target})=>{
  if (target.id==='search') document.getElementById('search-results').innerHTML=searchRows(target.value);
  if (target.id==='filter-search') {
    query=target.value;
    document.getElementById('results').innerHTML=filteredRows();
  }
});
document.addEventListener('change',({target})=>{
  if (target.id==='filter-state') {filter=target.value;document.getElementById('results').innerHTML=filteredRows();}
  if (target.id==='recipient') {chatId=target.value;render();}
  if (target.id==='mine') {mine=target.checked;render();}
});
window.addEventListener('hashchange',()=>{
  closeMenu();
  modal.close();
  mine=false;
  query=filter=agendaKind='';
  render();
});
window.matchMedia('(min-width: 1001px)').addEventListener('change',closeMenu);
let lastDay=today();
setInterval(()=>{
  if (lastDay===today() || !logged || modal.open || document.activeElement.matches('input,textarea,select')) return;
  if (week===monday(lastDay)) week=monday(today());
  if (selected===lastDay) selected=today();
  lastDay=today();
  render();
},60000);
render();
