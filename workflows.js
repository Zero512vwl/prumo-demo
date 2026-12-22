'use strict';

function deadlineTimeline(row) {
  if (!row.history?.length) return '<small>Sem alterações registradas até agora.</small>';
  return `<h3 class="related">Histórico do prazo</h3><ol class="timeline">
  ${[...row.history].reverse().map(e=>`<li><small>${esc(new Date(e.at).toLocaleString('pt-BR'))} · ${esc(e.actor)}</small>
    <strong>${esc(e.action)} · ${e.before && e.before!==e.date?esc(shortDate(e.before))+' → ':''}${esc(shortDate(e.date))}</strong>
    <p>${esc(e.reason)}</p></li>`).join('')}</ol>`;
}
const shortDate=day=>day.split('-').reverse().join('/');
const caseGroups=[
  ['Cronologia',[]],['Movimentações',['andamento','intimacao']],['Agenda',['prazo','audiencia','tarefa']],
  ['Documentos',['documento','peca']],['Financeiro',['contrato','financeiro']],['Atendimento',['mensagem']]
];
function caseDetails(row) {
  const next=all('prazo').filter(p=>p.process===row.id && !p.done).sort(byDate)[0];
  const extra=['tarefa','audiencia','documento','peca','financeiro','contrato'];
  show('Processo',`<header class="case-head">
    <div><h3>${esc(row.title)} ${tag(...rowStatus(row))}</h3><p>${esc([row.court,row.number].filter(Boolean).join(' · '))}</p></div>
    ${canEdit()?`<div class="actions">${ib('edit:'+row.id,'pencil','Editar processo')}${ib('toggle:'+row.id,row.done?'refresh-cw':'briefcase-business',row.done?'Reabrir processo':'Arquivar processo')}${ib('delete:'+row.id,'trash-2','Excluir processo','danger')}</div>`:''}
    </header>
    <div class="case-people"><button data-do="open:${row.client}"><small>Cliente</small>${esc(clientOf(row)?.title)}</button>
      <div><small>Responsável</small>${esc(get(row.owner)?.title || 'Sem responsável')}</div>
      <div><small>Primeiro prazo em aberto</small>${next?`<button data-do="open:${next.id}">${shortDate(next.date)} ${tag(...rowStatus(next))}</button>`:'Nenhum'}</div></div>
    ${row.notes?`<p class="case-notes">${esc(row.notes)}</p>`:''}
    <div class="actions case-actions">${canEdit() && !row.done?
      btn('deadline:'+row.id,'Criar prazo','calendar-plus','primary')+btn('attach:andamento','Movimentação','plus')+
      `<button type="button" class="btn" data-do="case-tools" aria-expanded="false" aria-controls="case-tools">${icon('plus',16)}Mais registros</button>`:''}
      ${btn('case-chat:'+row.id,'Abrir atendimento','message-circle')}</div>
    <div id="case-tools" hidden><div class="actions">${extra.map(k=>btn('attach:'+k,kinds[k][0],kinds[k][2])).join('')}</div></div>
    ${casePanel(row)}`);
  modal.classList.add('wide');
}
function casePanel(row,index=0) {
  const group=caseGroups[index][1];
  const rows=data.filter(r=>r.process===row.id && (!group.length || group.includes(r.kind))).sort((a,b)=>byDate(b,a));
  if (index===2) rows.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||byDate(a,b));
  return `<section id="case" data-id="${row.id}">
    <h3 class="related">Histórico do processo</h3>
    <div class="actions tabs">${caseGroups.map(([label],i)=>`<button class="btn ${index===i?'primary':''}" aria-pressed="${index===i}" data-do="case-group:${i}">${label}</button>`).join('')}</div>
    ${group.includes('financeiro')?`<p class="answer">Saldo liquidado · <strong>${money(sum(rows.filter(r=>r.kind==='financeiro' && r.done)))}</strong></p>`:''}
    <ol class="timeline">${rows.map(r=>`<li><small>${esc(shortDate(r.date))} · ${r.kind==='mensagem'?(r.internal?'Nota interna':'Atendimento'):kinds[r.kind][0]}</small>
      ${r.kind==='mensagem'?`<p>${esc(r.title)}</p>`:rowView(r)}
      ${r.kind==='andamento'?`<p>${esc(r.notes)}</p>`:''}</li>`).join('')}
      ${!index?`<li><small>${esc(shortDate(row.date))}</small><strong>Cadastro do processo</strong></li>`:''}</ol>
    ${index && !rows.length?empty('Nenhum registro nesta seção.'):''}</section>`;
}

function validContract(c) {
  return Number.isSafeInteger(c.count) && c.count>=1 && c.count<=120 && Number.isSafeInteger(c.cents)
    && c.cents>=c.count && validDay(c.date) && validDay(installmentDate(c.date,c.count-1));
}
function installments(contract) {
  return Array.from({length:contract.count},(_,i)=>({
    id:crypto.randomUUID(),kind:'financeiro',category:'Honorários',contract:contract.id,process:contract.process,
    part:i+1,date:installmentDate(contract.date,i),cents:installmentAmount(contract.cents,contract.count,i),
    title:contract.title.slice(0,112)+' · '+(i+1)+'/'+contract.count
  }));
}
function previewPlan(form) {
  const fields=new FormData(form);
  const contract={count:Number(fields.get('count')),cents:Math.round(Number(fields.get('amount'))*100),date:fields.get('date'),title:''};
  document.getElementById('plan').innerHTML=validContract(contract)?installments(contract).map(r=>
    `<small>Parcela ${r.part} · ${shortDate(r.date)} · ${money(r.cents)}</small>`).join(''):'';
}
function financeReport(month='') {
  const rows=all('financeiro').filter(r=>r.date.startsWith(month));
  const paid=rows.filter(r=>r.done), late=rows.filter(r=>!r.done && diff(r.date)<0 && r.category!=='Despesa').sort(byDate);
  return `<div class="totals">${[['Recebido',sum(paid.filter(r=>r.category!=='Despesa'))],
    ['Despesas pagas',-sum(paid.filter(r=>r.category==='Despesa'))],['A receber em atraso',sum(late)]].map(([label,value])=>
    `<div><small>${label}</small><h2>${money(value||0)}</h2></div>`).join('')}</div>
    <h3 class="related">Inadimplência</h3>${rowsView(late,true,'Sem recebimentos em atraso.')}`;
}

function invoice(row) {
  const client=clientOf(row);
  const issuer=office?.office || 'Prumo · Demonstração';
  const body=`<article class="paper"><small>${esc(issuer)} · Documento não fiscal</small>
    <h2>Fatura #${esc(row.id.slice(0,8).toUpperCase())}</h2>
    <p>${esc(client?.title || 'Cliente não vinculado')}</p><p>${esc(get(row.process)?.number)}</p>
    <hr><h3>${esc(row.title)}</h3><p>Vencimento em ${shortDate(row.date)}</p>
    <h2>${money(row.cents)}</h2><p>${row.done?'Liquidada':'Em aberto'}</p></article>`;
  show('Fatura',body+`<div class="modal-actions">${btn('open:'+row.id,'Voltar')}${btn('print','Imprimir ou salvar PDF','download','primary')}</div>`);
}
function printPaper() {
  const sheet=modal.querySelector('.paper').cloneNode(true);
  sheet.id='print-sheet';
  document.body.append(sheet);
  try {window.print();} finally {sheet.remove();}
}

async function workflow(action,value,button) {
  const row=get(value);
  switch(action) {
    case 'wa-link': messageLink(row);break;
    case 'wa-reply': replyDialog(row);break;
    case 'refresh': {
      if (document.querySelector('#message input')?.value && !window.confirm('Descartar o rascunho e atualizar os atendimentos?')) break;
      const state=await api('session');
      if (state?.self===selfId) {acceptOffice(state);render();}
      else if (state) location.reload();
      break;
    }
    case 'case-tools': {
      const tools=document.getElementById('case-tools');
      tools.hidden=!tools.hidden;
      button.setAttribute('aria-expanded',String(!tools.hidden));
      break;
    }
    case 'case-group': {
      const section=document.getElementById('case');
      section.outerHTML=casePanel(get(section.dataset.id),Number(value));
      break;
    }
    case 'case-chat': chatId=row.client;chatProcess=row.id;navigate('whatsapp');break;
    case 'attach': {
      const process=get(document.getElementById('case').dataset.id);
      editor(value,{process:process.id,owner:process.owner});
      break;
    }
    case 'contracts': show('Contratos de honorários',newButton('contrato')+rowsView(all('contrato'),true,'Cadastre um contrato para gerar as parcelas.'));break;
    case 'invoice': invoice(row);break;
    case 'print': if (!button.disabled) printPaper();break;
    case 'word': if (!button.disabled) wordFile(row);break;
    case 'template': fillPiece();break;
    case 'quick': document.querySelector('#message input').value=quickReplies[value][1];document.querySelector('#message input').focus();break;
    case 'suggest': prepareSuggestion(value,button);break;
    case 'generate': await generateSuggestion(button);break;
    case 'accept': useSuggestion(button);break;
    case 'dismiss': button.closest('.proposal').remove();break;
  }
}
