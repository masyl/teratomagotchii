# Hand look: pixelated dithered hands and fading forearms

You build the look of Toma's hands for the game prototype "Tera Tōma Gotchii" in /Users/mathieu/dev/byebye/teratomagotchii. The shell already runs; your package key is `look`.

READ FIRST: docs/DESIGN.md (the owner's words), docs/ARCHITECTURE.md §3, §5 (pipeline, tHands contract, composite and look chunks), §6.1, §6.3, §12, §13. Read src/stubs/look.js (the minimal version of what you replace), src/render/compositeShader.js, src/hands/Hand.js, src/rig/HandRig.js.

RULES: Do not commit. No git command that changes the index or the working tree. Read nothing outside this repository. Never start a server on port 5210. No new dependency. Other workers edit other files in this checkout at the same time: edit ONLY your owned files, never src/main.js, the stubs, the pipeline, Hand.js or another package's files. If a contract seems to be missing something, work inside your files and report it in your final message. Targeted checks only.

THE TARGET LOOK (the owner likes the hands of the game White Knuckle; do not fetch anything, this is the description): first-person bare-shaped hands that are flat, almost pure white, with a crisp PIXELATED silhouette (visible stair-stepped pixels on the edge, a thin dark pixel outline), a couple of tones of DITHERED pixel shading on the fingers and knuckles, and a slight tint from the scene's light (pinkish in a purple room). They read brighter and at a different pixel density than the dark, grainy, low-res world behind them. The hands include FOREARMS, and "the rest fades out".

BUILD: src/hands/look.js exporting createHandLook(game) with exactly the return shape of §6.3. src/hands/handMaterial.js: the ShaderMaterial for the CPU-skinned hand mesh (plain attributes position, normal, partId) that writes the tHands contract of §5 (R light, G solidity, B linear view depth in cm with uniforms.uDepthBias applied, A coverage); it must render correctly on the mirrored left hand. src/hands/forearm.js: createForearm(side) returning { object, update({ wrist, elbow, handQuaternion }) }: a tapered low-poly forearm from the wrist to the elbow, on HANDS_LAYER, that hides the wrist seam and whose solidity falls to 0 before it reaches the screen edge or the near plane wherever the hand is. src/hands/handLook.glsl.js: the handLook chunk: visibility against the scene depth (hide a hand pixel that is behind the scene depth plus about 0.4 cm), a one-hand-pixel dark outline around the visible silhouette and on inner depth steps (a finger over the palm), two or three tones with a 4×4 ordered dither (bayer4), the light tint, and the forearm dissolve as a dither on solidity. setLight({ direction, tint, ambient }) feeds the material and the chunk. Expose the numbers (tone thresholds, colours, outline colour and depth step, fade range) in `params`, live.

VERIFY: write scripts/check-look.mjs on scripts/lib/harness.mjs with launch({ only: ['look'] }) (always `only`, so siblings' unfinished files cannot break your run; the harness fails if your package fell back to the stub). Use game.hands.left / right (setPose with ids of src/poses such as 'fist', 'splayed', 'pointer'; aim; snap), game.handLook.setLight, game.pipeline.setPixelScale, game.time.advance, and save shots named look-*.png: both hands idle, a fist, a hand in front of and behind the stub sphere (it must be hidden behind it), hands near the bottom corners and near the centre (forearms always dissolve, never a hard cut), a pink tint, hand pixel sizes 2 and 4. Open your screenshots and judge them against the target look. Also run `npm run smoke -- --only look`. Final message: what you built, the checks and shots, anything you could not reach.

## Owned files
- src/hands/look.js
- src/hands/handMaterial.js
- src/hands/forearm.js
- src/hands/handLook.glsl.js
- scripts/check-look.mjs

## Contracts
Implements: createHandLook(game) → { chunk, createMaterial(side), createForearm(side), setLight({ direction, tint, ambient }), params } (ARCHITECTURE §6.3); the tHands contract and the GLSL function `vec4 handLook(vec2 handPx, float sceneDepth)` (§5); material.uniforms.uDepthBias. Consumes: the composite helpers bayer4, luma, handTexel, sceneDepthAt and the pipeline uniforms (§5); HANDS_LAYER (src/render/layers.js); CONFIG; game.camera; Hand calls createMaterial / createForearm and forearm.update each frame (§6.1).

## Commit message (for the integrator, do not commit)
Hands: pixelated dithered look with outline, light tint and fading forearms
