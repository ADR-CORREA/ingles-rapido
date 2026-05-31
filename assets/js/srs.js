/* ============================================================
   srs.js — Motor de Repetição Espaçada (algoritmo SM-2 simplificado)
   + persistência de progresso em localStorage.

   Base científica: combate a "curva do esquecimento" de Ebbinghaus
   reapresentando o card no momento exato antes de você esquecer.
   Quanto mais fácil, maior o intervalo até a próxima revisão.
   ============================================================ */

const SRS = (() => {
  const STORE_KEY = "ingles_rapido_v1";

  /* ---------- Estado persistente ---------- */
  // Estrutura salva:
  // {
  //   cards: { [cardId]: { ease, interval, reps, due (timestamp), lapses } },
  //   stats: { streak, lastStudyDay, studiedToday, totalReviews, history: {dia: n} }
  // }
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* ignora */ }
    return { cards: {}, stats: { streak: 0, lastStudyDay: null, studiedToday: 0, totalReviews: 0, history: {} } };
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* ---------- Datas (string YYYY-MM-DD local) ---------- */
  function todayKey(d = new Date()) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function now() { return Date.now(); }
  const DAY = 24 * 60 * 60 * 1000;

  /* ---------- Card novo (ainda não estudado) ---------- */
  function defaultCard() {
    return { ease: 2.5, interval: 0, reps: 0, due: 0, lapses: 0 };
  }

  function getCard(id) {
    return state.cards[id] || defaultCard();
  }

  /* ---------- Avaliação (algoritmo SM-2) ----------
     quality: 0 = Errei | 3 = Difícil | 4 = Bom | 5 = Fácil
  */
  function rate(id, quality) {
    const c = state.cards[id] || defaultCard();

    if (quality < 3) {
      // Errou: volta para o começo, reaparece logo
      c.reps = 0;
      c.interval = 0;          // reaparece na mesma sessão
      c.lapses += 1;
      c.due = now();           // já vencido (re-mostra)
    } else {
      c.reps += 1;
      if (c.reps === 1) c.interval = 1;
      else if (c.reps === 2) c.interval = quality === 5 ? 4 : 2;
      else c.interval = Math.round(c.interval * c.ease);

      // Ajuste do fator de facilidade
      c.ease = c.ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
      if (c.ease < 1.3) c.ease = 1.3;

      c.due = now() + c.interval * DAY;
    }

    state.cards[id] = c;
    registerReview();
    save();
    return c;
  }

  /* ---------- Estatísticas de estudo ---------- */
  function registerReview() {
    const t = todayKey();
    const s = state.stats;
    s.totalReviews += 1;
    s.history[t] = (s.history[t] || 0) + 1;

    if (s.lastStudyDay !== t) {
      // Novo dia de estudo → calcula streak
      const yesterday = todayKey(new Date(Date.now() - DAY));
      if (s.lastStudyDay === yesterday) s.streak += 1;
      else s.streak = 1;
      s.lastStudyDay = t;
      s.studiedToday = 0;
    }
    s.studiedToday += 1;
  }

  /* ---------- Seleção de cards devidos ----------
     Retorna ids cujo 'due' já passou (ou nunca estudados),
     priorizando: vencidos antigos > novos.
     allCards: array de objetos com .id
  */
  function dueCards(allCards, maxNew = 999) {
    const t = now();
    const review = [];
    const fresh = [];
    for (const card of allCards) {
      const c = state.cards[card.id];
      if (!c || c.reps === 0) {
        if (!c) fresh.push(card);          // nunca visto
        else review.push(card);            // visto mas errado/reaprendendo
      } else if (c.due <= t) {
        review.push(card);                 // vencido
      }
    }
    // ordena vencidos por mais atrasado primeiro
    review.sort((a, b) => (getCard(a.id).due) - (getCard(b.id).due));
    return review.concat(fresh.slice(0, maxNew));
  }

  /* ---------- Métricas para o painel ---------- */
  function moduleProgress(cards) {
    let mastered = 0, learning = 0, fresh = 0;
    for (const card of cards) {
      const c = state.cards[card.id];
      if (!c || c.reps === 0) fresh++;
      else if (c.interval >= 21) mastered++;  // "dominado" = intervalo > 3 semanas
      else learning++;
    }
    return { total: cards.length, mastered, learning, fresh };
  }

  function isMastered(id) {
    const c = state.cards[id];
    return c && c.interval >= 21;
  }

  function stats() { return state.stats; }

  function reset() {
    state = { cards: {}, stats: { streak: 0, lastStudyDay: null, studiedToday: 0, totalReviews: 0, history: {} } };
    save();
  }

  /* ---------- Verifica/zera streak quebrado ao abrir ---------- */
  function refreshStreak() {
    const s = state.stats;
    if (!s.lastStudyDay) return;
    const t = todayKey();
    const yesterday = todayKey(new Date(Date.now() - DAY));
    if (s.lastStudyDay !== t && s.lastStudyDay !== yesterday) {
      s.streak = 0; // perdeu mais de um dia → zera
      save();
    }
  }

  return { rate, dueCards, moduleProgress, isMastered, stats, reset, refreshStreak, getCard, todayKey };
})();
