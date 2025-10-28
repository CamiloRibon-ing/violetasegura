// script.js - comportamiento del test y activación del chat (versión adaptada a layout con sidebar)
// NOTA: Para producción, conecta el chat a un backend seguro (Socket, API, etc.)

const QUESTIONS_URL = 'questions.json';

document.addEventListener('DOMContentLoaded', async () => {
  const testContainer = document.getElementById('test-container');
  const submitBtn = document.getElementById('submit-test');
  const resetBtn = document.getElementById('reset-test');
  const resultEl = document.getElementById('test-result');
  const chatWidget = document.getElementById('chat-widget');
  const chatStatus = document.getElementById('chat-status');
  const startTestBtn = document.getElementById('start-test-btn');
  const connectAdvisorBtn = document.getElementById('connect-advisor');

  let questions = [];
  try {
    const res = await fetch(QUESTIONS_URL);
    questions = await res.json();
  } catch (e) {
    console.error('No se pudo cargar questions.json', e);
    testContainer.innerHTML = '<p class="muted">Error cargando preguntas. Intenta de nuevo más tarde.</p>';
    return;
  }

  const answers = {};
  // render preguntas
  questions.forEach((q, idx) => {
    const qDiv = document.createElement('div');
    qDiv.className = 'question';
    qDiv.id = `q-${idx}`;

    const qTitle = document.createElement('h4');
    qTitle.textContent = `${idx + 1}. ${q.text}`;
    qDiv.appendChild(qTitle);

    const opts = document.createElement('div');
    opts.className = 'options';
    q.options.forEach((opt, oidx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option';
      btn.textContent = opt;
      btn.addEventListener('click', () => {
        Array.from(opts.children).forEach(c => c.classList.remove('selected'));
        btn.classList.add('selected');
        answers[q.id] = oidx;
      });
      opts.appendChild(btn);
    });

    qDiv.appendChild(opts);
    testContainer.appendChild(qDiv);
  });

  function evaluate() {
    let score = 0;
    questions.forEach(q => {
      const sel = answers[q.id];
      if (typeof sel !== 'undefined' && sel === q.correctIndex) score += 1;
    });
    return score;
  }

  function enableChat() {
    chatWidget.classList.remove('disabled');
    chatWidget.setAttribute('aria-hidden', 'false');
    chatStatus.textContent = 'Chat activado. Un/a asesor/a estará disponible.';
    localStorage.setItem('testCompletedAt', new Date().toISOString());
  }

  function disableChat() {
    chatWidget.classList.add('disabled');
    chatWidget.setAttribute('aria-hidden', 'true');
    chatStatus.textContent = 'El chat se activa después de completar la autoevaluación.';
    localStorage.removeItem('testCompletedAt');
  }

  // restaurar si ya completó
  if (localStorage.getItem('testCompletedAt')) {
    enableChat();
    resultEl.textContent = 'Autoevaluación completada anteriormente.';
  }

  submitBtn.addEventListener('click', () => {
    if (Object.keys(answers).length < questions.length) {
      resultEl.textContent = 'Por favor responde todas las preguntas antes de enviar.';
      return;
    }

    const score = evaluate();
    resultEl.textContent = `Puntuación: ${score} / ${questions.length}.`;

    // activar chat siempre; puedes cambiar lógica por criterio
    enableChat();

    // recomendación según puntaje
    const rec = document.createElement('p');
    rec.style.marginTop = '8px';
    if (score >= 7) {
      rec.textContent = 'Tus respuestas muestran señales importantes. Te recomendamos comunicarte con un/a asesor/a lo antes posible.';
      rec.style.color = 'var(--accent)';
    } else if (score >= 4) {
      rec.textContent = 'Hay indicadores de riesgo medio. Considera pedir seguimiento y asesoramiento.';
      rec.style.color = 'var(--primary)';
    } else {
      rec.textContent = 'No se detectaron señales claras, pero si te sientes en riesgo, contacta con un/a asesor/a.';
      rec.style.color = 'var(--teal)';
    }
    resultEl.appendChild(rec);
  });

  resetBtn.addEventListener('click', () => {
    Object.keys(answers).forEach(k => delete answers[k]);
    document.querySelectorAll('.option.selected').forEach(el => el.classList.remove('selected'));
    resultEl.textContent = '';
    disableChat();
  });

  startTestBtn.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('test').scrollIntoView({behavior:'smooth', block:'start'});
  });

  // Chat (simulado)
  const messagesEl = document.getElementById('messages');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-msg');

  function appendMessage(text, who = 'advisor') {
    const wrapper = document.createElement('div');
    wrapper.className = 'msg ' + (who === 'user' ? 'user' : 'advisor');

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = text;

    wrapper.appendChild(bubble);
    messagesEl.appendChild(wrapper);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  sendBtn.addEventListener('click', () => {
    const txt = chatInput.value.trim();
    if (!txt) return;
    appendMessage(txt, 'user');
    chatInput.value = '';

    setTimeout(() => {
      const lower = txt.toLowerCase();
      let reply = 'Gracias por compartir. Un/a asesor/a te responderá pronto.';
      if (lower.includes('cómo') || lower.includes('ayuda')) {
        reply = 'Puedes contarme lo que estés viviendo. Si estás en peligro, por favor llama a emergencias.';
      } else if (lower.includes('riesgo') || lower.includes('peligro')) {
        reply = 'Si estás en peligro, comunícate con los servicios de emergencia y, si quieres, te ayudo a buscar recursos inmediatos.';
      }
      appendMessage(reply, 'advisor');
    }, 900);
  });

  connectAdvisorBtn.addEventListener('click', () => {
    const scoreText = resultEl.textContent || 'No completado';
    const subject = encodeURIComponent('Solicitud de asesoramiento - Prevención y Apoyo');
    const body = encodeURIComponent(`Hola,\n\nSolicito asesoramiento. Resultado de la autoevaluación: ${scoreText}\n\nGracias.`);
    window.location.href = `mailto:asesoria@ejemplo.org?subject=${subject}&body=${body}`;
  });
});


