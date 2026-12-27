# Proof by Combat

A 3D browser fighter where the laws of physics are the attacks. Eight scientists, eight arenas, player vs CPU, no login.

Live at https://qed.akshatcodes.me. Developers: read [CLAUDE.md](CLAUDE.md) for the architecture and step-by-step guides.

    npm run dev        # http://localhost:5199
    npm test           # combat rules, counters, bot balance
    npm run build      # typecheck + production bundle in dist/
    npx vercel@latest deploy --prod   # live at qed.akshatcodes.me (CLI v46 is too old and gets a 403)
    npm run bake       # re-sculpt public/models/*.glb from tools/bake-models.mjs

`/model.html` (dev server only) is a model turntable; add `?face` for close-ups.

| Folder | Job |
| --- | --- |
| `src/sim` | Deterministic 60 Hz combat. No DOM, no three.js. Numbers live in `tuning.ts`. |
| `src/ai` | CPU player. Uses the same `Input` as a human; level changes only reaction time and decisions. |
| `src/render` | Reads the sim and draws it. Never writes game state. |
| `src/meta` | Law texts, quiz, ranks, mastery, daily experiment, localStorage save. |
| `src/ui`, `src/audio` | HUD, menus, touch controls; fully synthesised sound. |

Inside `src/render`: `director.ts` runs the camera and its cinematic shots, `physics.ts` is the rigid-body world for loose props (cannon-es, visual only), `ragdoll.ts` takes over a knocked-down body, `mirror.ts` draws floor reflections, `textures.ts` generates every surface pattern in code, and `quality.ts` lowers resolution and effects when frames run slow.

**Adding a scientist, arena or law:** follow the checklists in [CLAUDE.md](CLAUDE.md).

## Roster and arenas
Eight scientists (`src/meta/roster.ts`), each with a home arena (`src/render/venues.ts`), four laws (`src/meta/laws.ts`) and effects (`src/render/attacks.ts`). The arena is always the rival's home ground.
Newton and Einstein are free; the others are won in duels that open by rank (`src/meta/save.ts`). `/?vs=tesla` is a challenge link to any rival; in development `&as=curie` also picks your fighter.

## License
[MIT](LICENSE)
