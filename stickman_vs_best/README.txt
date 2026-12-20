WHO BECOMES THE BEST?  --  Talent vs Hard Work vs Consistency
Cinematic stick-figure VS animation  |  Channel: @Two_PathsStories

HOW IT WAS GENERATED
Fully procedural: Python + Pycairo draws every frame (2-bone IK stick figures, ball physics
simulated with gravity / rim / backboard collisions), OpenCV adds soft bloom, FFmpeg encodes.
No images, slideshows or stock footage. Silent video (no audio track, no copyrighted music).

DEPENDENCIES
  Python 3.10+, numpy, pycairo, opencv-python-headless, ffmpeg (libx264), font "Liberation Sans Bold"
  pip install numpy pycairo opencv-python-headless

RE-RENDER
  python3 src/render.py video out/who_becomes_the_best_60fps.mp4      # full video (~1.5 min on 4 cores)
  python3 src/render.py keyframes qa 0.3 6 12 27.6 39.75 43.5          # PNG previews at given seconds
  The channel watermark is the HANDLE constant at the top of src/render.py.

RENDER SETTINGS
  1080x1920 (9:16) | 60 fps | H.264 (libx264, CRF 18, preset medium) | yuv420p | 44.0 s | 2640 frames | no audio

SCENE-BY-SCENE TIMING (seconds)
  0.0-3.5   HOOK     Consistency sets and shoots, camera pushes onto the net, swish at 1.30, pull-out to wide
  3.5-8.6   INTRO    Title + labels; camera visits Talent (4.7), Hard Work (6.4), Consistency (7.9)
  8.6-18.3  STRUGGLE Day counter starts (Day 1->60). Talent leads. Talent misses at 18.0, shrugs, sits at ~18.6
                     bubble "I'M ALREADY GOOD." (18.7)
  18.3-26.6 ESCALATE Hard Work races ahead (Day 60->150), sweat, tremor; bubbles "STILL TRYING." (12.4) / "KEEP GOING." (22.6)
  26.5-30.0 BURNOUT  Hard Work lamp flickers out, embers, hunched collapse (27.2), dutch-angle camera, bubble "I'M DONE." (27.7)
  31.0      CROSSING Day 200: Consistency overtakes (82 vs 80) - gold flash, screen shake, graph ring pulse
  31.0-36.0 BUILD    Time-lapse to Day 328, red aura grows; bubble "ONE MORE TIME." (33.2)
  36.0-40.6 CLIMAX   Slow motion (0.35x): release 37.49, swish 39.71, gold sparks + shake (Day 365, skill 98)
  40.9-44.0 END CARD "CONSISTENCY BECOMES THE BEST." + CTA "SHOW UP EVERY DAY. / FOLLOW FOR MORE"

BEAT-DROP / MUSIC SYNC POINTS (suggested, add your own licensed music)
  1.30  first swish (hook hit)          3.40  title / wide reveal
  8.60  Day counter starts              17.60 Talent gives up
  26.60 Hard Work burnout (drop out)    31.00 DAY 200 crossing  <-- main beat drop
  36.00 slow-motion start (riser peak)  37.49 release           39.71 final swish (biggest hit)
  40.90 end card

STORY / DATA MODEL
  Skill scores: Talent 40 -> 54 (stops day 60) | Hard Work 8 -> 80 (burns out day 150) | Consistency 9 -> 98 (passes everyone day 200)

V2 UPGRADE (render_v2.py)
  Bebas Neue font (assets/fonts, install with: cp assets/fonts/*.ttf ~/.fonts && fc-cache -f), 3-sample motion blur,
  floor shadow + reflection, shorts / sneakers / deltoid detail. Render: python3 src/render_v2.py video out/who_becomes_the_best_v2_60fps.mp4
  Watermark: @Two_PathsStories
