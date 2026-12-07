# Which of us? — team icebreaker

Players join on their phones by scanning a QR code. Each round shows four statements and
"None of these fit me". Everyone ticks **every** statement that is true for them. When the
host locks the answers, each player gets a secret symbol (an emoji on a coloured circle).
The big screen shows the symbols under each statement, so the same symbol means the same
person. The room guesses who is who, then the host reveals the names one at a time or all at once.

The symbols and colours are reshuffled every round, and each round uses a different set
(animals, fruit, sky, vehicles, music), so you can't follow anyone from round to round.

Five rounds take about 10 minutes. There is an optional bonus round on the end screen.

## Deploy to Cloudflare (once)

You need Node.js 18+ and a free Cloudflare account.

```sh
cd icebreaker
npm install
npx wrangler login                 # opens the browser to sign in to Cloudflare
npx wrangler deploy
npx wrangler secret put HOST_KEY   # type any password, e.g. fika2026
```

`wrangler deploy` prints your address, for example `https://which-of-us.<your-subdomain>.workers.dev`.

- **Big screen:** `https://which-of-us.<your-subdomain>.workers.dev/host?key=fika2026`
- **Phones:** scan the QR code on the big screen (the address is the same, without `/host`)

Without a `HOST_KEY` the game still works, but anyone who opens `/host` could control it.
The big screen shows a warning when no key is set.

It runs on the Workers free plan: one Worker plus one Durable Object that holds the game.

## Running the game

| Screen | What you do |
| --- | --- |
| Lobby | Wait for names to appear. Click ✕ on a name to remove it. Press **Space** to start. |
| Question | Players tick their answers. The screen shows how many have answered and, near the end, who you're waiting for. The 25-second countdown is only a guide: press **Space** to lock. |
| Results | Click a symbol to reveal that person, or press **R** to reveal everyone. Press **U** to reopen answers for a latecomer, or **Space** for the next round. |
| End | Play the bonus round, or go back to the lobby to play again. Players stay joined. |

Press **F** for full screen. Hovering over a symbol highlights it everywhere it appears.

Phones remember the player, so a refresh or a dropped connection doesn't lose their place.

## Changing the questions

Edit `src/questions.js`: round titles, statements, background colours, symbol sets, the countdown
and the "None of these fit me" label. Then run `npx wrangler deploy` again.

## Trying it locally

```sh
echo "HOST_KEY=test" > .dev.vars
npx wrangler dev
```

Open `http://localhost:8787/host?key=test` and, in a few other tabs or on phones on the same
network, `http://localhost:8787/`.

## Files

- `src/worker.js`: the Worker and the `Game` Durable Object (game state, long-polling API)
- `src/questions.js`: the rounds
- `public/host.html`: the big screen
- `public/index.html`: the phone page
- `public/vendor/qrcode.js`: QR code generator by Kazuhiko Arase (MIT licence)
