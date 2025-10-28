/* test-whatsapp.js
   Lógica del cuestionario + modal de contacto que construye un mensaje organizado
   y abre WhatsApp (wa.me) hacia el/los asesor(es) seleccionados.

   CONFIGURACIÓN:
   - ADVISOR_NUMBERS: array con números de asesores (solo dígitos, con código de país, ej. "56912345678").
   - DATA_URL: ruta al JSON questionnaires (igual que antes).
*/

const DATA_URL = 'questionnaires.json';

// Lista de teléfonos de asesor@s (sin +, sin espacios). Ejemplo Chile: 569XXXXXXXX
// Ajusta estos valores a los números reales de tu equipo.
const ADVISOR_NUMBERS = ['573044952240']; // <- reemplaza por número(s) reales

let questionnaires = [];
let currentQ = null;
let currentIndex = 0;
let answers = {};
let lastEvaluation = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadData();
  renderCategoryButtons();
  setupControls();
});

async function loadData() {
  try {
    const res = await fetch(DATA_URL);
    questionnaires = await res.json();
  } catch (e) {
    console.error('No se pudo cargar questionnaires.json', e);
    document.getElementById('intro').innerHTML = '<p class="small">Error cargando cuestionarios. Intenta de nuevo más tarde.</p>';
  }
}

function renderCategoryButtons() {
  const container = document.getElementById('categoryList');
  container.innerHTML = '';
  questionnaires.forEach(q => {
    const btn = document.createElement('button');
    btn.className = 'category-btn';
    btn.textContent = q.title;
    btn.title = q.description;
    btn.addEventListener('click', () => selectCategory(q.id, btn));
    container.appendChild(btn);
  });
}

function selectCategory(id, btnEl) {
  document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');

  currentQ = questionnaires.find(x => x.id === id);
  currentIndex = 0;
  answers = {};

  document.getElementById('intro').hidden = true;
  document.getElementById('questionCard').hidden = false;
  document.getElementById('resultCard').hidden = true;
  renderQuestion();
}

function renderQuestion() {
  if (!currentQ) return;
  const q = currentQ.questions[currentIndex];
  const progress = `${currentIndex + 1} / ${currentQ.questions.length}`;
  document.getElementById('progress').textContent = `Pregunta ${progress}`;
  document.getElementById('questionText').textContent = q.text;

  const helpEl = document.getElementById('helpMessage');
  helpEl.textContent = q.help || defaultHelpForCategory(currentQ.id, currentIndex);

  const optsEl = document.getElementById('optionsList');
  optsEl.innerHTML = '';
  q.options.forEach((opt, idx) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.type = 'button';
    btn.textContent = opt.text;
    if (answers[q.id] === idx) btn.classList.add('selected');
    btn.addEventListener('click', () => {
      answers[q.id] = idx;
      optsEl.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
    li.appendChild(btn);
    optsEl.appendChild(li);
  });

  document.getElementById('prevBtn').disabled = currentIndex === 0;
  document.getElementById('nextBtn').textContent = currentIndex === currentQ.questions.length - 1 ? 'Enviar' : 'Siguiente';
}

function defaultHelpForCategory(catId, idx) {
  const generic = {
    psicologica: [
      "Recuerda: tus emociones importan. Contestar con honestidad ayuda a identificar señales.",
      "Hablar de pequeños hechos a veces revela patrones. Respira y continúa."
    ],
    fisica: ["Si en algún momento sientes que estás en peligro, llama a emergencias ahora.", "Anota fechas o hechos importantes si puedes hacerlo con seguridad."],
    sexual: ["Tu cuerpo y tu consentimiento te pertenecen. Si prefieres no responder, está bien.", "Si te incomoda alguna pregunta, puedes avanzar y pedir orientación luego."],
    economica: ["La independencia económica es clave para la autonomía; anota si te resulta difícil.", "Solicitar asesoría financiera puede ser un primer paso seguro."],
    simbolica: ["Las formas sutiles de control también dañan; validamos lo que sientes.", "Aprender límites saludables ayuda a proteger tu espacio personal."]
  };
  const arr = generic[catId] || ["Tómate tu tiempo. Responde según cómo te sientas."];
  return arr[idx % arr.length];
}

function setupControls() {
  document.getElementById('nextBtn').addEventListener('click', onNext);
  document.getElementById('prevBtn').addEventListener('click', onPrev);
  document.getElementById('quitBtn').addEventListener('click', () => {
    window.location.href = 'https://www.google.com';
  });
}

function onNext() {
  const q = currentQ.questions[currentIndex];
  if (typeof answers[q.id] === 'undefined') {
    const helpEl = document.getElementById('helpMessage');
    helpEl.textContent = 'Por favor selecciona una opción para continuar — tómate tu tiempo.';
    helpEl.style.border = '1px solid rgba(255,120,120,0.6)';
    setTimeout(() => helpEl.style.border = '', 1600);
    return;
  }
  if (currentIndex < currentQ.questions.length - 1) {
    currentIndex++;
    renderQuestion();
  } else {
    evaluateCurrent();
  }
}

function onPrev() {
  if (currentIndex > 0) {
    currentIndex--;
    renderQuestion();
  }
}

function evaluateCurrent() {
  let total = 0;
  let max = currentQ.maxScore || (currentQ.questions.length * 3);
  let redFlags = [];
  currentQ.questions.forEach(q => {
    const selIdx = answers[q.id];
    const opt = q.options[selIdx];
    const sc = opt && typeof opt.score === 'number' ? opt.score : 0;
    total += sc;
    if (sc >= 3) {
      redFlags.push({ qid: q.id, text: q.text, answer: opt.text });
    }
  });

  let nivel = 'bajo';
  if (redFlags.length > 0) nivel = 'alto';
  else {
    const thr = currentQ.thresholds || { low:0, moderate:7, high:16 };
    if (total >= (currentQ.thresholds.high || thr.high)) nivel = 'alto';
    else if (total >= (currentQ.thresholds.moderate || thr.moderate)) nivel = 'moderado';
    else nivel = 'bajo';
  }

  lastEvaluation = { total, max, nivel, redFlags, questionnaire: currentQ.id, questionnaireTitle: currentQ.title || currentQ.id, timestamp: new Date().toISOString() };
  showResult({ total, max, nivel, redFlags });
}

function showResult({ total, max, nivel, redFlags }) {
  document.getElementById('questionCard').hidden = true;
  const rc = document.getElementById('resultCard');
  rc.hidden = false;

  const summary = document.getElementById('resultSummary');
  summary.innerHTML = `<p class="small">Puntaje: <strong>${total}</strong> de ${max}.</p>
  <p class="small">Nivel estimado: <strong>${nivel.toUpperCase()}</strong></p>`;

  if (redFlags.length > 0) {
    const list = redFlags.map(r => `<li><strong>${r.answer}</strong> — ${r.text}</li>`).join('');
    summary.innerHTML += `<div class="result-level" style="background:#fff0f0;border:1px solid rgba(229,57,53,0.12);color:#9b2323">Se detectaron señales importantes:</div><ul>${list}</ul>`;
  }

  const actions = document.getElementById('resultActions');
  actions.innerHTML = '';

  // Contactar por WhatsApp: abrir modal para recoger nombre, teléfono y consentimiento
  actions.innerHTML += `<a class="btn-action" href="#" id="contactAdvisor">Contactar por WhatsApp</a>`;
  actions.innerHTML += `<a class="btn-action" href="#" id="copySummary">Copiar resumen</a>`;

  if (document.getElementById('contactAdvisor')) {
    document.getElementById('contactAdvisor').addEventListener('click', (e) => {
      e.preventDefault();
      openContactModalWhatsApp();
    });
  }
  if (document.getElementById('copySummary')) {
    document.getElementById('copySummary').addEventListener('click', (e) => {
      e.preventDefault();
      copySummaryToClipboard();
    });
  }

  // opción de recursos si nivel no es alto
  if (nivel !== 'alto') {
    actions.innerHTML += `<a class="btn-action" href="#" id="getResources">Ver recursos</a>`;
    document.getElementById('getResources').addEventListener('click', (e) => {
      e.preventDefault();
      showResources();
    });
  }
}

// Construye el texto del resumen que se enviará por WhatsApp
function buildSummaryMessage(payload) {
  // payload: { caseId, questionnaireTitle, total, max, nivel, redFlags, contact }
  const lines = [];
  lines.push('ALERTA VIOLETA - Nuevo caso');
  lines.push(`ID: ${payload.caseId}`);
  lines.push(`Cuestionario: ${payload.questionnaireTitle}`);
  lines.push(`Puntaje: ${payload.total} / ${payload.max} — Nivel: ${payload.nivel.toUpperCase()}`);
  if (payload.redFlags && payload.redFlags.length) {
    lines.push('Señales importantes:');
    payload.redFlags.forEach((r, i) => {
      lines.push(`${i + 1}. ${r.answer} — ${r.text}`);
    });
  } else {
    lines.push('No se detectaron señales críticas en las respuestas.');
  }
  lines.push('---');
  lines.push('Contacto proporcionado por la usuaria:');
  lines.push(`Nombre: ${payload.contact.name || 'No proporcionado'}`);
  lines.push(`Teléfono: ${payload.contact.phone || 'No proporcionado'}`);
  lines.push(`Consentimiento para contactar: ${payload.contact.consent ? 'Sí' : 'No'}`);
  lines.push(`Timestamp: ${payload.timestamp}`);
  lines.push('---');
  lines.push('Por favor priorizar según nivel y comunicarse por WhatsApp. Gracias.');

  return lines.join('\n');
}

// Construye y abre el link wa.me para un número dado
function openWhatsAppToNumber(numberDigitsOnly, message) {
  // numberDigitsOnly debe ser sólo dígitos, con código de país (ej. '56912345678')
  const encoded = encodeURIComponent(message);
  // wa.me link (abre WhatsApp Web / App)
  const url = `https://wa.me/${numberDigitsOnly}?text=${encoded}`;
  window.open(url, '_blank');
}

// Modal que pide datos del usuario para enviar el resumen por WhatsApp
function openContactModalWhatsApp() {
  // Si no hay evaluación previa, no abrir modal
  if (!lastEvaluation) {
    alert('No hay evaluación disponible.');
    return;
  }

  // Crear modal si no existe
  if (document.getElementById('contactModal')) {
    document.getElementById('contactModal').style.display = 'flex';
    return;
  }

  const modal = document.createElement('div');
  modal.id = 'contactModal';
  Object.assign(modal.style, {
    position: 'fixed', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'rgba(0,0,0,0.5)', zIndex: 9999
  });

  modal.innerHTML = `
    <div style="background:#fff;padding:18px;border-radius:12px;max-width:520px;width:92%;">
      <h3 style="margin-top:0;">Contactar asesor por WhatsApp</h3>
      <p class="small">Si autorizas, se abrirá WhatsApp con un mensaje prellenado que incluye un resumen de tu evaluación. El/La asesor/a podrá contactarte por el número que indiques.</p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px;">
        <input id="contactName" placeholder="Tu nombre (opcional)" style="padding:10px;border-radius:8px;border:1px solid #E6EDF8;">
        <input id="contactPhone" placeholder="Número con código de país (ej. 569XXXXXXXX)" style="padding:10px;border-radius:8px;border:1px solid #E6EDF8;">
        <label style="display:flex;gap:8px;align-items:center;"><input id="contactConsent" type="checkbox"> <span class="small">Autorizo que se comparta este resumen con el/la asesor/a para que me contacten por WhatsApp.</span></label>

        <label class="small">Elegir asesor (opcional):</label>
        <div id="advisorList" style="display:flex;gap:8px;flex-wrap:wrap;"></div>

        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;">
          <button id="contactCancel" class="btn ghost">Cancelar</button>
          <button id="contactSend" class="btn primary">Abrir WhatsApp</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  // Render advisors as radio/checkbox options
  const advisorList = document.getElementById('advisorList');
  ADVISOR_NUMBERS.forEach((num, idx) => {
    const label = document.createElement('label');
    label.style.display = 'flex';
    label.style.gap = '6px';
    label.style.alignItems = 'center';
    label.style.padding = '6px 8px';
    label.style.border = '1px solid #E6EDF8';
    label.style.borderRadius = '8px';
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'advisorOption';
    radio.value = num;
    if (idx === 0) radio.checked = true;
    label.appendChild(radio);
    const span = document.createElement('span');
    span.textContent = `Asesor ${idx + 1} (${formatPhonePretty(num)})`;
    label.appendChild(span);
    advisorList.appendChild(label);
  });

  document.getElementById('contactCancel').addEventListener('click', () => {
    modal.style.display = 'none';
  });

  document.getElementById('contactSend').addEventListener('click', () => {
    const name = document.getElementById('contactName').value.trim();
    const phone = document.getElementById('contactPhone').value.trim();
    const consent = document.getElementById('contactConsent').checked;
    if (!phone) {
      alert('Por favor ingresa tu número de teléfono con código de país.');
      return;
    }
    if (!consent) {
      alert('Debes autorizar el contacto para que podamos abrir WhatsApp con tu resumen.');
      return;
    }
    // obtener asesor seleccionado
    const selected = document.querySelector('input[name="advisorOption"]:checked');
    const advisorNumber = selected ? selected.value : ADVISOR_NUMBERS[0];

    // construir payload de resumen
    const payload = {
      caseId: `${currentQ.id}_${Date.now()}`,
      questionnaireTitle: currentQ.title || currentQ.id,
      total: lastEvaluation.total,
      max: lastEvaluation.max,
      nivel: lastEvaluation.nivel,
      redFlags: lastEvaluation.redFlags,
      contact: { name, phone, consent },
      timestamp: lastEvaluation.timestamp
    };

    const message = buildSummaryMessage(payload);

    // normalizar número del asesor (quitar todo excepto dígitos)
    const advisorDigits = String(advisorNumber).replace(/[^\d]/g, '');
    // normalizar phone del usuario para incluirlo en el mensaje (opcional)
    payload.contact.phone = String(phone).replace(/[^\d\+]/g, '');

    // cerrar modal
    modal.style.display = 'none';

    // abrir WhatsApp al asesor con el texto
    openWhatsAppToNumber(advisorDigits, message);

    // opcional: ofrecer al usuario un link directo para abrir WhatsApp al número que puso, si desea
    // (en este flujo el asesor recibe el mensaje; si quieres que la usuaria también lo envíe, podrías abrir wa.me con el número del asesor)
  });
}

// Formatea un teléfono para mostrarlo bonito
function formatPhonePretty(num) {
  const s = String(num);
  // simple: mostrar con prefijo + y separadores por grupos (no es perfecto)
  return '+' + s.replace(/(\d{2})(\d{3})(\d{3})(\d+)/, '$1 $2 $3 $4');
}

// Copiar el resumen al portapapeles (útil si el usuario prefiere escribir o enviar manualmente)
async function copySummaryToClipboard() {
  if (!lastEvaluation) return;
  const payload = {
    caseId: `${currentQ.id}_${Date.now()}`,
    questionnaireTitle: currentQ.title || currentQ.id,
    total: lastEvaluation.total,
    max: lastEvaluation.max,
    nivel: lastEvaluation.nivel,
    redFlags: lastEvaluation.redFlags,
    timestamp: lastEvaluation.timestamp,
    contact: { name: '', phone: '', consent: false }
  };
  const txt = buildSummaryMessage(payload);
  try {
    await navigator.clipboard.writeText(txt);
    alert('Resumen copiado al portapapeles. Puedes pegarlo en WhatsApp o compartirlo con quien prefieras.');
  } catch (err) {
    alert('No fue posible copiar automáticamente; puedes seleccionarlo manualmente.');
  }
}

function showResources() {
  const html = `
    <h4>Recursos recomendados</h4>
    <ul>
      <li><a href="#" target="_blank">Línea local de atención</a></li>
      <li><a href="#" target="_blank">Guía de plan de seguridad</a></li>
      <li><a href="#" target="_blank">Centros de atención psicosocial</a></li>
    </ul>`;
  document.getElementById('resultSummary').insertAdjacentHTML('beforeend', html);
}