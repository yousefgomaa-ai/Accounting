---
description: Make a Two Paths video from an idea using Stickman Studio (stills first, then render)
argument-hint: <idea in Arabic or English, optionally decor/look/fx choices>
---
Read `stickman_3d/studio/CLAUDE.md` and `stickman_3d/studio/STORY_FORMAT.md`, then run `node stickman_3d/studio/cli.mjs catalog`.

User idea: $ARGUMENTS

1. Turn the idea into a beat sheet (≤ 30 s, one clear story, no random extras). Show it in 6–10 short Arabic lines.
2. Choose decors / looks / props / fx from the catalog (honour any the user named). If something is missing, extend the library first.
3. Start from a template (`new`) or a screenplay (`script`) when one fits, else write `stickman_3d/studio/stories/<slug>.json` with `"engine": 2`. Run `check` until it has no errors or warnings, then `stills` at ~12 key times, and send the sheet with SendUserFile.
4. STOP and wait for the user's "رندر". Only then run `render` (background + polling), verify ffprobe + QA sheet, send the MP4, commit and push.
