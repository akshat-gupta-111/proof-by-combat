# Proof by Combat: developer guide

A 3D browser fighting game where the attacks are laws of physics. One developer, twelve scientists and a final boss, fourteen arenas, solo against the CPU or two players online, no login. The only backend is a small matching function for two-player games. Live at https://qed.akshatcodes.me.

Stack: Vite, TypeScript (strict), three.js, cannon-es (loose props only), Vitest. No UI framework. Everything visual or audible is made in code: models are sculpted by a script, textures and sounds are generated at runtime.

## Commands

```bash
npm install
npm run dev        # http://localhost:5199
npm run lan        # build and serve to the local network at :5198, for two-player matches
npm run typecheck
npm test           # combat rules and roster balance; the balance half alone: npx vitest run tests/balance
npm run build      # typecheck + production bundle in dist/
npm run preview    # serve dist/ at http://localhost:5198
npm run bake       # re-sculpt every model; for one: node tools/bake-models.mjs curie
```

Development shortcuts:
- `/?as=curie&vs=tesla` picks your fighter and the rival. `vs` also works in production (it is the challenge link); `as` is dev only.
- `window.game` and `window.stage` exist in dev. `stage.stats()` prints draw calls, triangles and the quality tier.
- `/model.html?ids=curie,tesla` is a model turntable. Add `&face` for close-ups.
- `const s = await import('/dev/sheet.js'); await s.scenes(['newton'], [0.7, 2.4, 3.9])` in the console draws a contact sheet of a cutscene; `s.moves(['newton'], ['force', 'ult'], [24, 58, 76])` does the same for attacks, and `s.blows(['curie'])` shows guard and strikes close up. Reload afterwards.
- `node tools/film.mjs` records the story film again (needs ffmpeg and the dev server); `--tall` makes the upright one. The music is `dev/score.js`, timed to the cuts; `--sound` puts new music under films already recorded. `/dev/film.html?at=3,12,20` shows single moments of it.
- Clear `localStorage` to replay the first-time experience.

## The game in one minute

- Each scientist has three laws, one per family, plus an ultimate. **Frame beats Force, Force beats Field, Field beats Frame** (`BEATS` in `src/sim/types.ts`).
- Answering a rival's announced law with the family that beats it is free, faster and stronger. The same family at the same moment starts a clash. A guard tapped at the last instant is a parry.
- Everyone also has a **special move**, once per match, at half health or less: a dash that, if it connects, plays a cutscene of that scientist's invention and then deals `SPECIAL_DMG`, the same for all. A guard stops it, a jump avoids it.
- After choosing a scientist, the player chooses the arena (the host does in a two-player match). It starts on the rival's home ground. A rematch stays put, and the daily experiment is always on the rival's home ground.
- A new player **chooses any of the fifteen characters to start as** (`Save.hero`, `screens.starter`) and plays that character's story. The film is only shown when asked for. Every rival beaten in a story joins the **team** and can be played from then on. Nothing is sold and nothing earned is taken away: whoever played before stays with Gupta Ji and keeps everybody they had.
- **A teammate for every fight** (`screens.mates`, `Fighter.mate`): before each fight the player picks one member of the team. Once per match they run in and play their own special move. A guard stops them like any other special move. In two-player matches both players choose.
- **Every rival has a personality** (`src/meta/nature.ts`): a trait, how to deal with it, lines during the fight, and how the CPU plays them. It changes the style and not the strength; `tests/nature.test.ts` measures both.
- **Combos:** six patterns of four buttons (strike and laws) that anyone can play. In solo, time almost stops to show the next button until a combo has been finished twice.
- **Ravan, the final boss,** is the last chapter of every story. He joins the team too, but nobody can start with him and he has no story. See "The final boss" below.
- On touch screens a ball moves the fighter (sideways to walk, flick up to jump), and the page cannot be zoomed by accident (`src/ui/stick.ts`).
- Solo afterwards offers two ways on (`screens.who`): go on with the story, or change to somebody from the team. Free matches are against the team.
- **All fifteen stories weigh the same** (`src/meta/stories.ts`): fifteen chapters, against each of the other fourteen once and Ravan last, a small cutscene before the fight and one after (`src/story/`): the texts become subtitles while the fighters walk in, act and bring out an object, one staged beat per text. Nothing is told as a page of text. For everybody but Gupta Ji, four chapters come from their life (`ch`) and eight are meetings that connect the two people (`meet`). Rivals get stronger with the chapter and the player's rank (`storyLevel`).
- **Every round of a solo match is a checkpoint** in the browser. Whoever leaves or closes the page can continue from the start of that round; no server is involved.
- Everyone strikes with **something from their own life**, in their own rhythm: Curie's iron rod, Raman's pocket spectroscope, Sushruta's forceps (`src/meta/strikes.ts`).
- **Everybody on the team collects experience of their own** (`src/meta/exp.ts`): levels 1 to 20, up to 25% more damage, and six stages of light. Gupta Ji turns into a blue machine, the others glow in their own colour. Solo only, so two-player matches stay equal.

## Architecture

```
input -> Game (src/game.ts) -> Fight.step() at a fixed 60 Hz -> GameEvents -> Stage, UI, Audio
                                Bot.think() supplies the CPU's Input
```

| Path | Job |
| --- | --- |
| `src/sim/` | The fight itself. `types.ts` (ids, state, events), `tuning.ts` (all numbers), `fight.ts` (rules) |
| `src/ai/bot.ts` | CPU player. Produces the same `Input` as a human |
| `src/game.ts` | Input, menus, match flow, duels, slow motion, sounds, coaching |
| `src/meta/` | `roster.ts` (bios), `laws.ts` (law texts, quiz), `save.ts` (ranks, unlocks, daily, localStorage), `places.ts` (names of the fight locations), `controls.ts` (actions and their keys) |
| `src/net/` | Two-player matches. `rollback.ts` (predicting and correcting), `versus.ts` (lobby, picks, rematch), `protocol.ts` (messages), `meet.ts` (WebRTC connection for the website) |
| `api/meet.mjs`, `server/meet.mjs` | The website's matching service: a Vercel function with a Redis store. Swaps one offer and one answer, never carries a fight |
| `src/meta/stats.ts`, `server/stats.mjs`, `api/pulse.mjs` | Anonymous statistics: what the game sends, and how it is counted in Redis |
| `admin.html`, `src/admin/`, `api/stats.mjs` | The owner's statistics page at `/admin` |
| `tools/lan.mjs` | Vite plugin: the WebSocket relay that pairs two browsers |
| `src/ui/` | `screens.ts`: title, modes, lobby, two-player character select, location select. `ui.ts`: HUD, solo character select, Controls sheet and touch controls in plain DOM and CSS. `grid.ts`: sizes the selection grids to fit any number of tiles |
| `src/net/live.ts`, `src/ui/live.ts` | Sharing a match live, and the viewer's screens |
| `src/ui/faces.ts`, `story.ts` | Portraits kept in memory (always use `portrait()` or `paintFace()`, never a bare `/faces/` address); the film player |
| `src/render/gupta.ts`, `attacksGupta.ts`, `venuesGupta.ts` | Gupta Ji: laptop and Claude Suite, attack visuals, throne room. His blue light is in `toon.ts` (`uAura`) |
| `dev/film.js`, `tools/film.mjs` | The story film, made of real scenes and fights, and its recorder |
| `src/meta/stories.ts`, `src/ui/tales.ts` | The stories and their rules; the chapter list, the strip that offers to continue a match |
| `src/story/` | The cutscenes. `scenes.ts`: staging of all 169 chapters, one row each (`act prop \| act prop \| act prop`; `!` after the act: the rival does it). `props.ts`: about 100 modelled objects; `board:text` and `:text` write a formula. `acts.ts`: gestures. `subtitles.ts`: splits texts into short lines. `tale.ts`: camera, walking, timing, skipping |
| `src/meta/strikes.ts`, `src/render/arms.ts` | What each character strikes with and why; those tools in 3D and the streak behind a blow |
| `src/audio/audio.ts`, `voices.ts` | Synthesised effects; what each character's blows and breath sound like |
| `src/audio/music.ts`, `music.worker.ts` | The music of each place, computed in a worker |
| `src/render/stage.ts` | Owns the renderer. Loads fighters, turns events into effects |
| `src/render/arena.ts`, `venues.ts`, `kit.ts` | Lights and sky, the arenas, small geometry helpers. `venuesIndia.ts` holds four of them |
| `src/render/attacks.ts`, `vfx.ts` | A visual for each attack; particles, rings, formulas, sound words |
| `src/render/attacksIndia.ts` | The attack visuals of Aryabhata, Bhaskara, Sushruta and Patanjali |
| `src/render/attacksRavan.ts`, `venuesRavan.ts` | Ravan's attack visuals and Golden Lanka |
| `src/render/cutscene.ts` | The special moves' films, one set per scientist, driven by `fight.scene.t` |
| `src/render/post.ts` | Glow and contrast on the finished picture, top quality tier only |
| `src/render/look.ts` | What each place is like: polish and water on the ground, fog, colour grade, what floats in the air, the floor's emissive map |
| `src/render/env.ts`, `haze.ts`, `motes.ts` | Light from an HDR picture of the place itself; volumetric fog and the colour grade; floating particles |
| `src/render/cloth.ts`, `life.ts` | Cloth simulation, what the scientists wear loose; flags, plants and lamp halos of each place |
| `src/render/poses.ts`, `fighterView.ts`, `ragdoll.ts` | Animation: key poses, blending, knockdowns |
| `src/render/director.ts` | Camera, shake and cinematic shots |
| `src/render/toon.ts`, `textures.ts`, `mirror.ts` | Cel shader with a physically based part on top, surface patterns with roughness and metalness (`ROUGH`, `METAL`), floor and water reflections |
| `src/render/quality.ts` | Lowers resolution, then features, when frames run slow |
| `src/render/physics.ts` | Crates, trunks and rubble. Visual only |
| `tools/bake-models.mjs` | Sculpts, colours and rigs the models into `public/models/*.glb` |

## Fighting spirit

One gauge that every scientist has. **A new scientist gets it automatically: there is nothing to add per character.**

- It fills from blows taken, counters, parries and lost rounds. When full, the ultimate button either breaks free (while being hit) or ignites for six seconds (on your feet, when the ultimate is not ready).
- It never undoes a counter or a parry, never interrupts an ultimate or a special move, and never boosts either. Using it to survive means not having it to win.
- Rules and numbers: `src/sim/spirit.ts`. CPU: `src/ai/spirit.ts`. Gauge, captions and sounds: `src/spirit/hud.ts`. Effects: `src/spirit/fx.ts`. Tests: `tests/spirit.test.ts`.
- The logo is `public/logo.svg`; the loading screen in `index.html` draws the same shapes, animated by `src/ui/brand.css`.
- Extra sections in How to play go in `src/ui/extras.ts`, so that two people can add to it at once.

## Combos

- Patterns, costs and timing: `src/sim/combos.ts`. Names and explanations: `src/meta/combos.ts`. Hints and buttons on screen: `src/combos/hud.ts`. Effects: `src/combos/fx.ts`. Tests: `tests/combos.test.ts`.
- Every combo starts with a strike. The six in `COMBOS` belong to everybody; `OWN` holds those of one scientist (`who`), so far two each for Hawking and Ramanujan. Always go through `combosOf(id)`. A miss, a guard or a pause ends it, and the last button costs energy.
- The slow motion that teaches a combo is in `game.ts` (`study`), for solo only. The sim knows nothing about it.

## The final boss

An AI that has read every mantra and took the body of Ravan. Try him at once with `/?vs=ravan`.

- As a fighter he follows the same balance rules as everybody. The boss rules are extra, only with `mods.boss` (solo, side 1, not in the daily experiment, never between two players): `src/sim/boss.ts`, numbers in `BOSS`.
- **How he is beaten:** after a critical hit he shows off (`flex`) and waits until the player is standing again. A blow then does more damage, while his boon softens all others. That blow, a counter-proof, a parry or an escape from his grip breaks one of three seals. With a seal left he rises once a round; with none he stays down.
- **Two forms.** `Fighter.form` is 0 while he looks like a man and counts seconds once his ten heads and twenty arms are out, at half health, again in every round. For the boss that is a scene in the sim (`boss.wake`), and he cannot fall below `FORM.floor` before it. Between players it is only something to see.
- **The grip** (`boss.grip`, numbers in `GRIP`): he reaches for the neck, lifts and throws. Jump, or hit him first; a guard does not help. Once held, only the buttons on screen, in order, free the player: keep every other way out closed. Screen: `src/boss/grip.ts`.
- **The giant** (`GIANT`), only in the true form: two stomps, each a `quake` through the floor that can be jumped. When he wants either move: `src/ai/boss.ts`.
- His size, the limbs that come out and the wheel of verses are in `src/boss/body.ts`. Each further head and arm has a bone of its own (`xh…`, `xa…`), made with `joint()` in the baker. Portraits: `ravan.webp` is the man (`/model.html?portrait=ravan&ids=ravan&man`), `ravan-ten.webp` the true form (without `&man`).
- `tests/boss.test.ts` checks that ignoring this mostly loses and using it helps clearly. Keep it that way when changing numbers.
- Emotes: `src/boss/emotes.ts`, a line and a pose each. They play in turn, so none repeats before all have been seen. Add one to `EMOTES` and a case to `flexPose` before the `default`.
- Seals, speech bubble and hints: `src/boss/hud.ts`. The arrival as cubes: `src/boss/entrance.ts` (picture) and `entry.ts` (words, sounds, skipping). It plays before the match, not before a rematch, and the sim waits for it.
- He has twenty arms and ten heads, as in the Ramayana. The thousand arms belong to another king, Kartavirya Arjuna. The claps, the change of shape and the storm-cloud colour follow Aranya Kanda 49. The verses are the first of the Shiva Tandava Stotra. The nectar in his navel comes from later tellings: call it a legend.

## Trash talk, last jokes and home advantage
- **Trash talk** is text only: lines and rival arguments in `src/meta/banter.ts`, shown by `src/ui/talk.ts` (one bubble a side, at most one line every 6.5 s in a fight). The lines are jokes written for this game, never quotations; the science in them is true, and the sages stay dignified. With `mods.talk` the first round waits `INTRO.talk` seconds for the argument; a strike cuts it short.
- **The last joke** (`src/render/finisher.ts`, `GAGS`) follows the knock-out that decides a match. It is a picture only and cannot touch the rules. For the losers in `GENTLE` it happens beside them.
- **Home advantage** (`src/sim/home.ts`, `HELP`, numbers in `HOME`) is part of the simulation, without chance. The place helps the fighter who lives there: something comes down on the visitor after a warning, or a spot opens that the owner can use and the visitor can close. In two-player matches (`mods.shared`) it helps both alike. Drawn by `src/render/helper.ts`, told in `HELPS` (`src/meta/places.ts`), used by the CPU in `src/ai/bot.ts`.
- Everything drawn for these is made in `Stage.warmUp`, so nothing is built during a fight.

## Rules that keep it working

1. **The sim is the only truth.** `src/sim` imports no DOM, three.js or audio. The renderer reads the fight and never writes to it. Anything that affects damage, position or timing belongs in `fight.ts`.
2. **Keep the sim deterministic.** No `Math.random()`, `Date` or real frame time there. The bot takes its random source as an argument so tests can seed it.
3. **Talk through events.** When something happens that others should show or play, push a `GameEvent`; `Stage.onEvent`, `Director.onEvent` and `Game.react` respond to it.
4. **The bot never cheats.** Difficulty changes reaction time and decisions, never damage or health.
5. **Later fighters are harder to play, not stronger.** All ultimates total `ULT_DMG`. Every scientist must win between 40% and 60% in the balance test; aim for 46 to 54%.
6. **Text must match behaviour.** `inGame` in `laws.ts` describes what the code does. Change one, change both. Real-world facts need to be true; label legends as legends. Patanjali, Sushruta and the others are revered: keep their verses exact and sourced (`chant` in `laws.ts`), never invent one, and never make them comic.
7. **Colour is never the only signal.** Each law family also has its own shape.

### Two-player matches
- **Rollback** (`src/net/rollback.ts`), as in Street Fighter 6 and Tekken 8. Both browsers run the same `Fight` and send each other only controls. Our own act after `delayFor(ping)` ticks (1 or 2); the other player's are guessed: walking and guarding go on, nothing new is pressed. When the real ones differ, `Fight.load()` goes back to that tick and the fight is played again up to now, in the same frame (8 ticks take about 0.2 ms on a laptop). After `WINDOW` ticks without news it waits.
- **A new field of `Fight` belongs in `save()` and `load()`** (fields of `Fighter`, `spirit` and `boss` are copied by themselves). Keep state plain data: no classes, functions or shared objects. A test compares a replayed fight with the original.
- Events are shown at once and never twice. Those in `CERTAIN` (round, ko, over, scenes, clashes) wait until they cannot change; add an event there if showing it wrongly would be worse than a few frames late. A correction moves fighters by `slip`, which `Stage.render` fades out.
- Any difference between the two sims breaks the match, so in `src/sim` use `trig.ts` instead of `Math.sin`, `Math.cos`, `Math.pow` or `**`: browsers may round those differently.
- Controls go through a second data channel that may lose messages; every message repeats what is not yet confirmed. Whoever is ahead runs up to 6% slower (`pace`).
- **Both clocks must keep real time**, or a far-away player freezes: no slow motion during an online round (`online` in `Game.loop`), and time lost in a hiccup or while waiting is made up for within a few frames.
- **Quick match** is `do: 'find'` in `server/meet.mjs`: one open line for everybody. Codes work from anywhere; the list shows only games on the same network.
- **Both players need the same version.** `__RULES__` (`vite.config.ts`) is a fingerprint of `src/sim` and the connection code; browsers compare it when they connect and refuse a match if it differs. A tab left open during a deploy is the usual cause.
- **A broken line is mended** (`MeetWire.mend`): both browsers meet again through `do: 'mend'` with a key they share, for up to a minute, while the match waits. Numbered messages are sent again, so nothing is lost. Only `#bye` or a closed page ends a match at once.
- **Relay**, optional: with `TURN_HOST` and `TURN_SECRET` set in Vercel, `do: 'ice'` hands out passwords for it that lapse after three hours. `tools/relay.sh` makes one on Azure and costs money while it exists, so ask the owner first.
- The host decides when both players move on: `Versus.phase` goes `select`, `place`, `load`, `fight`, `result`. Only the host can choose the place or start.
- A cutscene is part of the sim (`fight.scene`, `SCENE_TIME`), so both computers play it in step. Neither player can skip it.
- Checksums are compared once a second. A mismatch stops the match and returns both players to character select.
- The local player is `Game.you`, which is side 1 for the player who joined. Do not assume side 0 is the player.
- Anything that helps one player (answer hints, slowed time) stays solo-only. Two-player results never touch the save.
- `Versus` talks to a `Wire`: `MeetWire` on the website, a WebSocket to `tools/lan.mjs` on a player's own server. Add `?web` to a local address to use the website's route with an in-memory store.
- To try it on one computer, open the game in two windows side by side. A hidden window pauses the match.

### Watching live
- The **Live** button in a fight and **Share live** on the two-player selection make a link, `/?watch=CODE`. It works for solo and two-player matches, from the middle of a fight, and stays valid from fight to fight until the player stops it or leaves the page.
- No picture is sent. `Broadcast` (`src/net/live.ts`) records both players' controls of every fight (`Tape`); a viewer gets how the fight began (`Spec`) and the tape, runs through what was missed, and plays along about half a second behind (`Game.follow`). Between two players only final controls are sent (`Rollback.tape`).
- **Whatever changes a fight must be in `Spec` or on the tape.** A new constructor argument, modifier or field of `Input` has to be added in `live.ts` (as `extra` does for the boss's moves) and checked in `parseLive`. `tests/live.test.ts` compares both fights; a checksum every five seconds makes a viewer join again if they differ.
- The player's browser sends to each viewer directly, `SEATS` at most. `/api/meet` only introduces them (`stage`, `doors`, `knock`, `admit`, `seat`). While a match is shared this costs about 30 Redis commands a minute, and it stops by itself after 15 minutes without fights and viewers.
- For a viewer `Game.shared` is true: nothing is saved, slowed down or counted. The other player is told when a match is shared.

### Stories and checkpoints
- `Save.chapters` counts finished chapters, for everybody alike. `tests/story.test.ts` checks that all stories have the same number of chapters, the same shape and about the same number of words.
- Real events must be true. If something is a legend, say so. What happens between characters who never met is the game's invention: keep it to the fight and never put words in a real person's mouth.
- `Fight.checkpoint()` and `restore()` hold what a round starts with. **If you add something to `Fighter` that survives a round, add it to `Carry`**, or a continued match will differ from the original (tested).
- `loadSave()` drops a stored match that is damaged, out of date or no longer allowed (`tidyRun`). Two-player matches are never stored.

### Performance
- Target 60 FPS on ordinary laptops and phones. Do not allocate per frame in hot paths or touch the DOM unless a visible value changed (see `UI.tick`).
- CSS animations may use only `transform` and `opacity`.
- Static arena geometry is merged into a few meshes. Add detail to the `S`, `C` or `E` arrays, not as separate meshes.
- Anything first drawn mid-fight causes a stutter. `Stage.warmUp` draws all effects behind the versus card; list new effect kinds in `KINDS` so they are included.
- Never compile a shader during a fight, also not when quality changes: use a uniform instead of a define. Shadows go and come through `shadow.intensity`, never `castShadow`, and `Stage.warmUp` builds the programs of every tier behind the versus card. Online, a stall on one computer freezes the other as well.
- Only the two fighters in a match are downloaded. The last three arenas stay in memory.

### Light, fog and cloth
- The cel shading is the diffuse light. Reflections, sun glint and the light of the place are added after it in `toon.ts`, from `ROUGH` and `METAL` by material id.
- `Surroundings` photographs the place once after it or its sky changes (`mark()`), never per frame. The floor is on the layer `AROUND` only for that camera.
- Fog is walked at about a third of the resolution and laid over the place **before** the fighters are drawn, so it needs no depth buffer. Tiers 0 and 1 update it every second frame.
- The colour grade is two blended rectangles and works on every tier.
- `Sheet` keeps its points in world space and hangs under the wearer only to come and go with them. Call `reset()` when a wearer is put somewhere else. Add a garment in `WEAR`, a flag or a field of plants in `LIFE`.
- `TIERS` sets fog steps and the share of particles and plants. Measure before you raise them.

### Shader traps
- Effect shaders use the `glsl()` helper in `vfx.ts`. It already declares uniforms `t` (time) and `k` (strength) and varyings `u` (uv), `n` (normal) and `v` (view), plus the noise function `ns(vec2)`. **Do not name your own uniform any of these**, or the shader will not compile.
- `mat` numbers in `kit.ts` and the baker must match `MAT` in `textures.ts`.

### Statistics and /admin
- `/admin` needs the `ADMIN_KEY` environment variable in Vercel (16 characters or more). Without it the page stays shut; the game still works. Changing it needs a new deploy.
- **Never slow the game down for a number.** `stats.ts` starts after the menu is up, keeps matches in memory and sends them later, and fails silently. Do not send anything per frame or per hit.
- **Keep it anonymous.** No names, addresses or typed text. If you record something new, say so in the line at the bottom of How to play.
- `pulse()` accepts only known values, because anyone can call it. Extend its lists, never store raw input.
- The database's free plan allows 500,000 commands a month and also introduces two-player matches. `ALLOWANCE` caps statistics per day so that matching keeps working.
- To try it locally: `ADMIN_KEY=<16+ characters> npm run dev`, play at `/?web`, then open `/admin`. Numbers live in memory until the server stops. Previews on Vercel count separately from the live site.

## How to add things

TypeScript helps here: most tables are `Record<FighterId, …>`, so after adding an id, `npm run typecheck` lists many of the missing pieces. The items marked **(not type-checked)** fail silently.

### Tune a move
Edit `src/sim/tuning.ts` (cost, windup, recovery, damage), or the law's case in `Fight.stepEntities` for reach and stun. Strikes are in `STRIKES`, one row for each character; a tenth of a second faster is worth a lot, so change them in small steps and keep `STRIKE_TEXT` true. Then measure with a large sample:

```bash
N=40 SHARD=1 npx vitest run tests/balance --reporter=verbose
```

It prints win rates and damage per law. Different `SHARD` values play different matches. If a fighter is weak only in the CPU's hands, check its preferred ranges in `BRAIN` first.

### Add a scientist
1. **Id:** add it to `ROSTER` in `src/sim/types.ts` and to `FIGHTERS` in `server/stats.mjs`, or its matches are not counted. The order is the menu and unlock order.
2. **Rules:** add `MOVES`, `SPEED` and `BRAIN` in `tuning.ts`. In `fight.ts`, add three cases to `release()` **(not type-checked)** and one to `releaseUlt()` **(not type-checked)**. New attack objects need a name in `ENTITY_KINDS` and a case in `stepEntities()` **(not type-checked)**.
3. **Model:** write a sculptor in `tools/bake-models.mjs`, add it to `sculptors` and give its parts materials in `MATS`. Bake it and look at it in `/model.html?ids=<id>`. A tool for strikes goes in `TOOLS` in `arms.ts`. Reuse the shared helpers (`gown`, `jacket`, `trousers`, `shoes`, `beard`, `glasses`).
4. **Portrait:** open `/model.html?portrait=<id>&ids=<id>`, click the save link, and put the file at `public/faces/<id>.webp` **(not type-checked)**.
5. **Animation:** in `poses.ts` add `IDLE`, `WIN`, `GAIT`, `BLOWS` and `GUARDED` (without the last two they strike and guard bare-handed), and `<id>.force`, `.field`, `.frame`, `.ult` in `CAST` **(not type-checked)**. Each cast is a windup pose and a release pose.
6. **Effects:** list the kinds in `KINDS` and draw each one in `buildAttack()` in `attacks.ts`. The `default` case draws Noether's ultimate, so a forgotten kind will look like that **(not type-checked)**. Add colours to `HUES` (`vfx.ts`) and `RIM` (`model.ts`). For an ultimate, add its kind to `BIG` and choose a camera shot under `ultfire` in `director.ts` **(not type-checked)**.
7. **Arena:** see the next section.
8. **Texts:** five entries in `LAWS`, about two quiz `QUESTIONS` per law **(not type-checked)**, a `BIO` in `roster.ts`, and optionally a rivalry line in `PAIR`.
   Also a story in `STORIES` and a line in `STRIKE_TEXT`.
9. **Special move:** a `<id>.special` law text, two poses under `<id>.special` in `poses.ts`, and a set in `BUILD` in `cutscene.ts`. Everything in a set must be a function of the scene time `t`, with particles as the only exception.
10. **Unlocking:** whoever has chapters in `STORIES` is in `HEROES`, a possible starting character. A new character needs a full story and one chapter in everybody else's.
11. **UI and sound:** a `--<id>` colour in `ui.css` **(not type-checked)**; the selection grids resize themselves. Add sounds to `VOICE` and `LANDS` in `game.ts`, a row in `STRIKE_VOICE`, a piece in `THEMES` and an echo in `ROOM`.
12. **Tests:** add a test for the physics the scientist teaches (see "the physics each scientist teaches" in `tests/fight.test.ts`), then run the balance command above.
13. **Cutscenes:** stage their fifteen chapters in `src/story/scenes.ts`, and add a row for them to everybody else's story; `tests/scenes.test.ts` finds missing rows and unknown props.

A new scientist also needs lines in `LINES`, a joke in `GAGS`, and `HELP`, `HELPS` and `THINGS` for the home ground; the type checker names the ones that are missing.

### Add or change an arena
Arenas are functions returning a `Venue` in `src/render/venues.ts`, registered in `VENUES`. Its name and year are in `PLACES` in `src/meta/places.ts`. The picture on the location screen is `public/places/<id>.webp` **(not type-checked)**: with `npm run dev` running, take it with `node tools/shoot-places.mjs <id>`.
- `S`: static geometry. `C`: static geometry that casts shadows. `E`: self-lit geometry such as lamps and windows.
- `floor` paints a repeating 1024 px tile. `far` is the back edge of the floor (negative z).
- `sky: null` uses the skies the player has unlocked. A named sky fixes the mood.
- Give it a row in `LOOK` (`look.ts`, required) and, if something should grow or fly there, in `LIFE` (`life.ts`).
- `air` adds petals, embers or snow in the air.
- `extras` holds moving or transparent objects, and `tick(clock, timeLeft)` animates them.
- Fighters move along x between -7.4 and 7.4 at z = 0. Keep scenery behind about z = -4.5 and check it on a narrow phone screen.

### Add an action or change the standard keys
Edit `ACTIONS` in `src/meta/controls.ts` and add the name to `Action`. The Controls sheet lists it by itself, and players with saved keys get its standard keys unless they already use them. Hints on screen must print `keyName(save.keys[action][0])`, never a fixed letter.

### Add a sound
Add a name to `Sound` and a case in `make()` that uses `T` (tone) or `H` (noise) in `audio.ts`, then trigger it from `Game.react` with the place on the stage, `A.play('zap', x)`, so that it comes from the right side.

### Add saved data
Add the field to `Save` and `fresh()` in `save.ts`, and **validate it in `loadSave()`**. Players already have saves, so missing or damaged fields must fall back to the default. Do not change the storage key.

### Add a daily experiment
Add an entry to `EXPERIMENTS` in `save.ts`. The modifiers are gravity, energy, damage and clocks.

## Before you call it done

1. `npm test` and `npm run build` pass.
2. Play it in a browser: the new feature, a rematch, and a return to the menu, with no console errors.
3. Check 1280×720, a phone in portrait (390×844) and a phone in landscape (844×390).
4. For new effects or arenas, confirm it stays at 60 FPS in `npm run preview`, not only in dev.

## Deploying

The site is on Vercel's free plan, configured by `vercel.json`, and connected to this GitHub repo.

- **A push to `main` goes live** at https://qed.akshatcodes.me, usually within a couple of minutes. Run `npm test` first: Vercel only runs `npm run build`, so a failed build is not published but a failed test is not noticed.
- **A push to any other branch** gets its own preview link instead. Use a branch for anything unfinished.
- **Two-player matching needs an Upstash Redis database** connected to the Vercel project (it sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`). Without one, `/api/meet` answers 503 and the hosted site is solo only.

Never commit `.env*` or `.vercel/`.
