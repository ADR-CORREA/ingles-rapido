/* ============================================================
   app.js — Interface do "Inglês Rápido"
   Modos de estudo (intercalados = método "interleaving"):
   - flash   : flashcard (apresenta / recordação ativa)
   - quiz    : múltipla escolha (efeito de testagem)
   - type    : digitar a tradução (produção ativa)
   - cloze   : completar a frase (input em contexto)
   - listen  : ouvir e identificar (compreensão auditiva)
   ============================================================ */

(() => {
  "use strict";

  /* ---- Índice de todos os cards ---- */
  const ALL = [];
  DATA.modulos.forEach((mod) => {
    mod.cards.forEach((card, i) => {
      card.id = mod.id + "::" + i;
      card.modId = mod.id;
      card.modCor = mod.cor;
      card.modNome = mod.nome;
      ALL.push(card);
    });
  });

  const $ = (sel) => document.querySelector(sel);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const app = $("#app");

  /* ---- Estado ---- */
  let session = null;
  let selectedMode = localStorage.getItem("ir_mode") || "misto";

  /* ================= utilidades ================= */
  function shuffleSeed(arr, seed) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = ((i * (seed + 13)) + seed * 7 + 5) % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function normalize(s) {
    return (s || "").toLowerCase().trim().replace(/\s+/g, " ").replace(/[.,;:!?'"]+$/g, "");
  }
  // comparação de frase inteira: ignora TODA pontuação e caixa
  function normalizeSentence(s) {
    return (s || "").toLowerCase().replace(/[.,;:!?"'’“”]/g, "").replace(/\s+/g, " ").trim();
  }
  function typeable(card) { return !card.front.includes("/"); }
  function clozeable(card) {
    return !card.front.includes("/") && card.ex.toLowerCase().includes(card.front.toLowerCase());
  }
  function buildable(card) {
    const n = card.ex.split(/\s+/).filter(Boolean).length;
    return n >= 3 && n <= 9;
  }
  function getDistractors(card, n) {
    const seed = ALL.indexOf(card) + 1;
    let arr = shuffleSeed(ALL.filter((c) => c.back !== card.back), seed);
    arr.sort((a, b) => ((b.modId === card.modId) - (a.modId === card.modId)));
    return arr.slice(0, n).map((c) => c.back);
  }
  function audioBtn(text, cls, slow) {
    const b = el("button", "audio-btn" + (cls ? " " + cls : ""), "🔊");
    b.title = "Ouvir pronúncia";
    b.onclick = (e) => { e.stopPropagation(); slow ? Audio.slow(text) : Audio.speak(text); };
    if (!Audio.isSupported()) b.style.display = "none";
    return b;
  }

  /* ================= TELA: INÍCIO ================= */
  function renderHome() {
    SRS.refreshStreak();
    const s = SRS.stats();
    const dueAll = SRS.dueCards(ALL, 999).length;
    app.innerHTML = "";

    const header = el("header", "home-header");
    header.innerHTML = `
      <div class="brand">
        <span class="logo">🚀</span>
        <div>
          <h1>Inglês Rápido</h1>
          <p class="tagline">Vocabulário de programação · 5 métodos comprovados</p>
        </div>
      </div>`;
    app.appendChild(header);

    const statsRow = el("section", "stats-row");
    statsRow.innerHTML = `
      <div class="stat-chip"><span class="big">${s.streak}🔥</span><span>dias seguidos</span></div>
      <div class="stat-chip"><span class="big">${dueAll}</span><span>para revisar</span></div>
      <div class="stat-chip"><span class="big">${countMastered()}</span><span>dominados</span></div>
      <div class="stat-chip"><span class="big">${s.totalReviews}</span><span>revisões totais</span></div>`;
    app.appendChild(statsRow);

    // Seletor de modo
    const modeWrap = el("section", "mode-select");
    modeWrap.innerHTML = `<span class="mode-label">Como você quer estudar?</span>`;
    const modes = [
      ["misto", "🎲 Misto", "intercala todos (recomendado)"],
      ["flash", "🃏 Flashcard", "vira o card"],
      ["quiz", "✅ Quiz", "múltipla escolha"],
      ["type", "⌨️ Digitar", "escreve a palavra"],
      ["build", "🧩 Construir", "monta a frase"],
      ["sentence", "📝 Frase", "escreve a frase"],
      ["listen", "👂 Ouvir", "áudio"],
    ];
    const seg = el("div", "mode-seg");
    modes.forEach(([id, label, hint]) => {
      const b = el("button", "mode-opt" + (selectedMode === id ? " active" : ""), `<b>${label}</b><span>${hint}</span>`);
      b.onclick = () => { selectedMode = id; localStorage.setItem("ir_mode", id); renderHome(); };
      seg.appendChild(b);
    });
    modeWrap.appendChild(seg);
    app.appendChild(modeWrap);

    const reviewBtn = el("button", "cta-review");
    reviewBtn.innerHTML = dueAll > 0
      ? `▶️ Revisar tudo que está pendente <b>(${dueAll})</b>`
      : `✅ Tudo revisado por hoje! Estude um módulo abaixo`;
    reviewBtn.disabled = dueAll === 0;
    reviewBtn.onclick = () => startSession(SRS.dueCards(ALL, 20), "Revisão geral");
    app.appendChild(reviewBtn);

    const grid = el("section", "modules-grid");
    DATA.modulos.forEach((mod) => grid.appendChild(moduleCard(mod)));
    app.appendChild(grid);

    const footer = el("footer", "home-footer");
    footer.innerHTML = `
      <button id="techBtn" class="link-btn">📚 Os 6 métodos (a ciência)</button>
      <button id="resetBtn" class="link-btn danger">↺ Zerar progresso</button>`;
    app.appendChild(footer);
    $("#techBtn").onclick = showScience;
    $("#resetBtn").onclick = () => {
      if (confirm("Tem certeza? Isso apaga TODO o seu progresso de estudo.")) { SRS.reset(); renderHome(); }
    };
  }

  function countMastered() { return ALL.filter((c) => SRS.isMastered(c.id)).length; }

  function moduleCard(mod) {
    const p = SRS.moduleProgress(mod.cards);
    const pct = Math.round((p.mastered / p.total) * 100);
    const due = SRS.dueCards(mod.cards, 999).length;
    const card = el("button", "mod-card");
    card.style.setProperty("--mod-color", mod.cor);
    card.innerHTML = `
      <div class="mod-top"><span class="mod-icon">${mod.icone}</span><span class="mod-trilho">Trilho ${mod.trilho}</span></div>
      <h3>${mod.nome}</h3>
      <p class="mod-desc">${mod.desc}</p>
      <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div class="mod-meta">
        <span>${p.mastered}/${p.total} dominados</span>
        ${due > 0 ? `<span class="due-badge">${due} p/ revisar</span>` : `<span class="ok-badge">em dia</span>`}
      </div>`;
    card.onclick = () => {
      const queue = SRS.dueCards(mod.cards, 10);
      if (queue.length === 0) startSession(shuffleSeed(mod.cards, 3).slice(0, 10), mod.nome + " (revisão livre)");
      else startSession(queue, mod.nome);
    };
    return card;
  }

  /* ================= SESSÃO ================= */
  function startSession(queue, titulo) {
    if (!queue || queue.length === 0) return;
    session = { queue: queue.slice(), titulo, done: 0, total: queue.length, novos: 0, step: 0 };
    renderCard();
  }

  function modeFor(card, step) {
    const c = SRS.getCard(card.id);
    const isNew = c.reps === 0 && c.lapses === 0;
    let m;
    if (selectedMode === "misto") {
      if (isNew) m = "flash";
      else m = ["quiz", "type", "cloze", "build", "sentence", "listen"][step % 6];
    } else {
      m = selectedMode;
    }
    if (m === "listen" && !Audio.isSupported()) m = "quiz";
    if (m === "cloze" && !clozeable(card)) m = typeable(card) ? "type" : "quiz";
    if (m === "build" && !buildable(card)) m = "quiz";
    if (m === "type" && !typeable(card)) m = "quiz";
    return m;
  }

  function renderCard() {
    if (!session.queue.length) return renderSummary();
    const card = session.queue[0];
    const mode = modeFor(card, session.step);
    app.innerHTML = "";
    app.appendChild(studyTop());
    app.appendChild(studyTag(card, mode));
    if (mode === "flash") renderFlash(card);
    else if (mode === "quiz") renderChoice(card, "quiz");
    else if (mode === "listen") renderChoice(card, "listen");
    else if (mode === "type") renderType(card, "type");
    else if (mode === "cloze") renderType(card, "cloze");
    else if (mode === "sentence") renderSentence(card);
    else if (mode === "build") renderBuild(card);
  }

  function studyTop() {
    const progress = Math.round((session.done / session.total) * 100);
    const top = el("div", "study-top");
    top.innerHTML = `
      <button class="back-btn" id="backBtn">✕</button>
      <div class="study-progress"><div class="study-progress-fill" style="width:${progress}%"></div></div>
      <span class="study-count">${session.done}/${session.total}</span>`;
    setTimeout(() => { const b = $("#backBtn"); if (b) b.onclick = renderHome; }, 0);
    return top;
  }
  const MODE_NAME = { flash: "🃏 Flashcard", quiz: "✅ Quiz", type: "⌨️ Digitar", cloze: "✍️ Completar", build: "🧩 Construir", sentence: "📝 Frase", listen: "👂 Ouvir" };
  function studyTag(card, mode) {
    const tag = el("div", "study-tag");
    tag.innerHTML = `<span class="dot" style="background:${card.modCor}"></span>${card.modNome}<span class="mode-pill">${MODE_NAME[mode]}</span>`;
    return tag;
  }

  /* -------- FLASHCARD -------- */
  function renderFlash(card) {
    const flip = el("div", "flashcard");
    flip.innerHTML = `
      <div class="flashcard-inner">
        <div class="flashcard-face front">
          <span class="card-emoji">${card.emoji}</span>
          <span class="hint-label">inglês</span>
          <h2 class="term">${card.front}</h2>
          <p class="pron">/${card.pron}/</p>
          <p class="tap-hint">toque para ver o significado</p>
        </div>
        <div class="flashcard-face back" style="--accent:${card.modCor}">
          <span class="hint-label">português</span>
          <h2 class="meaning">${card.back}</h2>
          <div class="example"><p class="ex-en">“${card.ex}”</p><p class="ex-pt">${card.exPt}</p></div>
          <p class="explica">📖 ${card.explica}</p>
        </div>
      </div>`;
    // botões de áudio
    flip.querySelector(".front").appendChild(audioBtn(card.front, "on-card"));
    flip.querySelector(".back").appendChild(audioBtn(card.ex, "on-card", true)); // frase: devagar por padrão
    app.appendChild(flip);

    let flipped = false;
    const grade = el("div", "grade-row");
    grade.innerHTML = `
      <button class="grade-btn again" data-q="0"><b>Errei</b><span>de novo</span></button>
      <button class="grade-btn hard" data-q="3"><b>Difícil</b><span>~2 dias</span></button>
      <button class="grade-btn good" data-q="4"><b>Bom</b><span>+ tempo</span></button>
      <button class="grade-btn easy" data-q="5"><b>Fácil</b><span>+ tempo</span></button>`;
    const doFlip = () => {
      if (flipped) return;
      flipped = true; flip.classList.add("flipped"); grade.classList.add("visible");
      Audio.speak(card.front);
    };
    flip.onclick = (e) => { if (e.target.closest(".audio-btn")) return; doFlip(); };
    app.appendChild(grade);
    grade.querySelectorAll(".grade-btn").forEach((btn) => {
      btn.onclick = () => finishCard(card, parseInt(btn.dataset.q, 10));
    });
    document.onkeydown = (e) => {
      if (!flipped && (e.key === " " || e.key === "Enter")) { e.preventDefault(); doFlip(); }
      else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        finishCard(card, { "1": 0, "2": 3, "3": 4, "4": 5 }[e.key]);
      }
    };
  }

  /* -------- QUIZ / OUVIR (múltipla escolha) -------- */
  function renderChoice(card, mode) {
    const isListen = mode === "listen";
    const seed = ALL.indexOf(card) + session.step;
    const options = shuffleSeed([card.back, ...getDistractors(card, 3)], seed);

    const stem = el("div", "choice-stem");
    if (isListen) {
      stem.innerHTML = `<p class="choice-instr">Ouça e escolha o significado</p>`;
      const big = el("button", "big-audio", "🔊");
      big.onclick = () => Audio.speak(card.front);
      stem.appendChild(big);
      const slowB = el("button", "slow-audio", "🐢 devagar");
      slowB.onclick = () => Audio.slow(card.front);
      stem.appendChild(slowB);
      Audio.speak(card.front);
    } else {
      stem.innerHTML = `<p class="choice-instr">O que significa?</p>
        <div class="choice-term"><span class="card-emoji small">${card.emoji}</span><h2 class="term">${card.front}</h2><p class="pron">/${card.pron}/</p></div>`;
      stem.querySelector(".choice-term").appendChild(audioBtn(card.front));
    }
    app.appendChild(stem);

    const opts = el("div", "options");
    options.forEach((opt) => {
      const b = el("button", "option", opt);
      b.onclick = () => {
        const correct = opt === card.back;
        opts.querySelectorAll(".option").forEach((o) => {
          o.disabled = true;
          if (o.textContent === card.back) o.classList.add("correct");
        });
        if (!correct) b.classList.add("wrong");
        showFeedback(card, correct);
      };
      opts.appendChild(b);
    });
    app.appendChild(opts);
    document.onkeydown = (e) => {
      const i = parseInt(e.key, 10) - 1;
      const btns = opts.querySelectorAll(".option");
      if (i >= 0 && i < btns.length && !btns[i].disabled) btns[i].click();
    };
  }

  /* -------- DIGITAR / COMPLETAR -------- */
  function renderType(card, mode) {
    const isCloze = mode === "cloze";
    const stem = el("div", "type-stem");
    if (isCloze) {
      const re = new RegExp(card.front.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const blanked = card.ex.replace(re, "_____");
      stem.innerHTML = `
        <p class="choice-instr">Complete a frase</p>
        <p class="cloze-sentence">${blanked}</p>
        <p class="cloze-hint">dica (significado): <b>${card.back}</b></p>`;
    } else {
      stem.innerHTML = `
        <p class="choice-instr">Como se diz em inglês?</p>
        <div class="choice-term"><span class="card-emoji small">${card.emoji}</span><h2 class="meaning">${card.back}</h2></div>`;
    }
    app.appendChild(stem);

    const form = el("form", "type-form");
    form.innerHTML = `
      <input type="text" class="type-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="digite em inglês..." />
      <button type="submit" class="type-submit">Verificar</button>
      <button type="button" class="type-skip" id="dontknow">não sei</button>`;
    app.appendChild(form);
    const input = form.querySelector(".type-input");
    setTimeout(() => input.focus(), 50);

    const check = (gaveUp) => {
      const correct = !gaveUp && normalize(input.value) === normalize(card.front);
      input.disabled = true;
      form.querySelector(".type-submit").disabled = true;
      showFeedback(card, correct, gaveUp ? null : input.value);
    };
    form.onsubmit = (e) => { e.preventDefault(); if (!input.disabled) check(false); };
    form.querySelector("#dontknow").onclick = () => check(true);
  }

  /* -------- ESCREVER A FRASE INTEIRA -------- */
  function renderSentence(card) {
    const stem = el("div", "type-stem");
    stem.innerHTML = `
      <p class="choice-instr">Escreva a frase inteira em inglês</p>
      <div class="choice-term"><span class="card-emoji small">${card.emoji}</span></div>
      <p class="sentence-prompt">${card.exPt}</p>
      <p class="cloze-hint">termo-chave: <b>${card.front}</b> = ${card.back}</p>`;
    app.appendChild(stem);

    const form = el("form", "type-form");
    form.innerHTML = `
      <textarea class="sentence-input" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="escreva a frase em inglês..."></textarea>
      <button type="submit" class="type-submit">Verificar</button>
      <button type="button" class="type-skip" id="dontknow">não sei / mostrar resposta</button>`;
    app.appendChild(form);
    const input = form.querySelector(".sentence-input");
    setTimeout(() => input.focus(), 50);

    const check = (gaveUp) => {
      const correct = !gaveUp && normalizeSentence(input.value) === normalizeSentence(card.ex);
      input.disabled = true;
      form.querySelector(".type-submit").disabled = true;
      showFeedback(card, correct, gaveUp ? null : input.value, true);
    };
    // Ctrl+Enter ou botão envia (Enter simples quebra linha no textarea)
    form.onsubmit = (e) => { e.preventDefault(); if (!input.disabled) check(false); };
    input.onkeydown = (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (!input.disabled) check(false); } };
    form.querySelector("#dontknow").onclick = () => check(true);
  }

  /* -------- CONSTRUIR A FRASE (banco de palavras) -------- */
  function renderBuild(card) {
    const tokens = card.ex.split(/\s+/).map((w) => w.replace(/[.,;:!?"'’“”]/g, "")).filter(Boolean);
    const items = tokens.map((w, i) => ({ id: i, word: w }));
    let bank = shuffleSeed(items, ALL.indexOf(card) + 7).map((it) => it.id);
    let answer = [];
    const wordById = (id) => items[id].word;

    const stem = el("div", "type-stem");
    stem.innerHTML = `
      <p class="choice-instr">Monte a frase em inglês</p>
      <div class="choice-term"><span class="card-emoji small">${card.emoji}</span></div>
      <p class="sentence-prompt">${card.exPt}</p>`;
    app.appendChild(stem);

    const answerZone = el("div", "build-answer");
    const bankZone = el("div", "build-bank");
    const actions = el("form", "type-form");
    actions.innerHTML = `
      <button type="button" class="type-submit" id="buildCheck" disabled>Verificar</button>
      <button type="button" class="type-skip" id="dontknow">não sei / mostrar resposta</button>`;
    app.appendChild(answerZone); app.appendChild(bankZone); app.appendChild(actions);

    function redraw() {
      answerZone.innerHTML = answer.length ? "" : '<span class="build-placeholder">toque nas palavras abaixo na ordem certa…</span>';
      answer.forEach((id, pos) => {
        const chip = el("button", "build-chip placed", wordById(id));
        chip.type = "button";
        chip.onclick = () => { answer.splice(pos, 1); bank.push(id); redraw(); };
        answerZone.appendChild(chip);
      });
      bankZone.innerHTML = "";
      bank.forEach((id) => {
        const chip = el("button", "build-chip", wordById(id));
        chip.type = "button";
        chip.onclick = () => { bank = bank.filter((x) => x !== id); answer.push(id); redraw(); };
        bankZone.appendChild(chip);
      });
      $("#buildCheck").disabled = bank.length > 0; // só habilita quando todas as palavras forem usadas
    }
    redraw();

    const check = (gaveUp) => {
      const built = answer.map(wordById).join(" ");
      const correct = !gaveUp && normalizeSentence(built) === normalizeSentence(card.ex);
      app.querySelectorAll(".build-chip").forEach((c) => (c.disabled = true));
      $("#buildCheck").disabled = true;
      showFeedback(card, correct, gaveUp ? null : (built || "—"), true);
    };
    $("#buildCheck").onclick = () => check(false);
    $("#dontknow").onclick = () => check(true);
  }

  /* -------- FEEDBACK (com explicação + áudio) -------- */
  function showFeedback(card, correct, userTyped, isSentence) {
    document.onkeydown = null;
    if (correct) Audio.speak(card.front);
    const fb = el("div", "feedback " + (correct ? "ok" : "no"));
    const head = correct ? "✅ Correto!" : "❌ Quase!";
    const yourTry = (!correct && userTyped) ? `<p class="fb-yours">você escreveu: <span>${userTyped}</span></p>` : "";
    fb.innerHTML = `
      <div class="fb-head">${head}</div>
      <div class="fb-term">
        <span class="card-emoji">${card.emoji}</span>
        <div class="fb-info">
          <div class="fb-front"><b>${card.front}</b></div>
          <div class="fb-pron">/${card.pron}/ — ${card.back}</div>
        </div>
      </div>
      ${yourTry}
      <p class="fb-ex"><span class="fb-ex-en">“${card.ex}”</span><br><span class="ex-pt">${card.exPt}</span></p>
      <p class="explica">📖 ${card.explica}</p>`;
    fb.querySelector(".fb-front").appendChild(audioBtn(card.front));
    fb.querySelector(".fb-ex-en").appendChild(audioBtn(card.ex, "", true)); // frase: devagar
    const cont = el("button", "cta-review fb-continue", "Continuar →");
    // acerto = qualidade 4 (Bom); erro = 0 (Errei, reaparece)
    cont.onclick = () => finishCard(card, correct ? 4 : 0);
    fb.appendChild(cont);
    app.appendChild(fb);
    setTimeout(() => cont.scrollIntoView({ behavior: "smooth", block: "nearest" }), 30);
    document.onkeydown = (e) => { if (e.key === "Enter") finishCard(card, correct ? 4 : 0); };
  }

  /* -------- avança a sessão -------- */
  function finishCard(card, quality) {
    document.onkeydown = null;
    const wasNew = SRS.getCard(card.id).reps === 0 && SRS.getCard(card.id).lapses === 0;
    SRS.rate(card.id, quality);
    session.queue.shift();
    session.step++;
    if (quality < 3) {
      session.queue.push(card); // erro → reforço no fim da fila
    } else {
      session.done++;
      if (wasNew) session.novos++;
    }
    renderCard();
  }

  /* ================= RESUMO ================= */
  function renderSummary() {
    const s = SRS.stats();
    app.innerHTML = "";
    const box = el("div", "summary");
    box.innerHTML = `
      <div class="summary-emoji">🎉</div>
      <h2>Sessão concluída!</h2>
      <p class="summary-sub">${session.titulo}</p>
      <div class="summary-stats">
        <div><span class="big">${session.done}</span><span>cards revisados</span></div>
        <div><span class="big">${session.novos}</span><span>termos novos</span></div>
        <div><span class="big">${s.streak}🔥</span><span>dias seguidos</span></div>
      </div>
      <p class="summary-tip">💪 A repetição espaçada vai te lembrar destes cards nos próximos dias, no momento certo de esquecer. Volte amanhã para manter a sequência!</p>
      <button class="cta-review" id="homeBtn">Voltar ao início</button>`;
    app.appendChild(box);
    $("#homeBtn").onclick = renderHome;
    session = null;
  }

  /* ================= A CIÊNCIA ================= */
  function showScience() {
    app.innerHTML = "";
    const box = el("div", "science");
    box.innerHTML = `
      <button class="back-btn-text" id="sciBack">← voltar</button>
      <h2>📚 Os 6 métodos por trás do app</h2>
      <p class="science-intro">Nada aqui é achismo. Estas são as técnicas com <b>maior evidência científica</b> em aprendizagem (Ebbinghaus, Roediger, Krashen, Dunlosky 2013):</p>
      <div class="science-item"><h3>1. Repetição Espaçada (SRS)</h3><p>Cada card reaparece pouco antes de você esquecer — combate a "curva do esquecimento". É o motor dos botões e do agendamento das revisões.</p></div>
      <div class="science-item"><h3>2. Recordação Ativa + Testagem</h3><p>Você tenta lembrar e é testado (quiz, digitar) antes de ver a resposta. Esse esforço grava 2–3× mais que reler. Por isso há vários modos, não só flashcard.</p></div>
      <div class="science-item"><h3>3. Intercalação (Interleaving)</h3><p>O modo "Misto" alterna flashcard, quiz, digitar, ouvir e completar. Misturar formatos gruda melhor do que repetir o mesmo tipo.</p></div>
      <div class="science-item"><h3>4. Dupla Codificação</h3><p>Cada termo tem um emoji/imagem + a explicação. Juntar palavra com imagem e significado cria mais "ganchos" de memória.</p></div>
      <div class="science-item"><h3>5. Pronúncia e Shadowing</h3><p>O botão 🔊 fala o termo. Repita em voz alta logo após ouvir ("shadowing") — acelera o sotaque e a memória auditiva.</p></div>
      <div class="science-item"><h3>6. Input em Contexto + Chunks</h3><p>Tudo vem em frases reais de código, não palavras soltas. Você aprende a usar, e o modo "Completar" treina isso direto.</p></div>
      <p class="science-routine"><b>Rotina ideal:</b> 15–20 min/dia no modo Misto. Constância &gt; volume. 10 cards/dia = +3.000 termos/ano.</p>
      <button class="cta-review" id="sciHome">Começar a estudar</button>`;
    app.appendChild(box);
    $("#sciBack").onclick = renderHome;
    $("#sciHome").onclick = renderHome;
  }

  renderHome();
})();
