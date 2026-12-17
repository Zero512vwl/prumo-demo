'use strict';

const modal = document.getElementById('modal');
function show(title, body) {
  modal.innerHTML = `<div class="panel-title"><h2 id="modal-title">${esc(title)}</h2>
    ${ib('close','x','Fechar')}</div>${body}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector('[autofocus]')?.focus();
}
function newMenu(agenda) {
  const choices = agenda ? schedule : Object.keys(kinds);
  show(agenda?'Agendar':'Novo registro', `<div class="choices">${choices.map(k=>
    btn('new:'+k,kinds[k][0],kinds[k][2])).join('')}</div>`);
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
    ${rowView(get('me'))}
    <p>Perfil de demonstração. A edição do nome e do cargo aparece no painel. Os dados de acesso permanecem fictícios.</p>
    ${btn('theme',document.documentElement.dataset.theme==='dark'?'Ativar tema claro':'Ativar tema escuro','moon')}
    ${btn('logout','Sair da conta','log-out')}
    </div>`);
}

const links = row => data.filter(item=>[item.owner,item.process,item.client].includes(row.id));
function details(row) {
  const [type,,name,action] = kinds[row.kind];
  const related = links(row).filter(item=>item.kind!=='mensagem');
  const fields = [
    ['Cliente',clientOf(row)?.title],['Processo',get(row.process)?.title],['Número',row.number || get(row.process)?.number],
    ['Tribunal',row.court],['Responsável',get(row.owner)?.title],['Cargo',row.role],['E-mail',row.email],
    ['Telefone',row.phone],['Categoria',row.category],['Valor',row.cents && money(row.cents)],
    ['Data',row.date && fullDate(row.date)],['Horário',row.time],['Local',row.place],['Observações',row.notes]
  ];
  show(type,`<div class="detail-title">${icon(name,24)}<h3>${esc(row.title)}</h3>${action?tag(...rowStatus(row)):''}</div>
    <dl>${fields.filter(([,value])=>value).map(([label,value])=>
       `<dt>${label}</dt><dd>${esc(value)}</dd>`).join('')}</dl>
    ${row.file ? btn('download:'+row.id,row.filename,'download') : ''}
    <div class="modal-actions">
      ${row.id==='me'?'':ib('delete:'+row.id,'trash-2','Excluir','danger')}
      ${btn('edit:'+row.id,'Editar','pencil')}
      ${action ? btn('toggle:'+row.id,row.done?'Reabrir':action,row.done?'refresh-cw':'check','primary'):''}
    </div>
    <div class="actions">
      ${['processo','intimacao'].includes(row.kind) ? btn('deadline:'+row.id,'Criar prazo','calendar-plus') : ''}
      ${row.kind==='cliente'?btn('case:'+row.id,'Novo processo','briefcase-business')+btn('chat:'+row.id,'Conversa simulada','message-circle'):''}
      ${row.process?btn('open:'+row.process,'Ver processo','briefcase-business'):''}
    </div>
    ${related.length?`<h3 class="related">Registros vinculados</h3>${rowsView(related)}`:''}`);
}

function deleteDialog(row) {
  if (row.id==='me') return;
  const related = links(row);
  if (related.length) {
    show('Cadastro em uso',`<p>Há ${qty(related.length,'registro vinculado','registros vinculados')} a “${esc(row.title)}”.
      Remova os vínculos antes de excluir. Você também pode arquivar clientes e processos para manter o histórico.</p>
      <div class="modal-actions">${btn('open:'+row.id,'Voltar')}</div>`);
    return;
  }
  show('Excluir registro?',`<p>“${esc(row.title)}” será removido deste navegador. A exclusão é permanente.</p>
    <div class="modal-actions">${btn(row.kind==='mensagem'?'close':'open:'+row.id,'Cancelar')}${btn('remove:'+row.id,'Excluir','trash-2','primary')}</div>`);
}

function editor(kind, row={}) {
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
  if (kind==='cliente') fields+=input('phone','Telefone (opcional)','tel');
  if (kind==='processo') {
    if (!clients.length) return show('Cadastre um cliente primeiro',newButton('cliente'));
    fields+=select('client','Cliente',[['','Selecione um cliente'],...clients],row.client,true)
      +input('number','Número do processo','text',true)+input('court','Tribunal (opcional)');
  }
  if ([...tracked,'documento','financeiro'].includes(kind))
    fields+=select('process','Processo (opcional)',[['','Sem vínculo'],...cases]);
  if (kind==='financeiro') {
    fields+=select('category','Categoria',['Honorários','Receita','Despesa'].map(n=>[n,n]))
      +input('amount','Valor (R$)','number',true,row.cents?(row.cents/100).toFixed(2):'','min="0.01" step="0.01" max="999999999.99"');
  }
  if (tracked.includes(kind) || kind==='financeiro') {
    const label = ({prazo:'Vencimento',intimacao:'Publicação',financeiro:'Vencimento'})[kind] || 'Data';
    fields+=`<div class="pair">${input('date',label,'date',true,row.date || date,'min="1900-01-01" max="9999-12-31"')}
      ${['audiencia','tarefa'].includes(kind)?input('time','Horário','time',true,row.time || '09:00'):''}</div>`;
  }
  if (kind==='audiencia') fields+=input('place','Local ou link (opcional)');
  if ([...tracked,'processo','cliente'].includes(kind))
    fields+=select('owner','Responsável',people,row.owner || 'me');
  if (kind==='documento') fields+=`<label>${row.file?'Substituir anexo':'Anexo opcional'} · PDF, JPG, PNG ou TXT até 500 KB
    <input type="file" accept=".jpg,.jpeg,.png,.pdf,.txt" name="upload"></label>`;
  fields+=`<label>Observações (opcional)<textarea name="notes" rows="3" maxlength="2500">${esc(row.notes)}</textarea></label>`;
  const heading = row.id?'Editar '+kinds[kind][0].toLowerCase():'Cadastrar '+kinds[kind][0].toLowerCase();
  show(heading,`<form id="editor" data-kind="${kind}" data-id="${row.id || ''}">
    ${fields}<div class="modal-actions">${btn('close','Cancelar')}<button class="btn primary">Salvar</button></div></form>`);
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
    if (key==='amount') entry.cents=Math.round(Number(value)*100);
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
  if (!save(old ? data.map(r=>r===old?entry:r) : [entry,...data])) return;
  if (schedule.includes(kind)) {
    selected=entry.date;
    week=monday(entry.date);
    agendaKind='';
  }
  query=filter='';
  if (!inScope(entry)) mine=false;
  finish('Registro salvo.');
}

function download(row) {
  if (!allowedFile.test(row.file)) return notify('Arquivo indisponível.');
  const a=document.createElement('a');
  a.download=row.filename;
  a.href=row.file;
  a.click();
}
