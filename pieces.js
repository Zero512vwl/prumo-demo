'use strict';

const templates = {
  'Juntada de documentos':'[Parte], por seu advogado, solicita a juntada de [identificar os documentos].\n\n[Explicar o objeto do pedido e conferir os anexos.]',
  'Manifestação':'[Parte], por seu advogado, apresenta manifestação sobre [indicar o ato].\n\nI. Contexto\n[Descrever os fatos conferidos.]\n\nII. Pedido\n[Redigir o pedido e revisar os fundamentos.]',
  'Requerimento':'[Parte], por seu advogado, requer [especificar o pedido].\n\n[Expor os motivos e os documentos que sustentam o pedido.]'
};
function pieceFields(row) {
  return `<div class="pair"><label>Modelo<select name="template">${options(Object.keys(templates).map(t=>[t,t]),row.template)}</select></label>
    ${btn('template','Preencher modelo','pencil')}</div>
    <label>Texto da peça<textarea required name="body" rows="14" maxlength="60000" placeholder="Escreva ou preencha um modelo acima.">${esc(row.body)}</textarea></label>
    <div>${btn('suggest:draft','Sugerir revisão','sparkles')}</div>`;
}
function fillPiece() {
  const form=document.getElementById('editor');
  const {body,template,title}=form.elements;
  if (body.value.trim() && !window.confirm('Substituir o texto atual pelo modelo?')) return;
  const process=get(form.elements.process.value);
  const client=process && clientOf(process);
  if (!title.value.trim()) title.value=template.value;
  body.value=['Ao juízo de [vara e comarca]','Processo nº '+(process?.number || '[número]'),
    templates[template.value].replace('[Parte]',()=>client?.title || '[Parte]'),
    '[Cidade e data]','[Assinatura e OAB]'].join('\n\n');
  body.focus();
}
function piecePreview(row) {
  return `<article class="paper draft">${esc(row.body)}</article>
    <p>Minuta para conferência. Revise dados, fundamentos e campos pendentes antes de exportar.</p>
    ${canEdit()?`<label class="checkbox review"><input type="checkbox" id="review">Confirmo que o advogado revisou esta versão.</label>
    <div class="actions">
      <button type="button" class="btn" data-export disabled data-do="word:${row.id}">${icon('download',17)}Word (.docx)</button>
      <button type="button" class="btn" data-export disabled data-do="print">${icon('files',17)}Imprimir ou salvar PDF</button>
    </div>`:''}`;
}

function wordFile(row) {
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const ns='http://schemas.openxmlformats.org/';
  const text=row.body.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').split(/\r?\n/);
  const paragraphs=text.map(line=>`<w:p><w:r><w:t xml:space="preserve">${esc(line)}</w:t></w:r></w:p>`).join('');
  const file=fflate.zipSync({
    '[Content_Types].xml':fflate.strToU8(xml+`<Types xmlns="${ns}package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`),
    '_rels/.rels':fflate.strToU8(xml+`<Relationships xmlns="${ns}package/2006/relationships">
      <Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
    'word/document.xml':fflate.strToU8(xml+`<w:document xmlns:w="${ns}wordprocessingml/2006/main"><w:body>${paragraphs}
      <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`)
  });
  const link=document.createElement('a');
  link.download=row.title.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.docx';
  link.href=URL.createObjectURL(new Blob([file],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
