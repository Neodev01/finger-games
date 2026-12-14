import * as lightbulb from './lightbulb.js';
import * as guessing from './guessing.js';
import * as game2048 from './game2048.js';
import * as reaction from './reaction.js';
import * as memory from './memory.js';
import * as tictactoe from './tictactoe.js';
import * as rps from './rps.js';
import * as simon from './simon.js';

const modules = [
  lightbulb,
  guessing,
  game2048,
  reaction,
  memory,
  tictactoe,
  rps,
  simon,
];

export const registry = Object.fromEntries(modules.map((m) => [m.meta.slug, m]));
