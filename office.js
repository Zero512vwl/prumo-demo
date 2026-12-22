'use strict';

const providers={off:'Desativada',gemini:'Gemini',openai:'OpenAI · ChatGPT',ollama:'Ollama'};
const accountRoles=[['editor','Edição'],['reader','Leitura']];
let saving=false;

async function api(path,input) {
  try {
    const response=await fetch('/api/'+path,input ? {method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...input,self:selfId,revision:office?.revision})} : {cache:'no-store'});
    const result=await response.json();
    if (response.ok) return result;
    if (response.status===401 && logged) {
      clearOffice();
      session(false);
    }
    notify(result.error || 'Não foi possível concluir a operação.');
  } catch { notify('Servidor local indisponível. Confira a conexão antes de tentar novamente.'); }
}
async function checkSession() {
  if (!logged) return;
  const id=selfId;
  const current=await api('identity');
  if (current && id===selfId && id!==current.self) {
    clearOffice();
    session(false);
    notify('A sessão foi encerrada ou a conta mudou. Entre novamente.');
  }
}
function clearOffice() {
  office=null;
  data=[];
  selfId='me';
  modal.replaceChildren();
  trialPhones=null;
}
function acceptOffice(state) {
  office=state;
  data=state.rows;
  selfId=state.self;
}
async function restoreOffice() {
  const state=await api('session');
  if (state?.self) {
    acceptOffice(state);
    logged=true;
  }
  render();
}
async function saveOffice(next,reason) {
  if (saving) {notify('Aguarde a gravação em andamento.');return false;}
  const previous=new Map(data.map(r=>[r.id,r]));
  const put=next.filter(r=>r!==previous.get(r.id));
  for (const r of next) previous.delete(r.id);
  saving=true;
  const state=await api('records',{put,remove:[...previous.keys()],reason});
  saving=false;
  if (!state || !logged || state.self!==selfId) return false;
  acceptOffice(state);
  return true;
}
function accountPanel() {
  show('Acessos ao escritório',`<div class="stack"><p>Todos os perfis consultam os registros deste escritório, inclusive o financeiro e as notas internas. Apenas o administrador controla acessos, auditoria e IA.</p>
    ${office.members.map(m=>`<div><strong>${esc(get(m.id).title)}</strong><small>${esc(get(m.id).email)}</small>
      ${m.role==='admin'?tag('Administrador','green'):`<form class="access actions" data-id="${m.id}">
      <select name="role" aria-label="Permissão de ${esc(get(m.id).title)}">${options(accountRoles,m.role)}</select>
      <label class="checkbox"><input name="active" type="checkbox" ${m.active?'checked':''}>Ativo</label>
      <button class="btn">Aplicar</button></form>`}</div>`).join('')}
    <h3>Novo acesso</h3><form id="users" class="stack">
      <label>Nome<input name="name" maxlength="100" required></label>
      <label>E-mail<input type="email" name="email" maxlength="130" required autocomplete="off"></label>
      <label>Senha exclusiva · mínimo de 12 caracteres<input type="password" name="password" required minlength="12" maxlength="256" autocomplete="new-password"></label>
      <label>Permissão<select name="role">${options(accountRoles,'reader')}</select></label>
      <button class="btn primary">Criar acesso</button>
    </form></div>`);
}
async function auditPanel(before='') {
  const result=await api('audit'+(before?'?before='+before:''));
  if (!result || !isAdmin()) return;
  show('Auditoria',`<ol class="timeline">${result.map(e=>`<li><small>${esc(new Date(e.at).toLocaleString('pt-BR'))} · ${esc(e.actor)}</small>
    <strong>${esc(e.action)}</strong><p>${esc(e.detail)}</p>${e.item?'<small>'+esc(e.item)+'</small>':''}</li>`).join('')}</ol>
    ${result.length===50?btn('audit:'+result.at(-1).id,'Mais antigos','chevron-right'):''}
    ${before?btn('audit','Voltar ao início'):''}`);
}
function providerPanel() {
  const ai=office.ai;
  show('IA do escritório',`<form id="provider" class="stack">
    <p>Somente o texto revisado na janela de sugestão será enviado. Os modelos podem errar. Use informações fictícias.</p>
    <label>Provedor<select name="provider">${options(Object.entries(providers),ai.provider)}</select></label>
    <label>Modelo para Gemini ou OpenAI<input name="model" maxlength="100" placeholder="Identificador do modelo" value="${esc(ai.provider==='ollama'?'':ai.model)}"></label>
    <p>Configure as variáveis no servidor. As chaves ficam fora do navegador.</p>
    ${Object.entries(ai.available).map(([k,enabled])=>`<div><strong>${providers[k]}</strong> ${tag(enabled?'Configurado':'Pendente',enabled?'green':'gold')}
    <small>${k==='ollama'?'PRUMO_OLLAMA_MODEL':ai.prefix+k.toUpperCase()+'_KEY'}</small></div>`).join('')}
    <button class="btn primary">Salvar preferência</button></form>`);
}
async function officeSubmit(form,fields) {
  const route=form.id==='login'?(fields.has('office')?'setup':'login'):form.classList.contains('access')?'access':form.id;
  const body=Object.fromEntries(fields);
  if (route==='access') Object.assign(body,{id:form.dataset.id,active:fields.has('active')});
  const submit=form.querySelector('button:not([type="button"])');
  submit.disabled=true;
  saving=true;
  const state=await api(route,body);
  submit.disabled=saving=false;
  if (!state || (route!=='login' && route!=='setup' && state.self!==selfId)) return;
  acceptOffice(state);
  if (form.id==='login') return session(true);
  render();
  if (route==='provider') finish('Preferência de IA salva.');
  else accountPanel();
}

function prepareSuggestion(task,button) {
  const parent=button.parentElement;
  parent.parentElement.querySelector('.proposal')?.remove();
  const ai=office?.ai;
  const configured=!!ai?.available[ai.provider] && !trialPhones;
  let text='';
  if (task==='chat') text=chatHistory().filter(m=>m.incoming && !m.internal).at(-1)?.title || '';
  if (task==='draft') text=document.querySelector('#editor [name=body]').value;
  if (task==='summary') text=prompts[document.getElementById('summary-key').value][1]().map(r=>shortDate(r.date)+' · '+r.title).join('\n');
  const example=task==='chat'?'Olá! Vou encaminhar sua mensagem à equipe para conferência.':task==='draft'?
    'Revise a identificação das partes, o juízo, o pedido, os documentos e os campos entre colchetes.':
    'Confira os itens em atraso e os de hoje antes dos demais compromissos.';
  parent.insertAdjacentHTML('afterend',`<div class="proposal answer stack" data-task="${task}">
    ${configured?`<h3>${providers[ai.provider]} · ${esc(ai.model)}</h3>
      <label>Revise o texto que será enviado ao modelo<textarea rows="5" maxlength="16000">${esc(text)}</textarea></label>
      <small>Remova dados pessoais e informações sigilosas. Limite de 16.000 caracteres. Confira a resposta com o advogado.</small>
      ${btn('generate','Consultar '+providers[ai.provider],'sparkles','primary')}`:
      `<p>Exemplo local · IA desconectada. ${officeMode?'Confira as configurações do escritório.':'A IA pode ser configurada no servidor local.'}</p>
       <p class="suggested">${example}</p>${task==='chat'?btn('accept','Usar como rascunho','pencil'):''}`}
    <div class="result" role="status"></div>${btn('dismiss','Fechar sugestão')}
  </div>`);
  parent.nextElementSibling.scrollIntoView({block:'nearest'});
}
async function generateSuggestion(button) {
  const panel=button.closest('.proposal');
  const {task}=panel.dataset;
  const text=panel.querySelector('textarea').value.trim();
  if (!text || text.length>16000) return notify('Use de 1 a 16.000 caracteres.');
  const {provider,model}=office.ai;
  const result=panel.querySelector('.result');
  result.textContent='Consultando o modelo…';
  button.disabled=true;
  const answer=await api('suggest',{provider,model,task,text});
  button.disabled=false;
  if (!panel.isConnected) return;
  result.innerHTML=answer?`<strong>Sugestão para revisão</strong><p class="suggested">${esc(answer.text)}</p>
    ${task==='summary'?'':btn('accept','Usar como rascunho','pencil')}`:'';
}
function useSuggestion(button) {
  const panel=button.closest('.proposal');
  const chat=panel.dataset.task==='chat';
  const field=document.querySelector(chat?'#message input':'#editor [name=body]');
  const next=panel.querySelector('.suggested').textContent;
  if (next.length>field.maxLength) return notify('A sugestão excede o limite deste campo.');
  if (field.value.trim() && !window.confirm('Substituir o rascunho atual pela sugestão?')) return;
  field.value=next;
  panel.remove();
  field.focus();
}

function incomingQueue() {
  const waiting=all('mensagem').filter(m=>m.externalId && !m.client);
  if (!waiting.length) return '';
  return `<section class="panel progress-list"><h2>Aguardando identificação</h2>
    <p>Confira os números sem identificação única antes de vincular a um cliente.</p>
    ${waiting.map(m=>`<div class="answer"><small>+${esc(m.from)} · ${shortDate(m.date)} · ${esc(m.time)}</small>
      <p>${esc(m.title)}</p>${canEdit()?btn('wa-link:'+m.id,'Identificar','users-round'):''}</div>`).join('')}</section>`;
}
function messageActions(message) {
  if (!message.externalId || !message.incoming || !canEdit()) return '';
  const eligible=isAdmin() && office.whatsapp.send && message.seconds*1000>Date.now()-86400000
    && !all('mensagem').some(m=>m.replyTo===message.id);
  return `<div class="actions">${btn('wa-link:'+message.id,'Vincular processo','','link')}
    ${eligible?btn('wa-reply:'+message.id,'Responder pela Meta','send'):''}</div>`;
}
function messageLink(row) {
  const clients=all('cliente').filter(c=>!row.client || c.id===row.client);
  if (!clients.length) return show('Cadastre o cliente primeiro',newButton('cliente'));
  show('Vincular mensagem',`<form id="wa-link" class="stack" data-id="${row.id}">
    <p>+${esc(row.from)} · ${esc(row.title)}</p>
    <label>Cliente<select name="client" required>${options([['','Escolha um cliente'],...clients.map(c=>[c.id,c.title])],row.client)}</select></label>
    <label>Processo<select name="process"></select></label>
    <small>Confira a identidade antes de salvar. O vínculo com o cliente é permanente para esta mensagem.</small>
    <button class="btn primary">Confirmar vínculo</button></form>`);
  linkOptions(row.client,row.process);
}
function linkOptions(client,selected) {
  const cases=all('processo').filter(p=>p.client===client);
  document.querySelector('#wa-link [name=process]').innerHTML=options([['','Sem processo'],...cases.map(p=>[p.id,p.title+' · '+p.number])],selected);
}
function replyDialog(row) {
  const draft=document.querySelector('#message');
  const text=draft.elements.type.value==='sent'?draft.elements.text.value:'';
  show('Resposta real pelo WhatsApp',`<form id="wa-reply" class="stack" data-id="${row.id}">
    <strong>${esc(get(row.client).title)} · +${esc(row.from)}</strong>
    <p>${esc(row.title)}</p>
    <label>Resposta<textarea name="text" rows="5" maxlength="1000" required>${esc(text)}</textarea></label>
    <label class="checkbox review"><input type="checkbox" name="confirm" required>Revisei a resposta e confirmo o envio real a este número.</label>
    <button class="btn primary">Enviar pelo WhatsApp</button></form>`);
}
async function submitWhatsApp(form,fields) {
  const reply=form.id==='wa-reply';
  const input={id:form.dataset.id,...Object.fromEntries(fields),confirm:fields.has('confirm')};
  const button=form.querySelector('.primary');
  button.disabled=saving=true;
  const state=await api(reply?'whatsapp/reply':'whatsapp/link',input);
  button.disabled=saving=false;
  if (!state || !logged || selfId!==state.self) return;
  acceptOffice(state);
  if (!reply) {chatId=input.client;chatProcess=input.process;}
  finish(reply?'Resposta aceita pela Meta.':'Mensagem vinculada.');
}

