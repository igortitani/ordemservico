// script.js — versão avançada com layout em cinza, logo fixa e QR Code

// ---------- helpers ----------
function formatDateBR(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
function formatFileDate(d = new Date()) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2,'0');
  const dd = String(d.getDate()).padStart(2,'0');
  return `${yyyy}${mm}${dd}`;
}
function sanitizeFileName(s) {
  return (s || 'cliente').replace(/[^a-z0-9_\-]/gi, '_');
}

// default SVG logo (fallback) -> gray phone-like shape with "LOJA"
const DEFAULT_SVG_LOGO = `
<svg xmlns='http://www.w3.org/2000/svg' width='400' height='120'>
  <rect width='100%' height='100%' fill='#f3f4f6'/>
  <g transform='translate(20,10)'>
    <rect x='0' y='0' width='100' height='100' rx='12' fill='#374151'/>
    <rect x='6' y='10' width='88' height='70' rx='8' fill='#f3f4f6'/>
    <text x='140' y='60' font-family='Helvetica,Arial' font-size='36' fill='#374151'>Minha Loja</text>
  </g>
</svg>
`;
const DEFAULT_LOGO_DATAURL = 'data:image/svg+xml;base64,' + btoa(DEFAULT_SVG_LOGO);

// ---------- leitura de arquivo para dataURL ----------
function readFileAsDataURL(file){
  return new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onerror = () => rej('erro leitura');
    reader.onload = () => res(reader.result);
    reader.readAsDataURL(file);
  });
}

// ---------- gerenciamento de serviços ----------
let servicos = [];

function renderServicos() {
  const tbody = document.querySelector('#tabelaServicos tbody');
  tbody.innerHTML = '';
  servicos.forEach((s, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${s.nome}</td>
      <td>${s.desc || ''}</td>
      <td>R$ ${Number(s.valor || 0).toFixed(2)}</td>
      <td><button data-idx="${idx}" class="rem-servico text-sm text-red-600">Remover</button></td>
    `;
    tbody.appendChild(tr);
  });
  // attach remove handlers
  document.querySelectorAll('.rem-servico').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const i = Number(e.target.dataset.idx);
      servicos.splice(i,1);
      renderServicos();
    });
  });
}

function clearServicos() {
  servicos = [];
  renderServicos();
}

// ---------- init DOM ----------
document.addEventListener('DOMContentLoaded', () => {
  // preview logo
  const logoInput = document.getElementById('logoLoja');
  const logoPreview = document.getElementById('logoPreview');
  logoInput.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) { logoPreview.src=''; logoPreview.classList.add('hidden'); return; }
    try {
      const data = await readFileAsDataURL(f);
      logoPreview.src = data;
      logoPreview.classList.remove('hidden');
    } catch (err) {
      console.warn(err);
    }
  });

  // data entrada default hoje
  const entrada = document.getElementById('dataEntrada');
  const hojeISO = new Date().toISOString().slice(0,10);
  if (entrada) entrada.value = hojeISO;

  // adicionar serviço
  document.getElementById('btnAddServico').addEventListener('click', (ev) => {
    ev.preventDefault();
    const nome = document.getElementById('servicoNome').value.trim();
    const desc = document.getElementById('servicoDesc').value.trim();
    const valor = parseFloat(document.getElementById('servicoValor').value || 0);
    if (!nome) return alert('Informe o nome do serviço/peça.');
    servicos.push({ nome, desc, valor });
    document.getElementById('servicoNome').value = '';
    document.getElementById('servicoDesc').value = '';
    document.getElementById('servicoValor').value = '';
    renderServicos();
  });

  document.getElementById('btnLimparServicos').addEventListener('click', (ev) => {
    ev.preventDefault();
    clearServicos();
  });

  // gerar PDF
  document.getElementById('btnGerar').addEventListener('click', gerarPDF);
});

// ---------- geração do PDF (layout avançado em tons de cinza) ----------
async function gerarPDF() {
  // detectar jsPDF constructor
  let jsPDFCtor = null;
  if (window.jspdf && window.jspdf.jsPDF) jsPDFCtor = window.jspdf.jsPDF;
  else if (window.jsPDF) jsPDFCtor = window.jsPDF;
  if (!jsPDFCtor) { alert('jsPDF não encontrado. Verifique include.'); return; }

  // valores do formulário
  const nomeLoja = document.getElementById('nomeLoja').value.trim() || 'Minha Loja';
  const nomeCliente = document.getElementById('nomeCliente').value.trim();
  const telefone = document.getElementById('telefoneCliente').value.trim();
  const email = document.getElementById('emailCliente').value.trim();
  const marca = document.getElementById('marca').value;
  const modelo = document.getElementById('modelo').value.trim();
  const imei = document.getElementById('imei').value.trim();
  const problema = document.getElementById('problema').value.trim();
  const dataEntrada = document.getElementById('dataEntrada').value;
  const dataSaida = document.getElementById('dataSaida').value;
  const garantia = document.getElementById('garantia').value;

  if (!nomeCliente) { alert('Preencha o nome do cliente.'); return; }
  if (!telefone) { alert('Preencha o telefone.'); return; }

  // gera ID da OS
  const idOs = `OS-${Date.now()}`;
  document.getElementById('idOs').value = idOs;

  // lê logo (se houver) ou usa fallback
  let logoData = DEFAULT_LOGO_DATAURL;
  const logoInput = document.getElementById('logoLoja');
  if (logoInput && logoInput.files && logoInput.files[0]) {
    try { logoData = await readFileAsDataURL(logoInput.files[0]); }
    catch (e) { console.warn('erro logo:', e); logoData = DEFAULT_LOGO_DATAURL; }
  }

  // Número de WhatsApp no formato internacional
  const whatsappNumber = '558584224654';
  const whatsappMessage = 'Olá, estou entrando em contato sobre a OS ' + idOs;
  const qrLink = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

  // cria QR code dataURL
  let qrDataUrl = null;
  try {
    qrDataUrl = await QRCode.toDataURL(qrLink, { 
      width: 200, 
      margin: 1, 
      color: { dark: '#111827', light: '#FFFFFF' } 
    });
  } catch (e) {
    console.warn('QR erro', e);
    qrDataUrl = null;
  }

  // cria PDF
  const pdf = new jsPDFCtor({ unit: 'pt', format: 'a4' });
  const w = pdf.internal.pageSize.getWidth();
  const margin = 40;
  let y = 40;

  // top bar
  pdf.setFillColor('#374151');
  pdf.rect(0, 0, w, 72, 'F');

  // logo
  try {
    pdf.addImage(logoData, 'PNG', margin, 10, 120, 60);
  } catch (e) {
    try { pdf.addImage(logoData, margin, 10, 120, 60); } catch (e2) { console.warn('addImage logo falhou', e2); }
  }

  // título
  pdf.setFontSize(18);
  pdf.setTextColor('#ffffff');
  pdf.setFont('helvetica', 'bold');
  pdf.text('ORDEM DE SERVIÇO', w/2, 46, { align: 'center' });

  y = 92;

  // ID e data
  pdf.setFontSize(10);
  pdf.setTextColor('#374151');
  pdf.text(`ID: ${idOs}`, margin, y);
  pdf.text(`Emitido: ${formatDateBR(new Date().toISOString().slice(0,10))}`, w - margin, y, { align: 'right' });
  y += 18;

  // Cliente
  pdf.setDrawColor('#d1d5db');
  pdf.setFillColor('#f8fafc');
  pdf.rect(margin, y, w - margin*2, 56, 'F');
  pdf.setFontSize(11);
  pdf.setTextColor('#111827');
  pdf.setFont('helvetica', 'bold');
  pdf.text('Cliente', margin + 8, y + 16);
  pdf.setFont('helvetica', 'normal');
  pdf.text(`${nomeCliente} — Tel: ${telefone}`, margin + 8, y + 32);
  if (email) pdf.text(email, margin + 8, y + 46);
  y += 70;

  // Aparelho
  pdf.setFillColor('#ffffff');
  pdf.rect(margin, y, w - margin*2, 88, 'F');
  pdf.setFont('helvetica','bold'); pdf.text('Aparelho', margin + 8, y + 16);
  pdf.setFont('helvetica','normal');
  pdf.text(`Marca: ${marca || '-'}`, margin + 8, y + 32);
  pdf.text(`Modelo: ${modelo || '-'}`, margin + 180, y + 32);
  pdf.text(`IMEI: ${imei || '-'}`, margin + 8, y + 48);
  const probWidth = w - margin*2 - 16;
  const problemaLines = pdf.splitTextToSize(problema || '-', probWidth);
  pdf.text('Problema:', margin + 8, y + 68);
  pdf.text(problemaLines, margin + 8, y + 84);
  y += 88 + (problemaLines.length > 1 ? problemaLines.length*12 : 0);

  // Datas/Garantia
  pdf.setFillColor('#f8fafc');
  pdf.rect(margin, y, w - margin*2, 48, 'F');
  pdf.setFont('helvetica','bold');
  pdf.text('Entrada:', margin + 8, y + 16);
  pdf.setFont('helvetica','normal');
  pdf.text(formatDateBR(dataEntrada) || '-', margin + 70, y + 16);
  pdf.setFont('helvetica','bold');
  pdf.text('Saída Prevista:', margin + 200, y + 16);
  pdf.setFont('helvetica','normal');
  pdf.text(formatDateBR(dataSaida) || '-', margin + 300, y + 16);
  pdf.setFont('helvetica','bold');
  pdf.text('Garantia:', margin + 8, y + 36);
  pdf.setFont('helvetica','normal');
  pdf.text(garantia || '-', margin + 70, y + 36);
  y += 64;

  // tabela
  const servRows = servicos.map(s => [s.nome, s.desc || '-', `R$ ${Number(s.valor||0).toFixed(2)}`]);
  const total = servicos.reduce((acc, cur) => acc + (Number(cur.valor)||0), 0);

  if (servRows.length === 0) {
    pdf.setFontSize(10);
    pdf.text('Nenhum serviço/peça adicionado.', margin + 8, y);
    y += 18;
  } else {
    pdf.autoTable({
      startY: y,
      head: [['Serviço/Peça','Descrição','Valor (R$)']],
      body: servRows,
      styles: { font: 'helvetica', fontSize: 10 },
      headStyles: { fillColor: '#e5e7eb', textColor: '#111827' },
      margin: { left: margin, right: margin }
    });
    y = pdf.lastAutoTable.finalY + 8;
  }

  // total
  pdf.setFont('helvetica','bold');
  pdf.text('Total:', w - margin - 120, y + 6);
  pdf.text(`R$ ${Number(total).toFixed(2)}`, w - margin - 40, y + 6);
  y += 36;

  // QR Code
  const qrSize = 110;
  if (qrDataUrl) {
    try { pdf.addImage(qrDataUrl, 'PNG', w - margin - qrSize, y, qrSize, qrSize); } 
    catch (e) { console.warn('qr addImage', e); }
  }

  // texto/link abaixo do QR Code
  const linkY = y + qrSize + 14;
  pdf.setFont('helvetica','normal');
  pdf.setFontSize(10);
  pdf.text('Fale com a loja pelo WhatsApp escaneando o QR code ou acessando:', margin + 8, linkY);
  pdf.setTextColor('#6b7280');
  pdf.text(qrLink, margin + 8, linkY + 15);
  pdf.setTextColor('#111827');

  // assinaturas
  const sigY = linkY + 40;
  const sigW = 220;
  pdf.setLineWidth(0.6);
  pdf.line(margin, sigY, margin + sigW, sigY);
  pdf.line(w/2 + 20, sigY, w/2 + 20 + sigW, sigY);
  pdf.setFontSize(11);
  pdf.text('Assinatura do Cliente', margin + 8, sigY + 16);
  pdf.text('Assinatura da Loja', w/2 + 28, sigY + 16);

  // observações
  pdf.setFontSize(9);
  pdf.setTextColor('#6b7280');
  pdf.text('Observações: A loja não se responsabiliza por dados não salvos. Prazo de avaliação pode variar conforme peça/serviço.', margin, sigY + 48, { maxWidth: w - margin*2 });

  // salva PDF
  const fileName = `OS_${sanitizeFileName(nomeCliente)}_${formatFileDate(new Date())}.pdf`;
  pdf.save(fileName);

  alert('PDF gerado e baixado. ID da OS: ' + idOs + '\nQR link: ' + qrLink);
}
