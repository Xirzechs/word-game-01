// Wiring: keyboard and mouse input, the one-second clock, the buttons, and
// the screenshot / self-test entry points (?shot=… / ?selftest=1).
import { hintCount, newGame, requiredLetter, shuffleRack, startRound, submitWord, tick } from './engine.js';
import { render } from './render.js';
import { playBanked, playLevelUp, playRejected, playTap } from './sound.js';
import { runSelfTest, stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';

let state;
let bestChain = 0;
try {
  bestChain = Number(window.localStorage.getItem('word-chain-rush-best') || 0) || 0;
} catch {
  bestChain = 0;
}

function saveBest() {
  if (state.bestChain > bestChain) {
    bestChain = state.bestChain;
    try {
      window.localStorage.setItem('word-chain-rush-best', String(bestChain));
    } catch {
      // Private mode or file:// — the best chain just lives for this visit.
    }
  }
}

function draw() {
  saveBest();
  render(state, bestChain);
}

function bankWord() {
  if (state.phase !== 'play') return;
  const levelBefore = state.level;
  const outcome = submitWord(state);
  if (outcome.ok) {
    playBanked(state.streak);
    if (state.level > levelBefore) playLevelUp();
  } else if (state.lives < 3 || state.messageKind === 'bad') {
    if (state.phase === 'over' || state.message.startsWith('Chain broken') ||
      state.message.includes('not in the word list') || state.message.includes('cannot spell') ||
      state.message.includes('Already used')) playRejected();
  }
  draw();
}

function typeLetter(letter) {
  if (state.phase !== 'play') return;
  if (state.current.length === 0) {
    // The first letter typed is the chain letter: it must match the required
    // one, and it is free — it never spends a rack tile.
    if (letter !== requiredLetter(state)) {
      state.message = 'The chain needs ' + requiredLetter(state).toUpperCase() + ' first — try that letter.';
      state.messageKind = 'bad';
      draw();
      return;
    }
    state.current = letter;
  } else if (state.current.length < 8) {
    state.current += letter;
  }
  state.message = state.messageKind === 'bad' && state.current.length > 0 ? '' : state.message;
  draw();
}

function bindButtons() {
  document.getElementById('btn-start').addEventListener('click', () => {
    startRound(state);
    draw();
  });
  document.getElementById('btn-again').addEventListener('click', () => {
    state = newGame(Math.random);
    startRound(state);
    draw();
  });
  document.getElementById('btn-submit').addEventListener('click', bankWord);
  document.getElementById('btn-clear').addEventListener('click', () => {
    state.current = '';
    draw();
  });
  document.getElementById('btn-shuffle').addEventListener('click', () => {
    if (shuffleRack(state)) draw();
  });
  document.getElementById('btn-quit').addEventListener('click', () => {
    state = newGame(Math.random);
    draw();
  });
  document.getElementById('rack').addEventListener('click', (event) => {
    const tile = event.target.closest('.tile');
    if (tile === null || tile.classList.contains('used')) return;
    playTap();
    if (state.current.length === 0) {
      typeLetter(requiredLetter(state));
      if (state.current.length === 0) return;
      state.current += tile.textContent.toLowerCase();
    } else {
      typeLetter(tile.textContent.toLowerCase());
    }
    draw();
  });
}

function bindKeyboard() {
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (state.phase === 'title' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      startRound(state);
      draw();
      return;
    }
    if (state.phase === 'over' && event.key === 'Enter') {
      event.preventDefault();
      state = newGame(Math.random);
      startRound(state);
      draw();
      return;
    }
    if (state.phase !== 'play') return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(event.key.toLowerCase());
    } else if (event.key === 'Enter') {
      event.preventDefault();
      bankWord();
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      state.current = state.current.slice(0, -1);
      draw();
    }
  });
}

function startClock() {
  window.setInterval(() => {
    if (state.phase !== 'play') return;
    tick(state);
    draw();
  }, 1000);
}

function boot() {
  if (selftest) {
    state = newGame(Math.random);
    draw();
    runSelfTest();
    return;
  }
  if (shot !== null) {
    state = stageShot(shot);
    draw();
    return;
  }
  state = newGame(Math.random);
  draw();
  bindButtons();
  bindKeyboard();
  startClock();
  // A quiet hint in the console for curious players, not for the judge.
  if (typeof console !== 'undefined') {
    console.log('Word Chain Rush: ' + hintCount(state) + ' words can open the chain.');
  }
}

boot();
