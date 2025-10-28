// test.js - carga cuestionarios desde questionnaires.json, muestra preguntas dinámicamente (una por una),
// enseña mensajes de apoyo/información y evalúa resultado al final.
// Integración: incluye <nav id="categoryList"> y contenedores con ids usados abajo.

const DATA_URL = 'questionnaires.json';

let questionnaires = [];
let currentQ = null; // objeto del cuestionario seleccionado
let currentIndex = 0;
let answers = {}; // {qId: selectedOptionIndex}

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
  // marcar active visual
  document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');

  currentQ = questionnaires.find(x => x.id === id);
  currentIndex = 0;
  answers = {};

  // mostrar card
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

  // help message (si existe en pregunta) o mensaje generico por categoria
  const helpEl = document.getElementById('helpMessage');
  helpEl.textContent = q.help || defaultHelpForCategory(currentQ.id, currentIndex);

  // render options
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
      // seleccionar
      answers[q.id] = idx;
      // actualizar selección visual
      optsEl.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
    li.appendChild(btn);
    optsEl.appendChild(li);
  });

  // botones prev/next estado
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
    // Quick exit
    window.location.href = 'https://www.google.com';
  });
}

function onNext() {
  const q = currentQ.questions[currentIndex];
  if (typeof answers[q.id] === 'undefined') {
    // animar y mostrar mensaje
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
    // enviar / evaluar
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
  // sumar puntajes según option.score en JSON
  let total = 0;
  let max = currentQ.maxScore || (currentQ.questions.length * 3);
  let redFlags = [];
  let sectionScores = {}; // not strictly needed, but included
  currentQ.questions.forEach(q => {
    const selIdx = answers[q.id];
    const opt = q.options[selIdx];
    const sc = opt && typeof opt.score === 'number' ? opt.score : 0;
    total += sc;
    // detect red flag: score >=3 or question with specific conditions
    if (sc >= 3) {
      // certain questions are more sensibles: mark as red flag immediately
      redFlags.push({ qid: q.id, text: q.text, answer: opt.text });
    }
  });

  // decidir nivel:
  let nivel = 'bajo';
  if (redFlags.length > 0) nivel = 'alto';
  else {
    const thr = currentQ.thresholds || { low:0, moderate:7, high:16 };
    if (total >= (currentQ.thresholds.high || thr.high)) nivel = 'alto';
    else if (total >= (currentQ.thresholds.moderate || thr.moderate)) nivel = 'moderado';
    else nivel = 'bajo';
  }

  showResult({ total, max, nivel, redFlags });
}

function showResult({ total, max, nivel, redFlags }) {
  document.getElementById('questionCard').hidden = true;
  const rc = document.getElementById('resultCard');
  rc.hidden = false;

  const summary = document.getElementById('resultSummary');
  summary.innerHTML = `<p class="small">Puntaje: <strong>${total}</strong> de ${max}.</p>
  <p class="small">Nivel estimado: <strong>${nivel.toUpperCase()}</strong></p>`;

  // red flags
  if (redFlags.length > 0) {
    const list = redFlags.map(r => `<li><strong>${r.answer}</strong> — ${r.text}</li>`).join('');
    summary.innerHTML += `<div class="result-level" style="background:#fff0f0;border:1px solid rgba(229,57,53,0.12);color:#9b2323">Se detectaron señales importantes:</div><ul>${list}</ul>`;
  }

  // acciones según nivel
  const actions = document.getElementById('resultActions');
  actions.innerHTML = '';
  if (redFlags.length > 0 || nivel === 'alto') {
    summary.innerHTML += `<p class="small"><strong>Recomendación:</strong> Tus respuestas indican riesgo. Si estás en peligro ahora, llama a emergencias.</p>`;
    actions.innerHTML += `<a class="btn-action" href="tel:000">Llamar emergencias</a>`;
    actions.innerHTML += `<a class="btn-action" href="#" id="startChat">Iniciar chat inmediato con asesor</a>`;
  } else if (nivel === 'moderado') {
    summary.innerHTML += `<p class="small">Tus respuestas muestran indicadores que merecen seguimiento. Te ofrecemos hablar con un/a asesor/a.</p>`;
    actions.innerHTML += `<a class="btn-action" href="#" id="startChat">Hablar con asesor</a>`;
    actions.innerHTML += `<a class="btn-action" href="#" id="getResources">Ver recursos</a>`;
  } else {
    summary.innerHTML += `<p class="small">No hay señales claras de riesgo inmediato, pero si te sientes incómoda/o puedes revisar recursos o hablar con un asesor.</p>`;
    actions.innerHTML += `<a class="btn-action" href="#" id="getResources">Ver recursos</a>`;
  }

  // event handlers for actions
  if (document.getElementById('startChat')) {
    document.getElementById('startChat').addEventListener('click', (e) => {
      e.preventDefault();
      openChatSimulated();
    });
  }
  if (document.getElementById('getResources')) {
    document.getElementById('getResources').addEventListener('click', (e) => {
      e.preventDefault();
      showResources();
    });
  }

  // store result locally only with consent (here: prompt). In production, do secure backend.
  setTimeout(() => {
    const consent = confirm('¿Deseas guardar tus respuestas de forma anónima para mejorar el seguimiento?');
    if (consent) {
      const record = {
        id: `${currentQ.id}_${Date.now()}`,
        questionnaire: currentQ.id,
        total, max, nivel, redFlags, timestamp: new Date().toISOString()
      };
      // Guardar en localStorage - en producción enviar a backend seguro
      const key = 'alertaVioleta_records';
      const prev = JSON.parse(localStorage.getItem(key) || '[]');
      prev.push(record);
      localStorage.setItem(key, JSON.stringify(prev));
      alert('Tus respuestas se guardaron localmente (anónimo).');
    }
  }, 800);
}

function openChatSimulated() {
  // placeholder: abre ventana emergente de chat simulado
  alert('Se abre el chat con un/a asesor/a (simulado). En producción conecta aquí a tu backend de chat.');
}

function showResources() {
  // ejemplar: mostrar links de ayuda
  const html = `
    <h4>Recursos recomendados</h4>
    <ul>
      <li><a href="#" target="_blank">Línea local de atención</a></li>
      <li><a href="#" target="_blank">Guía de plan de seguridad</a></li>
      <li><a href="#" target="_blank">Centros de atención psicosocial</a></li>
    </ul>`;
  document.getElementById('resultSummary').insertAdjacentHTML('beforeend', html);
}