// Screenshot scenes behind ?shot=howto|cover|play|end, and the self-test
// behind ?selftest=1. Each scene plays the real rules forward: the scripted
// words are banked through the engine's own submitWord, so the frame is
// exactly what a real round looks like — same score, same streak, same rack
// behaviour — with a fixed seed and a fixed rack per word, so the same scene
// always renders the same frame.
import { endGame, newGame, startRound, submitWord, tick } from './engine.js';
import { RACK_SIZE, seededRandom } from './rack.js';

/** Rack that can spell `word` (first letter is the free chain letter). */
function rackFor(word) {
  const tail = word.slice(1).split('');
  const fillers = ['a', 'e', 'i', 'o', 'u', 'r', 's', 't'];
  let f = 0;
  while (tail.length < RACK_SIZE) {
    tail.push(fillers[f % fillers.length]);
    f += 1;
  }
  return tail.slice(0, RACK_SIZE);
}

/** Bank `words` in order through the real engine, starting from seed `seed`. */
function playScript(state, seed, words) {
  state.seedLetter = seed;
  startRound(state);
  for (const word of words) {
    state.rack = rackFor(word);
    state.current = word;
    const outcome = submitWord(state);
    if (!outcome.ok) throw new Error('shot script broke on ' + word + ': ' + state.message);
  }
  return state;
}

const COVER_WORDS = ['sun', 'nest', 'tree', 'eagle', 'ember', 'rabbit', 'train', 'novel'];
const PLAY_WORDS = ['sun', 'nest', 'tree'];
const END_WORDS = ['sun', 'nest', 'tree', 'eagle'];

/**
 * Build the state for the named scene. Any other name (or none) is the
 * title / how-to-play screen.
 */
export function stageShot(name) {
  const state = newGame(seededRandom(20261203));
  if (name === 'cover') {
    playScript(state, 's', COVER_WORDS);
    state.secondsLeft = 47;
    state.message = '+150 — "NOVEL"! Streak x3. Keep the chain alive!';
    state.messageKind = 'good';
  } else if (name === 'play') {
    playScript(state, 's', PLAY_WORDS);
    state.secondsLeft = 62;
  } else if (name === 'end') {
    playScript(state, 's', END_WORDS);
    state.secondsLeft = 0;
    endGame(state, 'time');
  } else {
    state.phase = 'title';
    state.seedLetter = 's';
  }
  return state;
}

/**
 * Drive the game end to end and report each step: title, start, bank a word
 * (score moves), tick the clock, run out the clock (game over), restart.
 * The report lands in #testout as plain text for a headless check.
 */
export function runSelfTest() {
  const lines = [];
  const state = newGame(seededRandom(7));
  lines.push('phase=' + state.phase);
  state.seedLetter = 's';
  startRound(state);
  lines.push('phase=' + state.phase + ' seconds=' + state.secondsLeft + ' lives=' + state.lives);
  state.rack = rackFor('sun');
  state.current = 'sun';
  const first = submitWord(state);
  lines.push('bank1 ok=' + first.ok + ' score=' + state.score + ' streak=' + state.streak);
  state.rack = rackFor('nest');
  state.current = 'nest';
  const second = submitWord(state);
  lines.push('bank2 ok=' + second.ok + ' score=' + state.score + ' words=' + state.words.join(','));
  state.current = 'zzz';
  submitWord(state);
  lines.push('badword lives=' + state.lives + ' streak=' + state.streak);
  for (let i = 0; i < 90; i += 1) tick(state);
  lines.push('after-clock phase=' + state.phase + ' seconds=' + state.secondsLeft);
  startRound(state);
  lines.push('restart phase=' + state.phase + ' score=' + state.score + ' words=' + state.words.length);
  const out = document.getElementById('testout');
  if (out) {
    out.hidden = false;
    out.textContent = lines.join(' | ');
  }
  document.title = 'SELFTEST ' + lines.join(' | ');
  return lines;
}
