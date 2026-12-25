# Story JSON format

## Engine 2 (use this for new stories)
```jsonc
{
  "engine": 2, "handle": "@Two_PathsStories", "theme": "gold", "fit": 29.5, "bubbles": "dark",   // fit = speed up only if longer
  "characters": { "dad": { "look": "dad_suit" }, "kid": { "look": "kid_blue", "scale": 0.66, "name": "الابن" } },
  "scenes": [{
    "id": "s1", "decor": "park_day", "decorParams": { "tone": "sunset" }, "transition": "wipe",   // duration is optional: it follows the action
    "props":   [ { "type": "bench", "x": -1 } ],
    "objects": { "cup1": { "item": "trophy", "holder": "kid" } },          // optional; "holds" on the actor is shorter
    "actors": [
      { "id": "dad", "x": -1, "steps": [ { "act": "sit", "on": "bench" }, { "act": "hug", "with": "kid", "after": "won" }, { "act": "talk", "say": "Proud of you." } ] },
      { "id": "kid", "holds": "trophy", "steps": [ { "act": "enter", "from": "right", "to": 1 }, { "act": "show", "say": "I won!", "id": "won" } ] } ],
    "mg":      [ { "type": "title", "text": "One hug *changes* everything", "t": 0.3, "dur": 2 } ],
    "camera":  { "shots": [ { "t": 0, "shot": "full" }, { "t": 4, "shot": "close", "on": "dad", "move": "cut" } ] }
  }]
}
```
* **Step:** `act` + any of `to` (metres | actor | object | prop | left/right), `with`, `item`, `on`, `say`, `mood`, `face`, `dur`, `speed`, `run`, `dist`. Timing: runs after the previous step; `after: "<step id>"`, `at`, `delay` move it. A step with only timing/mood just waits.
* The compiler walks people to contact distance, stands them up, turns them to face, and moves an object from hand to hand (`give`, `take`, `pickup`, `put`, `throw`, `drop`).
* **Actor:** `x, face, mood, scale, holds, tag, from, until, pose + on, swap`. **Shots:** wide, full, medium, close, extreme (`push`, `dx`, `dy`, `zoom`).
* **Text:** `*word*` = accent colour, `|` = new line; Arabic works everywhere.
* Lists of acts, objects, props, `mg` types and their fields: `cli.mjs catalog`.

## Engine 1 (old stories, and the special crowd/tower scenes)

```jsonc
{
  "title": "…", "handle": "@Two_PathsStories", "fps": 60, "size": [1080, 1920], "motionBlur": 3, "fadeOut": true,
  "characters": { "hero": { "look": "hero_caped", "acc": ["cape"], "scale": 1.0 } },   // see `catalog` -> LOOKS
  "scenes": [{
    "id": "ordeal", "duration": 6, "decor": "void_night", "transition": "dip|flash|cut", "blur": 5,
    "camera": { "follow": "hero", "lead": 0.9, "y": 1.4, "zoom": [[0,250],[3,330]] },   // zoom = px per metre; or {"keys":[[t,x,y,zoom],…]}
    "props":  [ {"type":"platform","x0":-4,"x1":2.5,"y":0}, {"type":"column","c":5,"r":0.9,"y":1.6,"fall":4.4} ],
    "actors": [ { "id":"hero","char":"hero","x":-1,"steps":[
        {"act":"run","to":2.1,"speed":3.4}, {"act":"jump","to":5,"dur":0.65,"h":1.3,"flip":1}, {"act":"kneel","dur":0.7} ] } ],
    "fx":     [ {"type":"quake","t":0.2,"dur":5,"amp":0.03}, {"type":"boulder","t":1,"T":0.55,"x0":-1,"y0":10,"x1":0.4,"y1":0.05,"r":0.65} ],
    "labels": [ {"t":0.4,"dur":2,"text":"THE CHOICE","color":"#ffc85a","y":330} ]
  }]
}
```
* Actor extras: `"tag": "MONEY"` (name floating over the head, follows it), `"crowd": 30, "spacing": 0.8` (identical followers — give them one `steps` list and a look like `crowd_shadow`), `"rim": {"color":[255,255,255],"a":0.5}` (backlight halo).
* Camera: `yFollow` (0–1, default 0.35) = how much the camera rises with the actor — use ~0.9 on stairs.
* FX `burst` = blinding light burst with rays (climax). Decor `dark_stage` = curtains + spotlight (pair with `stairs`).
* **Pro look (scene options):** `"crowd": {x0,x1,rows,dz,pz,hor,sp,speed,dir,col,fog,fogK,blurFrom,blur,band,freed:[[t,frac],..]}` = depth crowd of hundreds/thousands in perspective rows with fog + blur (`hor` can be keyframed `[[t,v],..]` for an aerial reveal; `freed` = fraction of the crowd that stops/turns white over time); `"reflect": 0.12` floor reflection; `"handheld": 1` camera sway; actors `"swap":[{t,look}]` change look mid-scene (e.g. remove the headband); camera `y` may be keyframed. Decor `plaza_night`. `"light": {color:[r,g,b], a, px, dir:±1, fog, fogColor}` on a scene = real rim light (edge crescent) + depth haze on the heroes. Contact shadows are automatic (`"shadow": false` to disable).
* Units: metres, **y up**, x right. Feet stand on `groundH` (0 for ground decors; platforms/stairs/columns/crates are solid; void_night has no floor → actors need platforms).
* Actor `steps` run in order; each starts where the previous ended. `at` (optional) idles until that time. Acts: see `catalog` (walk, run, jump(flip,h), land, kneel, crouch, sit, slip, celebrate, wave, point, think, hold, idle).
* Time inside a scene is *content time* (affected by `slowmo`). A prop with `"fall": t` drops away from time t.
* Length: ≤ 30 s (`check` warns otherwise).

## `cleanCuts`, `fadeIn`, `fadeOut`
Story options: `"cleanCuts": true` keeps motion blur from mixing two shots at a cut; `"fadeIn": false` / `"fadeOut": false` start and end without black (better for Shorts).
