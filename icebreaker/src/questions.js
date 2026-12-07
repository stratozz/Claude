// Edit this file to change the game. Then run `npx wrangler deploy` again.
//
// Every round automatically gets a final "None of these fit me" option.
// Each round has its own background colour and its own set of secret
// symbols, so you cannot follow a person from one round to the next.

export const SETTINGS = {
  answerSeconds: 25,            // soft countdown shown on the big screen
  noneLabel: 'None of these fit me',
  gameTitle: 'Which of us?',
};

export const ROUNDS = [
  {
    title: 'Tech at home',
    bg: '#0e4f5c',
    icons: ['🦊', '🐙', '🦉', '🐢', '🦒', '🐧', '🦔', '🐝', '🦩', '🐳', '🦁', '🐸', '🦄', '🐨', '🦀', '🐌'],
    statements: [
      "I've built my own PC, or I run a home server or Home Assistant setup",
      'I have a camera pointed at something unusual: a bird feeder, my boat, the cabin, the cat',
      "I'm the unpaid IT support at every family dinner",
      'I own a gadget I was sure would change my life, and it now lives in a drawer',
    ],
  },
  {
    title: 'Sport',
    bg: '#1f5f2e',
    icons: ['🍉', '🍋', '🍓', '🥑', '🍍', '🍒', '🥕', '🍄', '🌽', '🍇', '🥥', '🍑', '🥦', '🍌', '🌶️', '🍐'],
    statements: [
      "I've run a marathon, a half marathon or a Vasaloppet-style race",
      "I've been at a big final, a World Cup or an Olympics live",
      "I've been injured playing a sport I'm \"too old for\" (padel counts)",
      'My sporting career peaked before I turned 15',
    ],
  },
  {
    title: 'Out on site',
    bg: '#7a3412',
    icons: ['🚀', '🌙', '⭐', '☀️', '🌈', '⚡', '❄️', '🔥', '🌊', '🌪️', '🪐', '☄️', '🌋', '💧', '🍀', '🌵'],
    statements: [
      "I've been up on a roof, mast or pole for work, preferably in bad weather",
      "I've worked somewhere very locked down: a prison, a casino back room or a data centre",
      "I've been behind the scenes at a stadium, an airport or a big event",
      "I've worked somewhere truly odd: a mine, a ship, a farm or a zoo",
    ],
  },
  {
    title: 'Travel confessions',
    bg: '#173f7a',
    icons: ['🚲', '🛵', '🚂', '⛵', '🚁', '🛸', '🚜', '🏎️', '🚤', '🛶', '🚒', '🚠', '🚕', '🚌', '🛹', '🎈'],
    statements: [
      "I've missed a flight, and it was my own fault",
      "I've slept a whole night in an airport",
      "I've eaten something abroad that I still can't identify",
      "I've visited more than 30 countries",
    ],
  },
  {
    title: 'Hidden talents',
    bg: '#5b1f66',
    icons: ['🎸', '🎺', '🥁', '🎻', '🎹', '🎷', '📻', '🎤', '🎧', '📯', '🎬', '🔔', '🎲', '🧩', '🎯', '🎨'],
    statements: [
      "I've been on TV, on the radio or in the newspaper",
      'I can play an instrument well enough for a party',
      "I've met a celebrity and embarrassed myself",
      'I hold an unofficial record: at home, in the family or in the office',
    ],
  },
];

// Offered on the end screen if you have time left. Set to null to hide it.
export const BONUS = {
  title: 'Demo day',
  bg: '#6b1d2f',
  icons: ['🍩', '🍕', '🌮', '🍦', '🧁', '🍪', '🥨', '🍔', '🍿', '🥐', '🧀', '🍫', '🍣', '🥞', '🍜', '🍭'],
  statements: [
    'A live demo of mine has shown something it really should not have',
    "I've run a demo off my phone's hotspot because the customer's Wi-Fi was locked down",
    "I've explained to a customer why \"zoom and enhance\" from TV crime shows isn't real",
    "I've talked for a while on a call before realising I was on mute",
  ],
};


