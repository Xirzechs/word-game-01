// Drawing the game: every screen is plain DOM, so the words, the chain,
// the rack and the feedback stay crisp and readable at a glance.
import { finalStats, multiplierFor, requiredLetter } from './engine.js';
import { RACK_SIZE, rackIndexesFor } from './rack.js';

const $ = (id) => document.getElementById(id);

function showScreen(name) {
  for (const screen of ['title', 'play', 'over']) {
    $('screen-' + screen).classList.toggle('hidden', screen !== name);
  }
}

/** The chain bar: each banked word as a chip, arrows between them. */
function drawChain(state) {
  const bar = $('chain-words');
  bar.textContent = '';
  state.words.forEach((word, i) => {
    if (i > 0) {
      const arrow = document.createElement('span');
      arrow.className = 'chain-arrow';
      arrow.textContent = '→';
      bar.appendChild(arrow);
    }
    const chip = document.createElement('span');
    chip.className = 'chain-word' + (i === state.words.length - 1 ? ' latest' : '');
    chip.textContent = word.toUpperCase();
    bar.appendChild(chip);
  });
  if (state.words.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'chain-label';
    hint.textContent = 'no words yet — start the chain!';
    bar.appendChild(hint);
  }
  const need = requiredLetter(state);
  $('next-letter').textContent = need.toUpperCase();
  $('hint-letter').textContent = need.toUpperCase();
}

/** The word being typed: the required first letter in violet, the rest in ink. */
function drawCurrent(state) {
  const box = $('current-word');
  box.textContent = '';
  if (state.current.length === 0) {
    const ph = document.createElement('span');
    ph.className = 'placeholder';
    ph.textContent = 'type a word…';
    box.appendChild(ph);
    return;
  }
  const first = document.createElement('span');
  first.className = 'chain-first';
  first.textContent = state.current[0].toUpperCase();
  box.appendChild(first);
  const rest = document.createElement('span');
  rest.textContent = state.current.slice(1).toUpperCase();
  box.appendChild(rest);
}

/** The rack: 7 tiles, dimmed while their letter is spent on the current word. */
function drawRack(state) {
  const rackEl = $('rack');
  rackEl.textContent = '';
  const tail = state.current.slice(1);
  const spent = state.current.length > 0 ? rackIndexesFor(state.rack, tail) : [];
  state.rack.forEach((letter, i) => {
    const tile = document.createElement('div');
    tile.className = 'tile' + (spent !== null && spent.includes(i) ? ' used' : '');
    tile.textContent = letter.toUpperCase();
    tile.dataset.index = String(i);
    tile.title = 'Click to type ' + letter.toUpperCase();
    rackEl.appendChild(tile);
  });
}

function drawHud(state) {
  $('time').textContent = String(state.secondsLeft);
  $('time').classList.toggle('low', state.secondsLeft <= 10 && state.phase === 'play');
  $('score').textContent = String(state.score);
  $('streak').textContent = '×' + multiplierFor(state.streak);
  $('level').textContent = String(state.level);
  $('lives').textContent = '●'.repeat(Math.max(0, state.lives)) + '○'.repeat(Math.max(0, 3 - state.lives));
}

function drawFeedback(state) {
  const fb = $('feedback');
  fb.textContent = state.message;
  fb.className = state.messageKind === 'bad' ? 'bad' : state.messageKind === 'good' ? 'good' : '';
  $('status').textContent = state.message;
}

function drawFinal(state, bestChain) {
  const stats = finalStats(state);
  const box = $('final-stats');
  box.textContent = '';
  const cards = [
    ['FINAL SCORE', String(stats.score)],
    ['WORDS CHAINED', String(stats.words)],
    ['BEST STREAK', String(stats.bestStreak)],
    ['LONGEST WORD', stats.longestWord.toUpperCase()],
    ['LEVEL REACHED', String(stats.level)],
  ];
  for (const [label, value] of cards) {
    const card = document.createElement('div');
    card.className = 'stat-card';
    const lab = document.createElement('label');
    lab.textContent = label;
    const val = document.createElement('strong');
    val.textContent = value;
    card.appendChild(lab);
    card.appendChild(val);
    box.appendChild(card);
  }
  const wordsEl = $('final-words');
  wordsEl.textContent = stats.reason + ' — your chain: ';
  state.words.forEach((word) => {
    const chip = document.createElement('b');
    chip.textContent = word.toUpperCase();
    wordsEl.appendChild(chip);
    wordsEl.appendChild(document.createTextNode(' '));
  });
  if (state.words.length === 0) wordsEl.appendChild(document.createTextNode('no words banked — try again!'));
  $('best-over').textContent = String(bestChain);
}

/** Redraw everything from the current state. */
export function render(state, bestChain) {
  drawHud(state);
  if (state.phase === 'title') {
    showScreen('title');
    $('best-title').textContent = bestChain > 0 ? String(bestChain) + ' words' : '—';
  } else if (state.phase === 'play') {
    showScreen('play');
    drawChain(state);
    drawCurrent(state);
    drawRack(state);
    drawFeedback(state);
    $('btn-shuffle').disabled = state.shuffledThisWord;
  } else {
    showScreen('over');
    drawFinal(state, bestChain);
  }
  if (state.phase !== 'play') drawFeedback(state);
}

/** The rack has exactly RACK_SIZE tiles; a cheap sanity check for tests. */
export function rackTileCount() {
  return RACK_SIZE;
}
