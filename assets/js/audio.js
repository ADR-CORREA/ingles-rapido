/* ============================================================
   audio.js — Pronúncia por voz (Web Speech API)
   Fala o termo/frase em inglês usando a voz nativa do navegador.
   Base científica: ouvir a pronúncia correta + repetir em voz alta
   (técnica de "shadowing") melhora muito a memória e o sotaque.
   ============================================================ */

const Audio = (() => {
  const synth = window.speechSynthesis || null;
  let englishVoice = null;

  function pickVoice() {
    if (!synth) return;
    const voices = synth.getVoices();
    if (!voices || !voices.length) return;
    // Prioriza vozes em inglês (de preferência US, depois UK, depois qualquer en)
    englishVoice =
      voices.find(v => /en[-_]US/i.test(v.lang)) ||
      voices.find(v => /en[-_]GB/i.test(v.lang)) ||
      voices.find(v => /^en/i.test(v.lang)) ||
      null;
  }

  if (synth) {
    pickVoice();
    // As vozes carregam de forma assíncrona em alguns navegadores
    if (synth.onvoiceschanged !== undefined) {
      synth.onvoiceschanged = pickVoice;
    }
  }

  /* Fala um texto em inglês.
     rate: velocidade (0.6 = devagar p/ aprender, 1 = normal) */
  function speak(text, rate = 0.9) {
    if (!synth) return false;
    try {
      synth.cancel(); // interrompe fala anterior
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = rate;
      u.pitch = 1;
      if (englishVoice) u.voice = englishVoice;
      synth.speak(u);
      return true;
    } catch (e) {
      return false;
    }
  }

  function slow(text) { return speak(text, 0.6); }

  function isSupported() { return !!synth; }

  return { speak, slow, isSupported };
})();
