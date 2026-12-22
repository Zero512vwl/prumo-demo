'use strict';

function installmentDate(first, index) {
  const [y, m, d] = first.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + index, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + index, Math.min(d, last))).toISOString().slice(0,10);
}

function installmentAmount(cents, count, index) {
  return Math.floor(cents / count) + (index < cents % count ? 1 : 0);
}

function deadlineHistory(old, row, reason, actor) {
  const history = old?.history || [];
  const changed = old && old.date !== row.date;
  if (changed && !reason?.trim()) throw Error('Informe o motivo da alteração do vencimento.');
  if (old && !changed && !!old.done === !!row.done) return history;
  const action = !old ? 'Criado' : changed ? 'Reagendado' : row.done ? 'Cumprido' : 'Reaberto';
  return [...history, {action, actor, at:new Date().toISOString(), before:old?.date, date:row.date,
    reason:changed ? reason.trim() : ''}];
}

function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || value<'1900-01-01') return false;
  const t = new Date(value+'T12:00:00Z');
  return !isNaN(t) && t.toISOString().slice(0,10) === value;
}

function checkRelations(rows) {
  const byId = new Map(rows.map(r=>[r.id,r]));
  const numbers = new Set();
  const groups = new Map();
  for (const row of rows) {
    for (const [field,kind] of Object.entries({owner:'equipe',client:'cliente',process:'processo',contract:'contrato'})) {
      if (row[field] && byId.get(row[field])?.kind!==kind) throw Error('Revise os vínculos deste cadastro.');
    }
    if (row.kind==='processo') {
      const n = row.number.trim().toLowerCase();
      if (numbers.has(n)) throw Error('Já existe um processo com este número.');
      numbers.add(n);
    }
    if (row.client && row.process && byId.get(row.process).client!==row.client)
      throw Error('O atendimento deve estar ligado a um processo do mesmo cliente.');
    if (row.contract) {
      const contract=byId.get(row.contract);
      if (row.process!==contract.process || row.category!=='Honorários' || row.kind!=='financeiro')
        throw Error('Confira o contrato das parcelas.');
      const group=groups.get(row.contract) || [];
      group.push(row);
      groups.set(row.contract,group);
    }
  }
  for (const c of rows.filter(r=>r.kind==='contrato')) {
    const group=(groups.get(c.id)||[]).sort((a,b)=>a.part-b.part);
    if (group.length!==c.count || group.some((r,i)=>r.part!==i+1 || r.cents!==installmentAmount(c.cents,c.count,i)
      || r.date!==installmentDate(c.date,i))) throw Error('As parcelas devem corresponder ao contrato de honorários.');
  }
}

if (typeof module !== 'undefined') module.exports={validDay,checkRelations,deadlineHistory,installmentAmount,installmentDate};
