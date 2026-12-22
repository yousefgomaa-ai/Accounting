# Story JSON format

```jsonc
{
  "title": "…", "handle": "@Two_PathsStories", "fps": 60, "motionBlur": 3, "fadeOut": true,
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
* Length rule: all scene durations together = **35–50 s** (`validate` warns otherwise).
