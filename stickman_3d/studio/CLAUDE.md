# Stickman Studio — instructions for Claude Code

You are the director/operator of a **video-production engine** for the YouTube channel **@Two_PathsStories** (Egypt).
The user gives an idea (and sometimes picks decor / character look / effects); you turn it into a **story JSON**, preview stills, then render.
Chat with the user in **Egyptian Arabic**. Be concise. Never claim QA that wasn't done.

## Hard rules (from the user — never break)
1. **Character body is LOCKED** (`engine/figure.js`): glossy sphere head, thick tube limbs, capsule torso, pill shoes. Never edit its geometry for one video.
   Variety = `look` (palette + accessories) only → `library/characters.js`.
2. **Handle `@Two_PathsStories` stays at the TOP-center** of every video (`#wm` in `player.html`; `story.handle`).
3. **No story inventions** when adapting a reference video: keep its idea/beats/pacing; change only the visual world. (Exception: user explicitly asks for added action.)
4. **Stills BEFORE render.** Always run `stills`, send the contact sheet (`SendUserFile`), wait for "رندر". No short sample videos.
5. True **2D canvas**, not 3D. 1080×1920, 60 fps, H.264 yuv420p, CRF 18, **≤ 30 s** (`"fit": 29.5`; the user's latest preference, clarity beats length), **silent** unless asked.
6. Never put the user's personal details (email etc.) in external requests.
7. After finishing: commit + push to the session branch.

## Pipeline (every video) – engine 2
Fastest path first: a template, else a plain-text screenplay, else JSON by hand. All three give the same story JSON.
```
node studio/cli.mjs new                                     # list templates; new <template> <name> field=value ...
node studio/cli.mjs script idea.txt <name>                  # screenplay -> stories/<name>.json (syntax: SCRIPT_EXAMPLE in engine/script.js)
node studio/cli.mjs catalog                                 # what exists
node studio/cli.mjs check  studio/stories/<name>.json       # compile + review; fix every error and warning
node studio/cli.mjs stills studio/stories/<name>.json 1 5 9 # -> out/<name>/stills/sheet.png  (send to user, wait for "رندر")
node studio/cli.mjs render studio/stories/<name>.json       # -> out/<name>/*.mp4 + qa_sheet.png + ZIP + README
```
New stories use `"engine": 2` (see STORY_FORMAT.md): say *what happens* and the compiler does walking distance, facing, timing, hand contacts, holding objects and camera. Stories without `engine` keep the old path and must render exactly as before.
Web UI: `node studio/cli.mjs serve` → http://localhost:4173/app.html (stories saved in `stories/`, same JSON as the CLI).
Long renders (>100 s) must run in the background (`nohup … &`) and be polled with short waits (tool limit is 120 s).

## Reference-video workflow
1. Analyse the reference (ffmpeg frames → contact sheets). 2. Write the beat sheet (timestamps → what happens).
3. Pick decor/looks/fx from the catalog that give it a *new look* but the *same idea*. 4. Write the story JSON. 5. validate → stills → show user → render on go-ahead.

## Extending the engine (when the catalog lacks something)
- New decor → `library/decors.js` (`bg`, optional `fg`, `pal`, `ground`). New prop → `library/props.js`. New effect → `library/fx.js` + `FX_INFO`. New look → `library/characters.js`.
- New act → `engine/acts.js` (`ACTS2`, with `ar` and `cat`). New holdable object → `library/objects.js`. New motion graphic → `library/mg.js` (`MG`, with `ar`, `f`, `ex`). New template → `library/templates.js`. They appear in the app, catalog, gallery and script parser by themselves.
- New furniture/scenery for engine 2 → `library/decors2.js`; night routine / café / building time-lapse / close-ups (calendar, piggy bank, alarm), thought bubbles → `library/life.js`; modern squad (`man`: run/kneel/crouch/stand/sit + rifle poses), general, ruined city night to dawn (`city`), explosions (`boom`), tracers, tank, carrier, shattering shout text (`shout`), ^ mark → `library/squad.js`; helicopter (`heli`), school bus on a cliff (`bus`), winch rescue, flying bike, snowstorm sky → `library/rescue.js`; classroom, motorbikes with riders (`ride`), race tracks, racing helmet → `library/race.js`; ice wall, climber with axes and rope (`body`, `axe`, `rope`), yard through the seasons, summit → `library/climb.js`; split screens (`pane`), call bubbles (`chip`), phone close-ups, hair/beard/party hats (`deco`), birthdays, kitchen, hospital → `library/mom.js`; chained crowd (`rows`, cached sprites), real chains (`chain`), pit, night strikes, dawn duel, aerial nested triangles → `library/chains.js`; **landscape** winter war: snowy forest in 4 lights (`land`, `pine`, `trunk`, `branch`), soldiers with coats/helmets/fur hat (`man`), rifles and machine guns, tank and truck, trench, mortar → `library/winter.js` + scenes `winter1.js`; skis (`skier`), bottles, campfire, sniper scope, slow-motion bullet → `winter2.js`.
- Long / 16:9 videos: `"size": [1920, 1080]` in the story (only 9:16 is the default); films over 60 s are rendered in 75-frame chunks (`CHUNK=n`, `RESUME=1` keeps finished ones; the `v_truck` close-up eats ~60 MB per frame in Chromium).
- Film sound: `sound/white_ghost_mix.py` (numpy + scipy) synthesises effects and score to a WAV; shot times are logged from the drawing code, so picture and sound match. Add it to the finished MP4 with ffmpeg.
- App (`app.js`): steps ابدأ/الكلام/الشكل/الصوت/خلّص + advanced tabs. Story-wide `words`, `paint`, `filter` → `engine/custom.js`; `sound` → `engine/sound.js` (browser export only, the CLI render stays silent). A new finished story for the app: add it to `library/kits.js` (KITS, CAST, HITS), then `node cli.mjs words`; draw its text through `word()` and its clothes from `LOOKS` so users can change them.
- After any engine edit: run `gallery` and `stills` on `stories/demo.json` to prove nothing broke.
- Everything must stay deterministic: `frame(n)` may depend only on `n` (parallel segments are rendered by separate browsers).

## Quality checklist before saying "done"
- ffprobe printed by `render` shows 1080×1920, 60/1, yuv420p, expected frame count, no audio.
- `qa_sheet.png` viewed (Read it). Mention honestly: foot-sliding / hand-contact were **not** checked frame-by-frame unless you did.

- `library/rocket.js` (`k_*` decors, story `just_a_box`): childhood dream to the moon; cardboard and real rocket (`ship`), school yard crowd (`mob`), hip pocket close-up (`tuck`), astronaut (`astro`), crayon drawing that becomes real (`drawing`, `moonReal`). Sound: `sound/just_a_box_voices.py` + `sound/just_a_box_mix.py`.
- `library/reaper.js` (`r_*` decors) + `sound/counting_slow_voices.py` + `sound/counting_slow_mix.py`: Death / ages-of-a-life pack, voices by Kokoro (sherpa-onnx 1.12.40), own score. The mp4 is muxed with the mix after the render.
