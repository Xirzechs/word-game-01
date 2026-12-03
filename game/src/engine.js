// The game itself: state, the chain rule, scoring, lives, levels and the
// clock. No DOM here — render.js draws whatever this holds, so the rules
// can be driven by a keyboard, by mouse clicks, or by the screenshot scenes.
import { isWord, wordsStartingWith } from './words.js';
import { RACK_SIZE, chainIsPossible, dealRack, drawSeedLetter, rackIndexesFor, refillRack } from './rack.js';

export const ROUND_SECONDS = 90;
export const START_LIVES = 3;
export const LEVEL_EVERY = 5;
export const LEVEL_BONUS_SECONDS = 10;
export const LONG_WORD_MIN = 7;
export const LONG_WORD_BONUS = 50;
export const RACK_CLEAR_BONUS = 100;

/** Streak multiplier: +1 every 3 chained words, capped at x5. */
export function multiplierFor(streak) {
  return Math.min(1 + Math.floor(streak / 3), 5);
}

/** Points for a word of `length` at the given streak (before flat bonuses). */
export function pointsFor(length, streak) {
  return length * 10 * multiplierFor(streak);
}

export function newGame(random) {
  return {
    phase: 'title',
    random,
    seedLetter: drawSeedLetter(random),
    rack: dealRack(random),
    words: [],
    usedWords: new Set(),
    current: '',
    score: 0,
    streak: 0,
    bestStreak: 0,
    level: 1,
    lives: START_LIVES,
    secondsLeft: ROUND_SECONDS,
    shuffledThisWord: false,
    message: '',
    messageKind: '',
    lastGain: 0,
    longestWord: '',
    overReason: '',
    bestChain: 0,
  };
}

export function startRound(state) {
  state.phase = 'play';
  state.words = [];
  state.usedWords = new Set();
  state.current = '';
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.level = 1;
  state.lives = START_LIVES;
  state.secondsLeft = ROUND_SECONDS;
  state.shuffledThisWord = false;
  state.message = 'Chain starts with ' + state.seedLetter.toUpperCase() + ' — good luck!';
  state.messageKind = 'good';
  state.lastGain = 0;
  state.longestWord = '';
  state.overReason = '';
  state.bestChain = 0;
  return state;
}

/** The letter the next word must start with: the seed, or the last word's tail. */
export function requiredLetter(state) {
  if (state.words.length === 0) return state.seedLetter;
  return state.words[state.words.length - 1].slice(-1);
}

/** The word the player is typing, with the required first letter filled in. */
export function displayWord(state) {
  return state.current;
}

function loseLife(state, message) {
  state.lives -= 1;
  state.streak = 0;
  state.current = '';
  state.message = message;
  state.messageKind = 'bad';
  state.lastGain = 0;
  if (state.lives <= 0) endGame(state, 'lives');
  return state;
}

/**
 * Bank the word the player typed. Returns the outcome so the UI can play the
 * right sound: accepted, or rejected with the reason why.
 */
export function submitWord(state) {
  const word = state.current.trim().toLowerCase();
  const need = requiredLetter(state);
  if (word.length < 3) {
    state.message = 'Too short — words need at least 3 letters.';
    state.messageKind = 'bad';
    return { ok: false, reason: 'short' };
  }
  if (word[0] !== need) {
    return loseLife(state, 'Chain broken! "' + word.toUpperCase() + '" must start with ' + need.toUpperCase() + '.');
  }
  if (state.usedWords.has(word)) {
    return loseLife(state, 'Already used "' + word.toUpperCase() + '" — a chain never repeats a word.');
  }
  if (!isWord(word)) {
    return loseLife(state, '"' + word.toUpperCase() + '" is not in the word list.');
  }
  const tail = word.slice(1);
  const used = rackIndexesFor(state.rack, tail);
  if (used === null) {
    return loseLife(state, 'Your rack cannot spell "' + word.toUpperCase() + '" — those tiles are not on it.');
  }
  const streakBefore = state.streak;
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  let gain = pointsFor(word.length, state.streak);
  let bonusNote = '';
  if (word.length >= LONG_WORD_MIN) {
    gain += LONG_WORD_BONUS;
    bonusNote = ' Long word +' + LONG_WORD_BONUS + '!';
  }
  if (used.length === RACK_SIZE) {
    gain += RACK_CLEAR_BONUS;
    bonusNote += ' Rack clear +' + RACK_CLEAR_BONUS + '!';
  }
  state.score += gain;
  state.lastGain = gain;
  state.words.push(word);
  state.usedWords.add(word);
  if (word.length > state.longestWord.length) state.longestWord = word;
  state.bestChain = Math.max(state.bestChain, state.words.length);
  state.rack = refillRack(state.rack, used, state.random);
  state.current = '';
  state.shuffledThisWord = false;
  const mult = multiplierFor(state.streak);
  state.message = '+' + gain + ' — "' + word.toUpperCase() + '"!' +
    (mult > 1 ? ' Streak x' + mult + '.' : '') + bonusNote;
  state.messageKind = 'good';
  if (state.words.length % LEVEL_EVERY === 0) {
    state.level += 1;
    state.secondsLeft += LEVEL_BONUS_SECONDS;
    state.message += ' LEVEL ' + state.level + '! +' + LEVEL_BONUS_SECONDS + 's.';
  }
  if (state.streak > 0 && streakBefore === 0) state.messageKind = 'good';
  // A dead rack ends the fun, so re-deal when no word can follow the chain.
  if (state.phase === 'play' && !chainIsPossible(state.rack, requiredLetter(state))) {
    state.rack = dealRack(state.random);
    state.message += ' Fresh rack dealt — no word was possible.';
  }
  return { ok: true, gain, word };
}

/** Re-deal the rack once per word (a fresh draw, same size). */
export function shuffleRack(state) {
  if (state.phase !== 'play' || state.shuffledThisWord) return false;
  state.rack = dealRack(state.random);
  state.shuffledThisWord = true;
  state.message = 'Rack shuffled — one shuffle per word.';
  state.messageKind = 'good';
  return true;
}

/** One second of the clock; the round ends at zero. */
export function tick(state) {
  if (state.phase !== 'play') return state;
  state.secondsLeft -= 1;
  if (state.secondsLeft <= 0) {
    state.secondsLeft = 0;
    endGame(state, 'time');
  }
  return state;
}

export function endGame(state, reason) {
  state.phase = 'over';
  state.overReason = reason;
  state.message = '';
  state.current = '';
  return state;
}

/** The end-of-round summary the score screen shows. */
export function finalStats(state) {
  return {
    score: state.score,
    words: state.words.length,
    bestStreak: state.bestStreak,
    longestWord: state.longestWord || '—',
    level: state.level,
    reason: state.overReason === 'lives' ? 'Out of lives' : "Time's up",
  };
}

/** A hint for the player: how many listed words could follow right now. */
export function hintCount(state) {
  const need = requiredLetter(state);
  return wordsStartingWith(need).filter((word) => !state.usedWords.has(word)).length;
}
