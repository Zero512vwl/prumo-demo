'use strict';

const modal = document.getElementById('modal');
function show(title, body) {
  modal.classList.remove('wide');
  modal.innerHTML = `<div class="panel-title"><h2 id="modal-title">${esc(title)}</h2>
    ${ib('close','x','Fechar')}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector('[autofocus]')?.focus();
}
function newMenu(agenda) {
  const choices = agenda ? schedule : Object.keys(kinds).filter(k=>k!=='equipe' || !officeMode || isAdmin());
  show(agenda?'Agendar':'Novo registro', `<div class="choices">${choices.map(k=>
    btn('new:'+k,kinds[k][0],kinds[k][2])).join('')}</div>`);
}
function trialDialog() {
  show('Testar com contatos', `<form id="trial" autocomplete="off" class="stack">
    <p>Informe até dois números brasileiros com DDD. Os clientes recebem apelidos. O teste fica na memória desta aba e não altera os dados salvos da demonstração.</p>
    <label>Cliente teste 1<input type="tel" name="first" autofocus required maxlength="24" placeholder="+55 (DDD) número"></label>
    <label>Cliente teste 2 (opcional)<input type="tel" name="second" maxlength="24"></label>
    <div class="actions">${btn('close','Cancelar')}<button class="btn primary">Iniciar teste</button></div>
  </form>`);
}

function startTrial(form) {
  const phones = new Map();
  const clients = [];
  for (const input of form.querySelectorAll('input')) {
    const raw = input.value.trim();
    if (!raw && !input.required) continue;
    const digits = raw.replace(/[\s().-]/g,'');
    const match = digits.match(/^(?:\+?55)?([1-9]\d(?:9\d{8}|[2-9]\d{7}))$/);
    if (!match) return notify('Confira o número brasileiro com DDD.');
    const phone = '55'+match[1];
    if ([...phones.values()].includes(phone)) return notify('Escolha dois contatos diferentes.');
    const id = crypto.randomUUID();
    phones.set(id,phone);
    clients.push({kind:'cliente',id,title:'Cliente teste '+phones.size,phone:'Final '+phone.slice(-2),owner:selfId,date:today()});
  }
  form.reset();
  trialPhones = phones;
  data = [...clients,...data];
  chatId = clients[0].id;
  finish('Teste iniciado nesta aba.');
}

function searchRows(query) {
  return rowsView(data.filter(r=>r.kind!=='mensagem' && match(r,query)).slice(0,40));
}
function searchDialog() {
  show('Buscar no escritório', `<div class="input-wrap">${icon('search')}
    <input type="search" id="search" placeholder="Nome, número CNJ, prazo..." aria-label="Buscar no escritório" autofocus></div>
    <div id="search-results">${searchRows('')}</div>`);
}
function settings() {
  show('Configurações',`<div class="stack">
    ${rowView(get(selfId))}
    ${officeMode?`<p>${esc(office.office)} · ${esc(get(selfId).role)}</p>
      ${isAdmin()?`<small>ID para configurar a Meta · ${esc(office.whatsapp.id)}</small>`+btn('accounts','Acessos','users-round')+btn('audit','Auditoria','list-checks')+btn('provider','IA do escritório','sparkles'):''}`:
    `
    <p>Perfil de demonstração. A edição do nome e do cargo aparece no painel. Os dados de acesso permanecem fictícios.</p>`}
    ${btn('theme',document.documentElement.dataset.theme==='dark'?'Ativar tema claro':'Ativar tema escuro','moon')}
    ${btn('logout','Sair da conta','log-out')}
    </div>`);
}

const links = row => data.filter(item=>[item.owner,item.process,item.client,item.contract].includes(row.id));
function details(row) {
  if (!row) return notify('Registro indisponível. Atualize a página.');
  if (row.kind==='processo') return caseDetails(row);
  const [type,,name,action] = kinds[row.kind];
  const related = links(row).filter(item=>item.kind!=='mensagem');
  const fields = [
    ['Cliente',clientOf(row)?.title],['Processo',get(row.process)?.title],['Número',row.number || get(row.process)?.number],
    ['Tribunal',row.court],['Responsável',get(row.owner)?.title],['Cargo',row.role],['E-mail',row.email],
    ['Telefone',row.phone],['Categoria',row.category],['Valor',row.cents && money(row.cents)],
    ['Parcelas',row.count],['Contrato',get(row.contract)?.title],['Data',row.date && fullDate(row.date)],['Horário',row.time],['Local',row.place],['Observações',row.notes]
  ];
  show(type,`<div class="detail-title">${icon(name,24)}<h3>${esc(row.title)}</h3>${action?tag(...rowStatus(row)):''}</div>
    <dl>${fields.filter(([,value])=>value).map(([label,value])=>
       `<dt>${label}</dt><dd>${esc(value)}</dd>`).join('')}</dl>
    ${row.file ? btn('download:'+row.id,row.filename,'download') : ''}
    ${row.kind==='peca'?piecePreview(row):''}
    ${row.kind==='financeiro' && row.category!=='Despesa'?btn('invoice:'+row.id,'Fatura','files'):''}
    ${canEdit() && (canChange(row) || action)?`<div class="modal-actions">
      ${row.id===selfId || !canChange(row)?'':ib('delete:'+row.id,'trash-2','Excluir','danger')}
      ${canChange(row)?btn('edit:'+row.id,'Editar','pencil'):''}
      ${action ? btn('toggle:'+row.id,row.done?'Reabrir':action,row.done?'refresh-cw':'check','primary'):''}
    </div>`:''}
    <div class="actions">
      ${canEdit() && row.kind==='intimacao' ? btn('deadline:'+row.id,'Criar prazo','calendar-plus') : ''}
      ${row.kind==='cliente'?(canEdit()?btn('case:'+row.id,'Novo processo','briefcase-business'):'')+btn('chat:'+row.id,'Atendimento','message-circle'):''}
      ${row.process?btn('open:'+row.process,'Ver processo','briefcase-business'):''}
    </div>
    ${row.kind==='prazo'?deadlineTimeline(row):''}
    ${related.length?`<h3 class="related">Registros vinculados</h3>${rowsView(related,true)}`:''}`);
  if (row.kind==='peca') modal.classList.add('wide');
}

function deleteDialog(row) {
  if (row.id===selfId || !canChange(row)) return;
  const related = links(row);
  if (related.length) {
    show('Cadastro em uso',`<p>Há ${qty(related.length,'registro vinculado','registros vinculados')} a “${esc(row.title)}”.
      Remova os vínculos antes de excluir. Você também pode arquivar clientes e processos para manter o histórico.</p>
      <div class="modal-actions">${btn('open:'+row.id,'Voltar')}</div>`);
    return;
  }
  show('Excluir registro?',`<p>“${esc(row.title)}” será removido ${officeMode?'do escritório':'deste navegador'}. A exclusão é permanente.</p>
    <div class="modal-actions">${btn(row.kind==='mensagem'?'close':'open:'+row.id,'Cancelar')}${btn('remove:'+row.id,'Excluir','trash-2','primary')}</div>`);
}

function editor(kind, row={}) {
  if (!canEdit() || row.id && !canChange(row)) return;
  const date = page==='agenda' && schedule.includes(kind) ? selected : today();
  const input = (key,label,type='text',required=false,value=row[key]||'',attrs='') =>
    `<label>${label}<input name="${key}" type="${type}" value="${esc(value)}" maxlength="130" ${required?'required':''} ${attrs}></label>`;
  const select = (key,label,opts,value=row[key],required=false) =>
    `<label>${label}<select name="${key}" ${required?'required':''}>${options(opts,value)}</select></label>`;
  const people = all('equipe').map(p=>[p.id,p.title]);
  const cases = all('processo').filter(p=>!p.done || p.id===row.process).map(p=>[p.id,p.title+' · '+(clientOf(p)?.title || p.number)]);
  const clients = all('cliente').filter(c=>!c.done || c.id===row.client).map(c=>[c.id,c.title]);
  const title = ({equipe:'Nome',cliente:'Nome ou razão social',financeiro:'Descrição'})[kind] || 'Título';
  let fields=input('title',title,'text',true,row.title,'autofocus');
  if (kind==='equipe') fields+=input('role','Cargo','text',true);
  if (kind==='cliente' || kind==='equipe') fields+=input('email','E-mail (opcional)','email');
  if (kind==='cliente' && !trialPhones?.has(row.id)) fields+=input('phone','Telefone (opcional)','tel');
  if (kind==='processo') {
    if (!clients.length) return show('Cadastre um cliente primeiro',newButton('cliente'));
    fields+=select('client','Cliente',[['','Selecione um cliente'],...clients],row.client,true)
      +input('number','Número do processo','text',true)+input('court','Tribunal (opcional)');
  }
  if ([...tracked,'documento','financeiro','peca','andamento','contrato'].includes(kind)) {
    const required=['andamento','contrato'].includes(kind);
    if (required && !cases.length) return show('Cadastre um processo primeiro',newButton('processo'));
    fields+=select('process',required?'Processo':'Processo (opcional)',[['',required?'Escolha o processo':'Sem vínculo'],...cases],row.process,required);
  }
  if (kind==='prazo' && row.id) fields+=input('reason','Motivo se mudar o vencimento');
  if (kind==='peca') fields+=pieceFields(row);
  if (kind==='financeiro') {
    fields+=select('category','Categoria',['Honorários','Receita','Despesa'].map(n=>[n,n]))
      +input('amount','Valor (R$)','number',true,row.cents?(row.cents/100).toFixed(2):'','min="0.01" step="0.01" max="999999999.99"');
  }
  if (kind==='contrato') fields+=`<div class="pair">${input('amount','Valor total (R$)','number',true,'','min="0.01" step="0.01" max="999999999.99"')}
    ${input('count','Parcelas mensais','number',true,'1','min="1" max="120"')}</div>
    <small>Confira os valores antes de salvar. O contrato e as parcelas ficam protegidos contra edição e exclusão.</small>`;
  if (tracked.includes(kind) || ['financeiro','andamento','contrato'].includes(kind)) {
    const label = ({prazo:'Vencimento',intimacao:'Publicação',financeiro:'Vencimento',contrato:'Primeiro vencimento'})[kind] || 'Data';
    fields+=`<div class="pair">${input('date',label,'date',true,row.date || date,'min="1900-01-01" max="9999-12-31"')}
      ${['audiencia','tarefa'].includes(kind)?input('time','Horário','time',true,row.time || '09:00'):''}</div>`;
  }
  if (kind==='audiencia') fields+=input('place','Local ou link (opcional)');
  if ([...tracked,'processo','cliente'].includes(kind))
    fields+=select('owner','Responsável',people,row.owner || selfId);
  if (kind==='documento') fields+=`<label>${row.file?'Substituir anexo':'Anexo opcional'} · PDF, JPG, PNG ou TXT até 500 KB
    <input type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" name="upload"></label>`;
  fields+=`<label>Observações (opcional)<textarea name="notes" rows="3" maxlength="2500">${esc(row.notes)}</textarea></label>`;
  if (kind==='contrato') fields+='<div id="plan" class="plan" aria-live="polite"></div>';
  const heading = row.id?'Editar '+kinds[kind][0].toLowerCase():'Cadastrar '+kinds[kind][0].toLowerCase();
  show(heading,`<form id="editor" data-kind="${kind}" data-id="${row.id || ''}">
    ${fields}<div class="modal-actions">${btn('close','Cancelar')}<button class="btn primary">Salvar</button></div></form>`);
  if (kind==='peca') modal.classList.add('wide');
  if (kind==='contrato') previewPlan(document.getElementById('editor'));
}

const allowedFile = /^data:(application\/pdf|image\/(png|jpeg)|text\/plain);base64,[a-z0-9+/=]+$/i;
async function submitEditor(form) {
  const {kind, id} = form.dataset;
  const old = get(id);
  const values = new FormData(form);
  const entry = {...old, kind, id:id || crypto.randomUUID()};
  if (!old && kind!=='equipe') entry.date=today();
  for (const [key, value] of values) {
    if (typeof value !== 'string') continue;
    if (form.elements[key].required && !value.trim()) {
      form.elements[key].focus();
      return notify('Preencha os campos obrigatórios.');
    }
    if (key==='reason') continue;
    if (key==='count') entry.count=Number(value);
    else if (key==='amount') entry.cents=Math.round(Number(value)*100);
    else entry[key]=value.trim();
  }
  if (entry.number && all('processo').some(r=>r.id!==id && clean(r.number)===clean(entry.number)))
    return notify('Já existe um processo com este número.');
  const file = values.get('upload');
  if (file?.name) {
    if (!file.size || file.size>500*1024) return notify('Escolha um arquivo de até 500 KB que não esteja vazio.');
    const reader = new FileReader();
    const submit = form.querySelector('button.primary');
    submit.disabled = true;
    try {
      entry.file=await new Promise((resolve,reject)=>{
        reader.onload=()=>resolve(reader.result);
        reader.onerror=reject;
        reader.readAsDataURL(file);
      });
      if (!form.isConnected || !modal.open) return;
      if (!allowedFile.test(entry.file)) return notify('Selecione um PDF, JPG, PNG ou TXT.');
      entry.filename=file.name;
    } catch {
      return notify('Não foi possível ler o arquivo.');
    } finally {
      submit.disabled=false;
    }
  }
  if (kind==='andamento') entry.owner=selfId;
  if (kind==='peca' && !entry.body?.trim()) return notify('Escreva o texto da peça.');
  const entries=[entry];
  if (kind==='contrato') {
    if (!validContract(entry)) return notify('Confira os valores, o vencimento e a quantidade de parcelas.');
    entries.push(...installments(entry));
  }
  if (!await save(old ? data.map(r=>r===old?entry:r) : [...entries,...data],values.get('reason')||'')) return;
  if (schedule.includes(kind)) {
    selected=entry.date;
    week=monday(entry.date);
    agendaKind='';
  }
  query=filter='';
  if (!inScope(entry)) mine=false;
  finish('Registro salvo.');
  if (['peca','contrato'].includes(kind)) details(get(entry.id));
  else if (page==='processo' && entry.process) details(get(entry.process));
}

function download(row) {
  if (!allowedFile.test(row.file)) return notify('Arquivo indisponível.');
  const a=document.createElement('a');
  a.download=row.filename;
  a.href=row.file;
  a.click();
}
