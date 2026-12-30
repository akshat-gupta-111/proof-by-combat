# Proof by Combat

A 3D browser fighter where the laws of physics are the attacks. One developer, fourteen scientists, a final boss, sixteen arenas, solo against the CPU or two players online, no login.

Live at https://qed.akshatcodes.me. Every push to `main` deploys there. Developers: read [CLAUDE.md](CLAUDE.md) for the architecture and step-by-step guides.

    npm run dev        # http://localhost:5199
    npm run lan        # two players: build, then serve to other computers on your network (port 5198)
    npm test           # combat rules, counters, bot balance
    npm run build      # typecheck + production bundle in dist/
    npm run bake       # re-sculpt public/models/*.glb from tools/bake-models.mjs

`/model.html` (dev server only) is a model turntable; add `?face` for close-ups.

## Two players, anywhere
Both players open the site and choose **Two players**. **Quick match** pairs you with whoever else is looking. To play a friend, press **Host** and send them the code; on the same network your game also shows up on their screen by itself. Nothing to install or run.

The two browsers talk to each other directly and use rollback, as modern fighting games do: your own buttons act at once, the other player's are guessed for a few frames, and a wrong guess is corrected before the next picture. The small number at the edge of a fight is the length of the line in milliseconds. A direct connection means that the other computer can see your internet address, as in most peer-to-peer games.

**Watch live:** press **Live** next to Pause in any fight and send the link. Whoever opens it sees the match as it happens, up to 12 people at once, without installing or signing in. The link works until you stop sharing or leave the page.

A few routers and mobile networks block direct connections. `tools/relay.sh` sets up an optional relay on Azure for those players; it costs money while it runs.

**One-time setup on Vercel** (project owner): in the project, open **Storage**, create an **Upstash Redis** database (the free plan is enough), connect it to the project, and deploy again. That provides `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Until then the site offers solo play only.

**Without internet:** run `npm run lan` on one computer and open the address it shows on both.

| Folder | Job |
| --- | --- |
| `src/sim` | Deterministic 60 Hz combat. No DOM, no three.js. Numbers live in `tuning.ts`. |
| `src/ai` | CPU player. Uses the same `Input` as a human; level changes only reaction time and decisions. |
| `src/render` | Reads the sim and draws it. Never writes game state. |
| `src/meta` | Law texts, quiz, ranks, mastery, daily experiment, localStorage save. |
| `src/net` | Two-player matches: rollback, lobby session, direct browser connection. |
| `api`, `server` | The matching service that introduces two browsers on the website. |
| `tools/lan.mjs` | The same for `npm run lan`, without internet. |
| `src/ui`, `src/audio` | HUD, menus, touch controls; fully synthesised sound. |

Inside `src/render`: `director.ts` runs the camera and its cinematic shots, `physics.ts` is the rigid-body world for loose props (cannon-es, visual only), `ragdoll.ts` takes over a knocked-down body, `mirror.ts` draws floor reflections, `textures.ts` generates every surface pattern in code, `env.ts` and `haze.ts` make the light and the fog of each place, `cloth.ts` simulates capes, shawls and flags, and `quality.ts` lowers resolution and effects when frames run slow.

**Adding a scientist, arena or law:** follow the checklists in [CLAUDE.md](CLAUDE.md).

## Roster and arenas
Sixteen fighters (`src/meta/roster.ts`), each with a home arena (`src/render/venues.ts`), five attacks (`src/meta/laws.ts`), effects (`src/render/attacks.ts`) and a special move with its own cutscene (`src/render/cutscene.ts`). The player picks the fight location before each new pairing; in a two-player match the host does. Keys can be changed under **Controls**. Every home arena helps the scientist who lives there, rivals trade jokes before, during and after a fight, and each winner has a silly last joke.
A new player chooses any of fifteen characters and plays that character's story, fifteen chapters each (`src/meta/stories.ts`). Every rival beaten in a story joins the team, and the final boss waits at the end. `/?vs=tesla` is a challenge link to any rival; in development `&as=curie` also picks your fighter.

## Statistics
The game counts visits and matches anonymously; players can switch it off under How to play. The owner sees the numbers at `/admin`, which needs `ADMIN_KEY` set in the Vercel project. Details are in [CLAUDE.md](CLAUDE.md).

## License
[MIT](LICENSE)
