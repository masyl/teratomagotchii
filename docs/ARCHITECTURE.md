# Bye Bye Hands — architecture

A 3D hand rig drawn to look like the brand's SVG icons: an almost pure white glove, faint shading,
and one thick ink outline of uniform width with round joins. An orthographic camera looks at the
hand; poses set both the hand's posture and how it faces the camera, and each pose names the
fingertip (or knuckle) that acts as the cursor hotspot.

## Visual target

From the "Bye Bye Hands" identity canvas (the reference SVGs):

- Grid: hands drawn on 120 × 140 u. **Stroke 6 u, round joins, ink `#16141C`**, same width at every
  size. The world units here are those same u, so the stroke is 6 world units by default.
- Fill: glove white `#FFFFFF`. Desk background `#E9ECF2`. Accents: cobalt `#3D5AFE`,
  tangerine `#FF7A1A`, polish `#FF4F9A` (the hotspot dot is polish pink).
- Form: one closed outline. Fingers are ~16 u bars with half-round tips. Adjacent fingers share
  one stroke (a single line between two touching fingers, never a double line or a gap).
  A curled finger shows as a knuckle bump on the outline. The pointing fingertip is the hotspot.
- No line where a finger grows out of the palm on a smooth surface. Lines appear on the silhouette,
  where one part overlaps another (curled fingers over the palm, thumb across fingers), and between
  touching fingers.
- Shading: almost pure white. Faint, cool, soft shadow tones are allowed; nothing grey or glossy.
- Fonts (UI only): Bricolage Grotesque 800 (display), Instrument Sans (body), IBM Plex Mono (labels).

## Run

```
npm install
npm run dev          # http://localhost:5199
node scripts/shot.mjs --pose all --sheet      # headless screenshots → shots/
node scripts/strip.mjs --emote all            # emote frame strips (frozen clock, seeked frames) → shots/strips/
node scripts/pointer.mjs --steps "move 600 400; hover .bb-pose; settle; pin; cursor hover"   # real mouse sequences → shots/pointer/
node scripts/talk-strip.mjs --line "Hello there, friend." --wpm 160   # the helping hand talking, word by word, sync checked → shots/strips/talk.png
node scripts/duet-strip.mjs --duet all         # two-hand emotes, seeked frames with the sprites before/after, seams checked → shots/strips/duet-*.png
node scripts/duet-strip.mjs --duet all --hand left   # the same with you the left hand: every duet mirrored → duet-*-left.png
node scripts/hand-swap.mjs                     # swapping hands end to end (double-tap Ctrl with real keys and mouse) → shots/swap/
node scripts/two-hands.mjs                     # two-handed mode end to end (H, real keys and mouse): pins, contexts, seams, duets, edges → shots/two-hands/
npm run check:rig    # rig self-test: angle/facing round-trips, seam continuity, markers on the surface
npm run check:control  # control methods self-test: fingertip IK reach/limits/cost, Shape and Blend round trips
npm run thumbs       # pose and emote thumbnails → public/thumbs/ (-- --stale: only missing/out-of-date ones)
npm run check:thumbs # every pose and emote has a 192 px RGBA thumbnail; stale or orphan files warn
npm run check:capture   # hand-tracking retarget self-test: rig landmarks → angles, noise, mirror, 1€ filter
node scripts/capture-smoke.mjs   # the Capture panel end to end with Chrome's fake camera → shots/capture/
```

The helping hand runs on real time (it waves when it appears and chases the cursor), so
`scripts/strip.mjs` and the `scripts/pointer.mjs` command line turn it off (`helper=0`) unless
`--helper` (or a `helper` query) asks for it. With `--helper` its bob is held
(`helpingHand.bob = false`) and each emote frame (strip.mjs) or `settle` (pointer.mjs) waits for it
to come to rest. As a module, pointer.mjs's `openApp({ size, dpr, query, ui, helper })` (used by the
talk and duet strips) leaves it on by default: `helper: false` sets `helper=0` unless the query has
it.

URL parameters (also used by the screenshot script): `pose`, `view` (front, left, right, top,
three-quarter; `side` = right), `tiles=0` (no small views), `zoom` (%, 10–400), `ui=0`, `anim=0`, `hotspot=0`, `bones=1`, `details=0` (no pose details), `bg` (desk, white, cobalt),
`stroke` (u), `outline=0`, `shadow` (0–1), `castShadow=0`, `rig=capsule`, `handCursor=0`,
`cursorSize` (CSS px), `transition` (s), `helper=0` (no helping hand), `helperDistance` (CSS px),
`helperSpeed` (×), `helperColor` (a HELPER_COLORS id, e.g. `kermit-green`), `wpm` (talk reading
speed, 80–320), `eyes=0` (no googly eyes while the helper talks; `eyes=1` on), `eyesAt` (where
they sit: `knuckles`, `perched`, `bill`, `back`), `eyesAlong` and `eyesAcross` (their offset in u of
the hand at rest, −16–16: + toward the fingertips, + toward the pinky), `eyesSize` (×, 0.6–1.6),
`eyesSpacing` (u between their centres, 12–36), `pupils` (`wobbly`, `fixed`, `follow`; see Googly
eyes), `control` (Edit pose's control method: joints, shape, tips, blend), `hand` (`left` |
`right`: which hand you are, see Swapping hands), `hands` (`2`: two-handed mode, `1`: one hand; see
Two-handed mode), `spacing` (CSS px between your two hands), `texture` (your glove: `icon`, `felt`,
`hairy`; the older `none` and `fur` still accepted; see Glove materials), `helperTexture` (the helping
hand's, the same values).

## Conventions (fixed — every module relies on them)

- Units: u. Right hand. **Hand frame**: origin at the wrist centre, +Y toward the fingertips,
  +X toward the pinky, +Z out of the back of the hand.
- World/camera: Y up, the front view camera sits on +Z looking toward −Z, orthographic.
  At bind (`root: [0,0,0]`) the back of the hand faces the camera, fingers up, thumb on screen-left.
- Bones (`src/rig/spec.js`, hierarchy order): `hand`; `thumb_cmc → thumb_mcp → thumb_ip`;
  for each of index, middle, ring, pinky: `<f>_cmc → <f>_mcp → <f>_pip → <f>_dip`.
  Every bone's bind frame: +Y along its segment, +Z dorsal, +X = Y × Z.
- Joint angles `[flex, spread, twist]` in degrees, relative to bind:
  flex + curls toward the palm; spread + swings toward the thumb side (for the thumb: away from
  the index); twist + spins about the bone's own +Y. `anglesToQuaternion()` in
  `src/rig/skeleton.js` is the single conversion (intrinsic Z→X→Y).
- Facing: pose `root: [pitch, yaw, roll]` in degrees, applied about the camera's X, then Y, then Z
  (`facingToQuaternion()`). yaw 180 = palm toward the camera; roll + = counter-clockwise on screen.
- Markers (hotspot candidates, `MARKERS` in spec.js): `<digit>_tip`, `<digit>_pad`,
  `<finger>_knuckle` (dorsal over the MCP), `<finger>_pip_knuckle`, `thumb_knuckle`, `palm_center`,
  `back_center`. Each has `{ bone, offset, normal }`; on HandRig, `getMarkerWorld` follows the skinned
  surface (weights bound at build), and `skeleton.getMarker` is the rigid fallback. Derived markers
  are `{ between: [a, b] }`, the midpoint of two others (skinned on HandRig, rigid on the skeleton),
  not on the surface and not bound: `pinch`, between `thumb_pad` and `index_pad` (Pinch & drag).
- Decoding: `quaternionToAngles(q, target, hint)` / `quaternionToFacing(q, target, hint)` return the
  solution nearest the hint, so every pose inside JOINT_LIMITS round-trips (flex > 90, yaw 180).
- Part ids (`PART_IDS`): palm 0, thumb 1, index 2, middle 3, ring 4, pinky 5, background −1. The
  helping hand's googly eyes take 6 and 7 (the coverage pass holds three bits: 7 is the last id).
  A muppet glove (no ink) is 8 in the G-buffer only (`MUPPET_ID`, src/render/gloveTexture.js).
- Objects that get outlined: `userData.outline = true` and enabled on `OUTLINE_LAYER` (1). Opaque
  objects that should hide the hand's ink (the stage) are enabled on `OCCLUDER_LAYER` (2, exported by
  ToonOutlineRenderer.js); they are drawn depth-only into the outline pass.
- Ink overlays (emote arcs, marks) are enabled on `INK_LAYER` (3, config.js): drawn in the colour
  pass of every view and of the hand cursor, never outlined. The hand cursor draws them with its own
  WebGL renderer, so their materials must not be ShaderMaterials with `lights: true`.
- Rig space: a PoseController and its motion layers write and measure the rig in the space of
  `rig.object.parent` (centring, the float hotspot, ink, the ragdoll's camera plane). That is the
  world for the main rig, and a mirrored holder for a left hand sprite; `getMarkerWorld` and
  `getHotspotWorld` are always true world positions.

## Modules and contracts

```
src/config.js                 palette, settings defaults, URL parsing, views
src/main.js                   wiring + the `app` object (owned by integration, not by module work)
src/rig/spec.js               bind-pose dimensions, bones, limits, markers
src/rig/skeleton.js           HandSkeleton (THREE.Bone tree), angle/facing conversions
src/rig/CapsuleRig.js         rigid fallback rig (debug: ?rig=capsule)
src/rig/HandRig.js            the skinned rig
src/render/materials.js       glove material
src/render/gloveTexture.js    glove materials (Outline Icon, Felt Muppet, Hairy Muppet): names, shader chunks, shells, sway
src/render/Stage.js           backdrop, floor, lights, drop shadow
src/render/ToonOutlineRenderer.js   G-buffer → edges → jump flood → composite
src/render/HandSprite.js      a hand on its own small canvas pinned at a page point (own rig, pose, layers); stepSprites()
src/render/HandCursor.js      the hand cursor: your hand, a HandSprite on the mouse, mirroring the main model or in its own pose
src/anim/HelpingHand.js       the helping hand: your other hand, a HandSprite, an AI avatar following the hand cursor
src/anim/HandSwap.js          which hand you are (settings.dominant): both hands follow it, swapHands(), remembered per viewer
src/ui/HandSwapKeys.js        double-tap Ctrl: the DoubleTap detector, watchHandSwap(app)
src/anim/TwoHands.js          two-handed mode (settings.twoHanded): both hands yours, placement, contexts aimed in, remembered per viewer
src/ui/Crosshair.js           the real cursor point between your two hands: the crosshair, a click's motion lines, a hint
src/anim/Talk.js              its talk mode: the duck-beak pose, the jaw layer and its aim at the cursor, the talk clock and phases
src/anim/GooglyEyes.js        googly eyes on the talking beak (settings.googlyEyes, googly*): eye discs in the outline, where they sit, the pupils
src/anim/wordTimeline.js      word timing of a line: syllable-ish openings per word, pauses, the word at t
src/render/ViewTiles.js       the four small views drawn into rectangles of the main canvas
src/render/BoneDisplay.js     the bones over the main view (settings.showBones)
src/render/JointGizmo.js      rotation rings on the selected joint (flex, spread, twist)
src/anim/PoseController.js    transitions, centring, hotspot
src/anim/MotionLayers.js      layers drawn over the base pose (emotes, ragdoll): base sampling, one write per frame
src/anim/EmoteController.js   emote clips: tracks, set blends, fades, events, ink overlays, reduced motion
src/anim/ink.js, emoteOverlays.js   ink strokes as instanced capsules; arcs, ✕, ticks, ring, droplets
src/anim/Ragdoll.js           limp hand: per-joint springs driven by the pointer's acceleration
src/emotes/*.js               one file per emote; index.js holds the order
src/ui/*                      panel, hotspot overlay, small views' frames (TileFrames), pose details, editor
src/settingsStore.js          the settings and selections a viewer left (localStorage `bb-hands:settings`), under the URL's
src/ui/panelState.js          collapsed sections and the pose set tab a viewer left (`bb-hands:panel`); collapsible(), forgetPanel()
src/ui/CursorControls.js      the hand cursor's 'control' context: the pointer pose over web controls
src/ui/CursorTap.js           the hand cursor's 'tap' context: a click plays the Quick tap
src/ui/CursorDrag.js          the hand cursor's 'drag' context: the pinch & drag pose while dragging
src/ui/CursorSelect.js        the hand cursor's 'select' context: point left or right over a select box
src/ui/CursorShake.js         the hand cursor's 'ragdoll' context: a quick shake makes it go limp; 'limp': a left hand while the main model is
src/ui/HelpingHandPanel.js    the "Helping hand" panel section (your hand, switch, colour, material, distance, speed)
src/ui/TextureField.js        a glove material switch (Outline Icon · Felt Muppet · Hairy Muppet): Look (yours), Helping hand (its costume)
src/ui/SpeechBubble.js        the helping hand's speech bubble (DOM, fixed over the page)
src/ui/TalkPanel.js           the "Talk" panel section (a line, Say it, Stop, preset lines)
src/anim/DuetPlayer.js        two-hand emotes (duets): both hands' keys around a meeting point, entry/exit, events, ink
src/render/DuetStage.js       one canvas drawing two sprites' rigs together (one scene, one outline pass) during a duet
src/duets/*.js                one file per duet; shapes.js (handshapes, mirrorHand), overlays.js (burst, lines), index.js the order
src/duets/claps.js            clapHands()/clapTicks(): the clapping duets from a rhythm and amplitudes; CLAP and its measured contact
src/ui/DuetsPanel.js          the "Two hands" panel section (a button per duet)
src/poses/*.js                one file per pose; index.js holds the order
src/poses/sets.js             pose sets from PACKS, `pack` and `sets`; PoseLibrary: poses added at runtime
src/ui/PoseSetsPanel.js       the "Poses" section: one tab per set, a paged grid, the pager, the pose keys
src/render/Thumbnailer.js     pose/emote thumbnails (thumbSpec.js: size, frame, stroke); scripts/thumbs.mjs runs it
scripts/shot.mjs              headless screenshots
scripts/pointer.mjs           real mouse sequences (move, hover, drag, wheel, leave) with screenshots and pin errors
scripts/talk-strip.mjs        frame strips of the helping hand talking (seeked per word) with a sync check
src/capture/retarget.js       hand tracking: MediaPipe's 21 landmarks → { root, joints } (pure, node-tested)
src/capture/oneEuro.js        the 1€ filter, per landmark coordinate
src/capture/HandTracker.js    camera + MediaPipe HandLandmarker, loaded on Start only
src/capture/customPoses.js    "Mine": the user's poses in localStorage (app.addPose when it exists)
src/ui/CapturePanel.js        the "Capture" panel section: camera, live glove, 3-2-1 capture, Save to Mine
scripts/capture-selftest.mjs  retarget round trip, noise, invariance, filter (npm run check:capture)
scripts/capture-smoke.mjs     the panel in headless Chrome with a fake camera (a skin-toned render of the rig)
src/control/fingerModel.js    Shape: postural synergies (curl, tuck, knuckle, fan, cup, grasp, thumb) ↔ joint angles, fit
src/control/ik.js             Tips: fingertip IK per digit (damped least squares, limits, couplings, view-plane targets)
src/control/blend.js          Blend: four corner poses mixed bilinearly in angle space, puck fit
src/ui/ControlPanel.js        Edit pose › Control: the method switch, ShapeControls, TipsTool, BlendPad
src/render/TipHandles.js      the fingertip handles over the main view (Tips)
scripts/control-selftest.mjs  node self-test of the three (npm run check:control)
scripts/duet-strip.mjs        frame strips of duets (seeked), the sprites before and after, seam check (--def: a draft file, --hand left)
scripts/hand-swap.mjs         swapping hands with real keys and mouse: detection, every hand state across a swap, duets, storage
scripts/two-hands.mjs         two-handed mode with real keys and mouse: pins, both hands per context, switching, seams, duets, edges
```

### Rig API (HandRig and CapsuleRig)

```js
const rig = new HandRig({ material, resolution });   // resolution: mesh grid (u), 0.9 by default
rig.object          // THREE.Group: the facing root. Pose facing → object.quaternion,
                    // layout (centring) → object.position. Add it to the scene.
rig.skeleton        // HandSkeleton: bones, offsets, setJointAngles/Quaternion, getMarker, update
rig.meshes          // THREE.Mesh[] to draw/outline (HandRig: exactly one)
rig.applyPose(pose) // instant: facing + all joints (omitted joints → bind)
rig.setFacing(q)
rig.update()        // after any joint/facing/position change: matrices, skinning, bounds
rig.getMarkerWorld(name, target)  // world-space Vector3
rig.computeWorldBox(target)       // world-space Box3 of the current, posed surface
rig.dispose()
```

`HandRig` specifics: a single `THREE.Mesh` whose `BufferGeometry` is skinned on the CPU with
**dual-quaternion skinning** (no candy-wrapper, round knuckles at 90°+ bends). Rest surface is
polygonised from a signed distance field built from `spec.js` (rounded-box palm, round-cone
segments; smooth union of each finger root and the thumb into the palm, hard union between fingers
so they never web together). Attributes: `position`, `normal` (both rewritten by `update()`),
`partId` (float), `skinIndex`/`skinWeight` (4 influences, for a later glTF export). Normals come
from the SDF gradient at rest and are rotated by the blended dual quaternion. The rest build
(surface, weights, marker skin) is cached per resolution at module level and shared read-only, so a
second rig at one resolution (a hand sprite's, 1.5 u: 21k triangles) builds in a few ms
(`rig.stats.cached`).

### ToonOutlineRenderer

```js
const outline = new ToonOutlineRenderer(renderer, scene, camera, settings, { occluders: true, deviceGBuffer: false });
outline.setSize(cssWidth, cssHeight, pixelRatio);
outline.setViewport({ x, y, width, height });   // optional: draw into this CSS-px rect of the canvas
outline.render();   // draws the full frame (or the rect) to the canvas
outline.dispose();
outline.restoreContext();   // after a WebGL context restore: new targets (the old ones are dropped)
```

With a viewport the targets are sized to the rectangle, the colour and composite passes are
scissored to it (the composite subtracts its origin from `gl_FragCoord`), and the camera's frustum
should match its aspect. `deviceGBuffer` runs the G-buffer at device resolution (small views and
the hand cursor). `occluders: false` skips the stage's depth-only pass (the hand cursor).
The stage's lights are on every layer, so the outline passes (one layer each) see the same light
set as the colour pass and three re-checks no lit program between passes; those passes leave the
shadow map to the colour pass (`shadowMap.autoUpdate` off meanwhile).
On a WebGL context restore, main.js gives the main and tile outline renderers new targets and the
stage new shadow map targets (`restoreContext()`), and the hand cursor does the same for its own
renderer, so nothing of the lost context is deleted later (no warnings on the next resize).

Reads `settings.strokeWidth` (u), `settings.outline`, every frame. Pipeline: render the scene
normally (stage + glove) straight to the canvas; render outlined objects (layer 1) into a float G-buffer
(view-space normal, linear depth, part id); detect edges (silhouette, depth discontinuity against
the local surface plane, part-id change with a real normal/depth break, strong creases); jump-flood
the edge seeds into a distance field; composite ink where distance < stroke/2, antialiased. Stroke
width scales with camera zoom like an SVG stroke. Without float colour buffers it falls back to a
packed integer G-buffer (`outline.packed`) and PCF shadows; `outline.supported` is false only when
no outline target is renderable, and the scene still draws. A muppet glove (see Glove materials)
is in the outline passes as an inkless occluder; with nothing that inks in view they are skipped.

### Stage and materials

```js
const stage = new Stage(scene, settings);  stage.update(settings);  stage.dispose();
const material = createHandMaterial(settings, { fill });  updateHandMaterial(material, settings);
setHandFill(material, '#7FD3F7');   shadeOf('#7FD3F7')   // a costume colour; its shade
```

Stage owns lights, background colour (`settings.background`), a floor/backdrop that reads as a
studio stage when orbiting but stays quiet from the front, and a faint soft drop shadow
(`settings.castShadow`). The glove material is near-pure white with a faint cool shadow tone whose
strength is `settings.shadow`. A glove can wear a fill colour (a costume, the helping hand's): its lit
parts are exactly the fill and the shading eases toward `shadeOf(fill)`, the fill 20 points darker
in HSL lightness and a touch more saturated (a darker shade of the colour, never grey); the ink
outline is not the material's and stays ink. White keeps the cool `#E1E5EE` shade. The main model
and the hand cursor stay white. A glove can also wear a muppet look (`setHandTexture(material,
'hairy')`, see Glove materials: no ink, shells of strands in the fill, shading toward
`pileShadeOf(fill)` and `deepShadeOf(fill)` at the roots); Outline Icon is the default.

### Glove materials (src/render/gloveTexture.js)

```js
setHandTexture(material, 'hairy');  // 'icon' | 'felt' | 'hairy'; handTexture(material) reads it back
textureName('fur')                  // → 'hairy' (older names mapped, anything unknown → 'icon')
textureReach(material, unitsPerPx)  // u a muppet glove draws past its surface (sprites fit their canvas to it)
inkless(object)                     // true for a muppet glove (or a userData.inkless stand-in): an occluder to the outline passes
furSettling(rig)                    // true while a muppet glove's strands still sway after a move
prepareGlove(mesh, rest, skeleton, rigObject)   // HandRig does it: attributes, shell instances, render hooks
```

Three looks, two settings. `settings.texture` is your glove — the main model and the hand cursor,
which share its material (the small views and the cursor's mirror and own modes with it), and both
hands in two-handed mode — and `settings.helperTexture` is the helping hand's costume, next to its
colour. Values and labels (the panel's Material switch, `src/ui/TextureField.js`, in the Look and
Helping hand sections; the helper's waits while it is off or your other hand):

- `'icon'` — **Outline Icon**, the default: the brand glove, flat fill, faint shading, one thick ink
  outline.
- `'felt'` — **Felt Muppet**: a short, dense fleece pile (Kermit), over a soft mottle.
- `'hairy'` — **Hairy Muppet**: long shaggy fur in locks (Grover, Elmo).

URL `texture=` / `helperTexture=` take those values; the first version's `none` (→ `icon`) and `fur`
(→ `hairy`) are still accepted there and from remembered settings (main.js maps every value through
`textureName` in `applySetting`). Remembered per viewer like every panel setting. A HandSprite with
its own glove reads `sprite.textureOf(settings)` every frame (main.js gives the helping hand its
costume's, or yours while its role is not 'ai'); a sprite drawing a shared material redraws when
its texture changes. Thumbnails keep the icon glove (the Thumbnailer's material never gets one).

**A muppet is a different rendering, not the icon with fur on it: it draws no ink.** Its colour
pass draws the surface and N shells of strands; the outline pipeline only knows it as an inkless
occluder, so outlined things around it keep their ink:

- The rig mesh's render hook sets `uMuppet` / `uLift` on the G-buffer and coverage override
  materials per object (and resets them after it, for the next object): a muppet glove is drawn
  into the G-buffer lifted by half its pile, with part id `MUPPET_ID` (8), and covers nothing in the
  coverage pass. The seed pass makes no edges from it; next to it, an outlined surface gets its
  silhouette where it is in front of the glove (the glove counts as background) and none where the
  glove hides it. The composite drops ink over a muppet texel more than 1 u in front of the edge
  the ink belongs to (`uMuppetTau`): an icon hand's outline shows over fur behind it, never over fur
  in front of it.
- A frame with nothing that inks (only muppet gloves: the main view or a sprite of a muppet hand)
  skips the outline passes altogether (`_inks()`).
- So an Outline Icon hand and a muppet hand share one scene: a duet with mixed looks (one stage,
  one outline pass), the googly eyes (part ids 6–7, outlined, on a furry beak), emote ink
  (INK_LAYER, colour pass only, as ever), two-handed mode.

The silhouette with no ink is the fuzz of the strands themselves: shells close enough together
(`SHELL_PX`, 1.4 device px) that the strands at the edge read as lines sticking out. On a sprite
canvas the glove-white halo would turn that edge into a white outline, so a canvas with no icon
glove wears `PLUSH` instead, a soft 1 px ink-tinted drop shadow, as if the plush hand were lifted
off the page: with no ink to read by, a white pile on the desk needs it (`haloFor` in
HandSprite.js; a duet of an icon hand and a muppet one draws each on a canvas of its own, wearing
its own filter: see Two-hand emotes). No fins: at these sizes dense
shells and slanted strands (below) hold the edge, for no extra geometry.

**Shells.** The rig's geometry is an `InstancedBufferGeometry`, drawn once by default; the mesh's
`onBeforeRender` makes a muppet glove's colour pass draw 1 + N instances in that one draw (the
surface, then the shells, innermost first: the glove material is `transparent` while it wears a
muppet look, and the strands' soft edges blend over what is under them); `onAfterRender` puts the
count back to 1 (shadow passes). N follows the strands' length in device px (`STYLES[…].shells`:
felt 2–10, hairy 3–22), so the cursor at 48 px draws 3–4 shells and the main model 22: the level of
detail comes from the pixel footprint (u per device px: ToonOutlineRenderer stores the exact figure
in `camera.userData.pixelsPerUnit` before each frame), as do the strand spacing (never under
`STRAND_PX`, 1.3 device px, so nothing shimmers) and a floor on the pile's length (`minPx`: the
cursor's hairy glove keeps a 3 px fuzz).

**Strands** (fragment, `furColor`) are rooted on the rest surface (`rest`: the bind pose's
positions in the hand frame), so the pile stays on the skin through every pose, a left hand's
mirror, the cursor's reflected draw and a duet: a jittered 3D cell grid there (`gtCells8`, 2×2×2
cells), each strand of random length, tapered and soft-tipped. Hairy groups them into locks (a
coarser grid, 3.4 u): a lock's strands converge toward its tip, and each lock is a little longer or
shorter, lighter or darker than its neighbours. Each shell fragment tests a slanted segment (the
strand between that shell and the one under it, `vStep`), not a dot, so a strongly bent pile does
not break into beads. Colour: the costume's own ramp from the key light (the shading slider still
scales it, from a deeper floor than the icon's), toward a deeper shade at the roots (`deepShadeOf`:
the fill 36 points darker in HSL lightness, a touch more saturated), the fill at the tips, a soft
sheen of it on tips toward the rims, never gloss. White, whose icon shade is all but the desk's
colour, shades toward a cool grey instead (`pileShadeOf`: `#C8CFDC`, roots `#9EA8BD`). Felt adds
the cloudy mottle under its pile. Contrast eases off where a strand is only a few pixels wide (it
would only speckle at cursor size).

**Bend** (vertex): each shell is pushed out along the normal and sideways more toward the tip
(`f^1.3`: a long pile lies down from the root instead of standing like a pincushion). The sideways
part is worked out on the rest surface (the skin's rotation at the vertex undone: `uSkinQ`, the
bones' skin quaternions, blended by the skin weights) from a comb toward the wrist along each bone
(`uComb`: a puppet's fur is brushed one way), gravity (the world's down, `uGravity`), a smooth
tousle (`tousle`, a per-vertex noise computed once per rest surface on the CPU) and the hand's
motion (`uSway`); never inward, never less than `lean` (where the pulls cancel out the comb makes
up the rest: no whorls, no pile seen end-on as dots), at most 0.9 of the strand.

**Motion.** One damped spring per bone (`Sway`: 2.4 Hz, damping ratio 0.32): the strand tips lag
behind the bone's midpoint as it moves in the rig's parent space (the world, or a mirror's holder),
a full bend at 10 u of lag, so emotes, transitions, the ragdoll and the helper's lean fling the fur,
and it settles after. It advances once per frame, in the first colour pass that draws the mesh (the
main view, the small views and the cursor share one state), and `furSettling(rig)` keeps the view
drawing while it settles (a main.js updater for the main rig, HandSprite.frame for a sprite's own).
Moving a sprite's pin does not sway it: that stays a CSS transform with no redraw (a cursor-sized
pile would move a pixel or two, for a full draw on every mouse move).

The two piles (`STYLES`, u at full size): felt 1.1 long, strands 0.36 apart, no locks; hairy 6 long,
strands 0.55 apart in locks of 3.4. At cursor size felt is a fleece texture with a pixel of fuzz,
hairy a soft shaggy edge.

Cost (Apple GPU, DPR 2, 1280×800, the main view with its small views, GPU-synced, measured in a
headless harness whose fixed overhead is large: the Outline Icon frame takes ~8–9 ms there): Felt
Muppet ~7.5–10 ms (it skips the outline passes), Hairy Muppet ~13–14 ms (22 shells of 59k
triangles; the strand search in the fragment shader is the cost); the first version's fur took
~11 ms the same way. Sprite draws keep their CPU cost with any material (~0.04–0.15 ms per draw:
one instanced draw, and a muppet sprite skips the outline passes).

### PoseController

```js
const pc = new PoseController(rig, { settings });
pc.setPose(pose, { animate });   // eased transition of facing + every joint (slerp)
pc.update(dt)  → boolean         // true while anything moved (main re-renders)
pc.isSettled                     // false during a transition
pc.hotspot                       // marker name of the active pose
pc.getHotspotWorld(target)
```

It keeps the posed hand centred on the orbit target, measuring the blended pose's world box every
frame of a transition. `layout()` re-places the hand without advancing time. `setPose` is a no-op
when nothing would change. With `prefers-reduced-motion` and no `anim=` URL parameter, transitions
snap. A transition lasts `settings.transition` seconds (default 0.5, `transition=`), read at each
`setPose`: the Look section's "Transition" slider (`src/ui/TransitionField.js`, log track 0.1–2 s,
disabled while "Animated transitions" is off) sets it for every hand that reads it.

### Hand sprites (src/render/HandSprite.js)

```js
const sprite = new HandSprite({ settings, handedness: 'left', getPose, pose: 'wave', handSize: 64 });
sprite.setPin(x, y)            // client px; setPin(null) hides it
sprite.marker = 'palm_center'  // or setMarker(name): pinned instead of the pose's hotspot (glides)
sprite.setPose('pointer')      // its own PoseController; sprite.playEmote(id), sprite.ragdoll = true
sprite.markerClient(name)      // client px of one of its markers (a bubble's anchor); project(world)
sprite.drawnPin()              // client px where the pinned point is drawn (pin error = distance to pin)
sprite.setFill('#72BF44')      // its own glove's costume colour (with `fill` too); not with a shared material
sprite.textureOf = (s) => s.helperTexture   // its own glove's material ('icon' | 'felt' | 'hairy'), read every frame (null: the material's)
sprite.clientOf(world)         // client px where its view draws a world point (no layout read)
sprite.joinDuet(stage); sprite.leaveDuet()   // lend the rig to a DuetStage (see Two-hand emotes)
sprite.glidePinFrom({ x, y })  // the pinned point glides from where it is drawn (client px) to the pin
sprite.setHandedness('left')   // become the other hand, still doing what it does (see below); finishFlip()
sprite.handedness, sprite.mirrored, sprite.flipping   // the hand it is (or is becoming), how it is drawn now, turning
sprite.view                    // what it draws now: { scene, rig, orientation, light, pin(), reflect }
sprite.extent                  // what the last draw drew around the pinned point (CSS px, ink and halo included)
sprite.dispose()
```

A hand drawn on its own transparent canvas, fixed above the page (`pointer-events: none`), with
one of its points pinned at a page point. Each sprite has its own WebGLRenderer, ToonOutlineRenderer
(no occluders, G-buffer at device resolution), front orthographic camera, scene, a HandRig at
`SPRITE_RESOLUTION` (1.5 u, the cached rest build), a PoseController and MotionLayers (emotes, ragdoll)
of its own. `sprite.settings` is `Object.create(appSettings)`: stroke, outline, shading, animate and
transition are read live from the app, while its own keys (`ragdoll`) shadow them. `handSize` is
the 140 u grid's height in CSS px (null follows `settings.cursorSize`). Without a `material` it
makes and keeps its own glove material; with one (the main view's) it draws through a per-renderer
copy (see the hand cursor).

`handedness: 'left'` hangs the rig under a holder with `scale.x = −1`: a negative X scale on the rig
with its facing and position mirrored, so poses and emotes written for the right hand read as a left
hand while the rig, PoseController and layers keep the right-hand conventions in the holder's space
(see Rig space above). three flips the winding for the mirrored matrix, normals go through the
normal matrix, so shading, the outline and creases mirror correctly; markers are true world points;
emote ink mirrors with the hand; the ragdoll takes the pointer's force into the holder's space.

`setHandedness(hand, { animate })` swaps a live sprite to the other hand. Whatever it shows goes on
as its mirror image: the PoseController, a transition, the layers (emotes, the ragdoll, the talk),
their ink and its glides all work in the holder's space, so only the holder's x scale flips
(`_setMirror`; a glide's world offset mirrors with it). Animated, it is a turn (`FLIP_TIME`, 0.3 s):
the camera turns about its own vertical through the pinned point (which stays put), easing out to a
quarter turn and back (`_flipAngle`, fastest edge-on), the key light turning with it so the hand
seems to turn under the same light; the mirror switches at the edge-on moment, where it does not
show (seen along x, a hand and its mirror image project alike), and the turn goes back from there.
A subclass hook (`_onMirror`) follows at that moment; when it swaps the shown pose for one turned
half round about the vertical (the hand cursor's Point left and right), the turn goes back from the
other side, so the swap stays unseen. Asked back mid-turn, it turns back the way it came. Instant
without animation or while not shown; `joinDuet` (and DuetPlayer before its snapshot) ends a turn
at once (`finishFlip`).

The camera looks at the pinned point (the marker, or the pose's hotspot as the PoseController glides
it and an emote floats it) and puts it on a whole device pixel of a canvas fitted to the hand and its
ink, in 16 px steps (1024 px a side at most); moving the pin only translates the canvas (a CSS
transform, on whole device pixels). The backing store's pixel ratio is capped at 3× (`MAX_RATIO`:
finer is invisible at cursor sizes), but placement keeps the screen's own `devicePixelRatio` grid,
where pointer positions lie (a ¼ px grid at 4×). A pin off that grid (a fractional pointer position)
is drawn at its sub-pixel phase, so it redraws only when that phase changes, never for a mouse at
whole device pixels. Changing what is pinned (a marker, a takeover) glides: `pinOffset` (the old
point minus the new one, in the view plane) fades out over `settings.transition`, and `lightTurn`
turns the glove's key light back to the front's. `stepSprites(dt, onError)`, called by main.js once
per animation frame after the main frame, advances every live sprite (pose, layers, glides) and
draws it only when something moved, its settings (stroke, outline, shading, size, the screen's
pixel ratio) changed or it was invalidated. `sprite.stats`: draws and the last draw's CPU ms.

Every sprite canvas (the hand cursor's and the helping hand's included) wears a 1 px glove-white
halo: four 1 px CSS `drop-shadow()` filters (`HALO` in HandSprite.js), a 1 px dilation of what it
draws, applied by the compositor (no extra draw; moving the canvas stays a transform). Over ink (a
pressed button, the main model's outline) and dark or saturated backgrounds the hand's outline and
its emote ink keep their shape, over busy light ones (a thumbnail's lines) it keeps a gap around
them, and on plain light ones it barely shows. Sprites no longer give their emote ink a wider halo
of its own (`InkBatch.addHalo()`, which would swell the marks into one white blob over ink); only
the duet stage's ink still uses it. A canvas showing only muppet gloves (no ink of their own) wears
`PLUSH` instead, a soft 1 px shadow (`haloFor`; see Glove materials): a white ring would outline
their fuzz.

### HandCursor (src/render/HandCursor.js)

```js
const cursor = new HandCursor({ scene, rig, poseController, camera, settings, material, getPose, motion });
cursor.render();          // after every main frame: draws now in mirror mode
cursor.setContext('control', { pose: 'pointer', hotspot: 'index_tip' });   // see Cursor contexts
cursor.setContext('control', null);
cursor.takeOver();        // (under the contexts) own mode, from what is drawn now; then setPose(…)…
cursor.release();         // (under the contexts) back to the main model (returning → mirror)
cursor.mode               // 'mirror' | 'own' | 'returning'
cursor.pointer, cursor.pin, cursor.drawnHotspot()   // the pin is the pointer (unless `place` puts it
                          // beside it: two-handed mode); pin error = drawnHotspot − pin
cursor.place = fn(pointer) → { x, y };  cursor.updatePin()   // where the pin goes (null: the pointer)
cursor.setContextMap(fn)  // every context shown through fn(ctx) → ctx (two-handed mode), re-applied
```

The mouse no longer moves the hand: it moves the hand cursor, your hand — a right-hand HandSprite, or
a left one when you are left-handed (`handedness`, settings.dominant; see Swapping hands) — pinned on
the pointer over the whole page, the panel and every control included. While it shows, the system cursor
is hidden everywhere by the `bb-hand-cursor` class on `<html>` (text fields and sliders too). It
follows pointer events captured on the window (over, move, down, up), its pin kept inside the
viewport: at most its last device pixel row and column, on the device pixel grid. With no button
held, leaving the window sends nothing, so the hand stays where it last was and resumes on return.
During a drag that leaves the window the browser goes on sending moves (and the release), so the
hand waits at the window's edge until the pointer comes back; a resize that shrinks the window
pulls the pin back in. Touch input hides it (and gives the system cursor back); a mouse or pen
brings it back. OrbitControls still orbits under it. `cursor.pointer` is the pointer itself; the
pin is on it unless `cursor.place` puts it beside it (two-handed mode: see there), recomputed by
`updatePin()` on every pointer event and resize. The reflected draw of the main scene
(`reflectionAcross`, `withRootMatrix` in HandSprite.js) is shared with the helping hand's twin.

Modes:

- `mirror` (the default): today's cursor. It draws the MAIN scene (layers OUTLINE_LAYER + INK_LAYER:
  no stage, background or shadow map) with the main camera's orientation, looking at
  `poseController.getHotspotWorld()`, so it shows the main model's pose, transitions, facing, emotes,
  ragdoll, ink overlays, stroke and shading by itself, and is drawn whenever the main frame is.
  Because a `lights: true` ShaderMaterial shares its uniforms between renderers, the glove is drawn
  with a per-renderer clone whose non-light uniforms are copied from the original before each draw.
  The main model is a right hand: a left-handed cursor draws it reflected across the plane through
  its hotspot that holds the main camera's up and view directions — the main scene's root takes that
  reflection for the cursor's draw only (`scene.matrix`, restored at once; ~33 objects), so three
  flips the winding of the mirrored matrices, normals, the G-buffer and the outline follow and the
  ink mirrors with the hand — lit by the same light (the view's `reflect` tells `clientOf`). That is
  exactly what a take-over's own rig in its mirrored holder starts from (the snapshot is the same
  rig-space state, the light turn the same), so take-overs and returns stay seamless.
- `own`: the sprite's own rig, seen from the front, in a pose of its own (setPose, setMarker,
  playEmote, ragdoll), drawn when it moves.
- `returning`: own blending back into mirror.

Switches never jump. `takeOver()` snapshots the main model's drawn state seen from the main camera
(facing turned by the camera's inverse rotation, every joint, the hotspot marker) into the own rig
(`setPose(snapshot, { animate: false })`), pins the point the main view had under the pointer (its
hotspot, floated by an emote) with a `pinOffset` glide, and starts the key light turned as the main
camera saw it: the first own frame is the mirror frame. The main's ink overlays (an emote's arcs;
`motion` is the main MotionLayers) are carried into the own view as they were drawn — the main
InkBatch copied into one of the cursor's and placed by the same map as the hotspot — and fade out
over the transition. The next `setPose()` transitions from there. `release()` blends the own rig
from where it is into the main model's live state over `settings.transition` (smootherstep:
facing and joints slerped, the pin from its marker to the main hotspot, the light to the main
camera's) while the main's live ink fades in, then hands over to mirror. The own layers stop at the
release: their ink stays where it was drawn and fades out, and nothing of it is left for the next
take-over. Taking over again meanwhile starts from the blend (picture, pin and ink unmoved).
Without animation both are instant.

`settings.handCursor` (default on) and `settings.cursorSize` (the 140 u grid's height in CSS px,
default 48, panel 16–128). Cost (Apple GPU, DPR 2, 48 px): a draw is ~0.3 ms of CPU (canvas
~48×80 px); an own transition ~0.8 ms per frame (skinning a 10.6k-vertex rig included); nothing
while the pointer moves without anything changing.

### Helping hand (src/anim/HelpingHand.js)

```js
app.helpingHand                // HelpingHand.create(app) in main.js (null if it could not be built)
helper.react('cheer')          // 'wave' | 'nod' | 'cheer' (cooldowns and priorities apply)
helper.snap()                  // jump to where it is heading, its lean settled (tests)
helper.bob = false             // hold the bob at rest (repeatable captures, scripts --helper)
helper.settled                 // at rest: no reaction, pose and size still, at its goal, lean and the
                               // talking beak's aim eased (the bob, the jaw and the pupils do not count)
helper.position, helper.goal, helper.target, helper.side
                               // client px: its followed point, where it heads, what its spring chases
                               // now (the goal or a point on the way round the cursor's hand); side −1:
                               // left of the cursor; homeSide: its own (−1 for a left hand, +1 a right)
helper.setHandedness('right')  // become the other hand (HandSwap does it, with the hand cursor)
helper.say('Hello!') → Promise<'done' | 'stopped' | 'skipped'>;  helper.hush();  helper.talking
helper.onTalk((phase) => …)    // 'enter' | 'reading' | 'hold' | 'exit' | 'done'; returns off()
helper.talk                    // Talk: phase, t (s since say), timeScale (0 freezes), seek(t), open (jaw 0–1.15),
                               // word (index read now), timeline (words: start, peak, voiceEnd, end), readStart,
                               // side, tip, aimGoal (the beak's aim at the cursor), snapAim(), aimSettled
                               // holdEnd, linger(s) (keep the line up at least s more)
helper.eyes                    // GooglyEyes: visible, options (eyeOptions: place, along, across, size,
                               // spacing, pupils), eyes[i].p (pupil offset, world u), jiggle(i), hide()
helper.previewEyes()           // show the googly eyes while they are tuned: a short line, or the line up longer
```

A second, scripted hand: a "Computer/AI avatar", your other hand: the left while you are the right
hand, the right when you are left-handed (settings.dominant; see Swapping hands). A `HandSprite`
(`handedness`, its own glove in `settings.helperColor`, one of
`HELPER_COLORS`: Meeseek blue, Flat Eric yellow, Kermit green, Abby pink, Elmo red, Pink, Beaker
beige, Grover blue, Gorgon purple). It rests in `HELPER_IDLE` (a relaxed open hand, back to the
viewer) and follows the point on the back of the hand (its hotspot, `back_center`), so emotes float
around it. Drawn under the hand cursor (z-index 2147482900) over the whole page, the panel included.

Follow: each frame (`update`, before its own pose and layers) it aims beside the cursor's hand — its
extent from the cursor's fitted canvas (`cursor.hotspot`, `cursor.size`, at most 1.2 hand sizes a
side; an arrow's box when the hand cursor is off), on its own side (`homeSide`: a left hand on the
cursor's left, a right hand on its right), on the other when its own would leave the window (back
with 36 px of hysteresis; after a swap of hands, as soon as its new side has that room, so it goes
round by its normal follow, no jump) — with its fingertips just under
the hotspot's level, `settings.helperDistance` px of gap, clamped 8 px inside the window (`goal`).
A critically damped spring (exact for any dt, ω = 7 × `helperSpeed` rad/s: about 0.8 s to settle)
chases `target`: the goal, or a point on its way round the cursor's hand. It never goes through
that hand (its box around the pointer, plus up to 6 px of clearance): on the wrong side of it (the
cursor overtook it, or it changed sides) the helper dips into a lane under the hand, 0.3 hand sizes
past it — over it when there is no room under it (near the window's bottom) or when it already is
over it — crosses there and comes back up on its side, the spring rounding the corners. A hand that
moves onto it shoves it out at most 1200 px/s, never a jump: toward its side when it is mostly
there, else the shorter of back out sideways or into its lane, dropping its velocity into the hand.
Its own extent (`IDLE_BOX`, `BEAK_BOX`, measured on a left hand) is mirrored for a right hand (as
drawn: it switches at a swap's edge-on moment). In a window too small for a place beside the hand,
only the hotspot is kept clear. Without
animation it is at the goal at once. The pin is rounded to device pixels and bobs 1.6 px over
3.2 s, so a still or moving helper only moves its canvas (no redraw). It shows once a mouse or pen
has been seen (headless shots without a pointer never show it); touch keeps it where it was.

Idle life and reactions: the `AttentionLayer` (a motion layer under its emotes) leans it toward the
cursor (5°) and into its motion (1° per 70 px/s, at most 11°) and turns its back 9° toward the
cursor, eased, drawing only while that changes. Reactions are emotes on its own controller (its
library adds `helper-nod` and `helper-cheer` to the app's): `wave` (bye bye) when it appears (with a
fade and grow) and after 25 s of a still pointer, `nod` on a click (not a drag; after the click's own
handlers), `cheer` (a thumbs-up beat) when a new pose is chosen (not an editor edit of the same
pose). A reaction never cuts a higher one short (wave > cheer > nod) and each has a cooldown.
Reduced motion: it moves with the cursor at once, no bob or lean, no nod, the others their posters.
Panel: the "Helping hand" section (`src/ui/HelpingHandPanel.js`): your hand (Right · Left, "double-tap
Ctrl to swap hands"; its hint names the helper's hand), Two hands (H) and its Spacing (see Two-handed
mode), the helping hand's switch, colour, material (see Glove materials), distance, speed. In two-handed mode it is your other hand
instead (`role` 'twin'; see there): no follow, no reactions, no talk.

**Talk** (`src/anim/Talk.js`, `src/ui/SpeechBubble.js`). `say(text)` (whitespace collapsed; cut
to 280 UTF-16 units, what the panel's text area holds, on a grapheme boundary with an ellipsis, so
an emoji or an accented letter is never split) shows the line in a speech bubble over the helper —
white, 2 px ink border, 16 px radius, at most 272 px wide, an SVG tail with ink sides whose top strip
covers the border where it joins — and the hand turns into `BEAK`: the "my hand is a duck" talking
hand in three-quarter view with the bill coming out toward you (`root` [−15, 130, −8]: turned 130°
about the vertical from the back-to-you rest, 40° past profile), pointing to screen-right on a left
hand (to screen-left on a right one: at the cursor either way), so it faces between you and the
cursor. The knuckles are the top of the duck's head, where its googly eyes sit; the wrist its neck;
the four fingers, straight and together, bend square at the knuckles as the upper bill; the thumb
(`thumb_cmc` [40, −45, −25]) comes up under them as the lower jaw along the index side, the side
toward you, and meets them along their length (the rig's thumb is short: this right angle is what
lets it reach), twisted so that it drops out as a clear V under
the bill when it opens. Bent square, the fingers point where the palm faces, so a bill toward you
shows the palm: it is the duck's throat, foreshortened under the bill by tipping the bill 15° down
(the pitch) and tilting the whole beak 15° toward you about the screen's horizontal (`AIM.tilt`, in
the aim below), which also shows the top of the head and its eyes; the roll keeps the bill level
on screen. (Turned the full 135° and seen level, the palm and the thumb across it faced you and
the bill was hard to read; the tilt, the thumb's twist and the eyes standing up on the knuckles are
what make it read as a head with a bill.)
The `Talk` is a motion layer between the attention layer and the emotes: over the beak it adds the
jaw at `open` 0–1.15 (the fingers lift 12° at the knuckles, the thumb drops 26° from its base and
bends 6° at its MCP: a V) and **aims the beak at the cursor**, a rotation about the wrist in the
rig's space (so it holds for either hand, and a swap's mirror at its edge-on moment changes nothing
drawn): `talk.aim(dx, dy, size, mirrored)`, called by the helper every frame from its followed point
to the cursor's pin, sets the goals and the layer eases them (`AIM.rate` 5/s; at once without
animation). The turn (`side`, −1 as authored … +1) follows the cursor's side of the helper
continuously, reaching it 0.45 hand sizes out: on the helper's own side it is BEAK as authored;
with the cursor on the other side (a window edge, or the helper on its way round after a swap) the
beak turns over to yaw 225 (`AIM.far`: 45° past profile on that side, about the mirror of its own,
so the head's top and the jaw still show past the fingers) through yaw 180, the bill pointing
straight at you, its eyes on top, on the way, never a pop. The tip tilts the beak up toward the
cursor by 0.6 of its elevation seen from the helper (+26° … −16°), about the horizontal across the
beak whichever way it points; the jaw's nod (5° with it wide open) rides on that same axis; the
tilt toward you (15°) comes after, about the screen's horizontal (the same in a mirrored holder). The aim comes in with the beak over the enter phase and goes out over the exit
(`beakWeight()`), so it is about the beak pose only; while talking, the attention layer drops its
own 9° turn (its lean stays). It draws only while the jaw or the aim moves.
Its clock `t` runs from say() through phases: `enter` (0.32 s: the beak forms, the bubble pops in
from its tail's tip), `reading`, `hold` (1.4 s, mouth closed; longer if `talk.linger(s)` asks to
keep the line up s more from now: `talk.holdEnd`), `exit` (0.28 s: the bubble pops out, the hand
goes back to `HELPER_IDLE`). The talk poses (the beak, then the idle pose) take
min(`settings.transition`, 0.32 s), so the beak forms within the enter phase however slow other
transitions are. Meanwhile the helper grows to 1.75× over 0.3 s (its box blends to the beak's —
`BEAK_BOX`, or `BEAK_FAR_BOX` as the beak turns to the other side: measured with the eyes, mirrored
for a right hand — so it keeps its distance; it shrinks back from the exit) and makes no reactions. While its WebGL
context is lost the talk holds: its clock stops and the bubble goes, and both come back where the
reading was when the context is restored.

The bubble is placed after each of the helper's frames from its drawn markers (no layout read): the
tail's tip a few px over the hand's top (its fingertips, knuckles and back, the googly eyes, ink
included), aimed
0.45 of the way from its followed point to the beak's tip, or a few px under its bottom, pointing
up. Four placements compete — above and spread away from the cursor (from the side the helper is on
now, which on its way round after a swap is not yet the side it heads for), above toward it, below away,
below toward, each preferred a little less than the one before (0, 400, 1500, 1900 px²) — and the
cheapest wins: the area it covers of what it should keep clear, weighted (the spot the cursor's
fingertip points at, 28 px around the pointer and less below it, ×4; the cursor's hand, ×2; the
control under the pointer, ×1, unless it fills over a fifth of the window, and kept for 160 ms after
the pointer leaves it so a grid's gaps do not count), plus half of every px² of text cut off. The
placement shown keeps winning unless another costs less than 70 % of it minus 1000 px², so it does
not flicker, and a change of placement while it shows glides there from where it is drawn (0.26 s,
`MOVE_MS`: a Web Animation of its `translate`, which adds to the per-frame transform, so it keeps
following the hand; at once without animation): it never jumps. A placement that covers something
may move on, away from the hand and past it, on a tail stretched up to 48 px, when that costs less
(24 px² per px of stretch). It stays 8 px inside the window, the tail sliding along the bubble when
the bubble cannot spread from it. A bubble taller
than its room is cut to whole lines (2 at least): its text scrolls by whole lines to keep the word
being read in view and fades out at an edge with more text past it. With no room above or below at
all it goes over the hand, tail hidden, or (if that costs less) is cut, to a line at least, to the
room above or under what it should keep clear. It is measured again when the page's fonts arrive or
the window resizes. `bubble.show(text, { animate, words })` makes one span per word (`words`: the
reading's `{ text, index }`, the text between them kept as it is, spaces or none). It is
aria-hidden, pointer-events none, z-index 2147482950 (between the helper and the cursor); its line
is announced by a visually hidden polite live region that stays rendered (`bubble.live`: a region
shown and filled at once is not announced reliably). With no pointer seen yet (touch, scripts), the
helper speaks from the stage's lower corner on its own side (left for a left hand). A swap of hands
mid-line keeps everything going: the clock, the word, the jaw and the bubble, which follows the beak
round to the other side (gliding as its placement changes on the way: under the cursor's hand, then
spread away on the other side; the beak's aim turns with it, from where it is in the rig's
space). Reduced motion: the beak, its aim and size snap, the jaw
holds 35 % open without flapping, the bubble appears and goes without its pop (the highlight still
steps through the words). Panel: the "Talk" section (`src/ui/TalkPanel.js`): the line (⌘/Ctrl +
Enter says it), Say it, Stop, preset lines (the pose's name and description, a hello, a tip), the
reading speed, the Googly eyes switch and their options (below).

**Googly eyes** (`src/anim/GooglyEyes.js`, `helper.eyes`). `settings.googlyEyes` (default on; URL
`eyes=0`; the Talk section's switch) is remembered per viewer (`bb-hands:googly-eyes`, in try/catch
like the hand you are; the URL wins at load). While the helper talks, two googly eyes sit on the
duck's head (r 10 u, 2.4 u thick, pupils r 4.6 u, at size 1). They are drawn with the hand, in the
sprite's own scene: each eye white is a short disc (a cylinder, `MeshBasicMaterial` glove white) on
OUTLINE_LAYER with a `partId` of its own (6, 7), so the outline pass puts it in the same G-buffer as
the glove and the one uniform ink line goes round it as round any part — its silhouette, where it
stands off the hand (a depth break), and between the two eyes where the near one overlaps the far
one (two parts); nothing changes in the renderer. The pupils are flat ink discs on INK_LAYER (the
colour pass, never outlined) just over the white's face, so the hand still hides them where it
passes in front. The sprite fits its canvas around them (`userData.bounds`, read by HandSprite's
`_viewBounds`), and the bubble's tail keeps over them.

Where they sit: `settings.googlyPlace` (URL `eyesAt`), one of `EYE_PLACES` — `knuckles` (the
default: on the knuckles, the top of the duck's head, where a sock puppet's eyes go), `perched` (on
the knuckles, standing up to face you, a frog's or a Muppet's eyes), `bill` (forward on the
fingers, past the knuckles: they lift with the jaw) and `back` (the back of the hand under the
knuckles: with the bill toward you that is the back of the head, so they peek over it from behind).
Each place is the point between the eyes on the glove at rest, in the hand frame (on the back of
the hand, +Z; knuckles (−11, 60): over the index and middle knuckles, the index side being the side
toward you), how far each disc turns from the surface toward you (`face`, 0.75 on the knuckles: it
reads as a round eye rather than a sliver) and how far it stands off it (`lift`, u). Fine-tuning,
all in u of the hand at rest (its 140 u grid): `googlyAlong` (URL `eyesAlong`, −16–16, + toward the
fingertips: from the back of the hand over the knuckles onto the bill), `googlyAcross`
(`eyesAcross`, −16–16, + toward the pinky), `googlySpacing` (`eyesSpacing`, 12–36, default 19:
between the two centres, across the hand) and `googlySize` (`eyesSize`, 0.6–1.6 × the eye and its
pupil). Each eye is anchored to the surface point over its (x, y) on the back of the rest mesh (the
highest vertex within 2.5 u, the mean normal there) with that vertex's skin (its bones and
weights), and skinned like the surface every frame (`skinner.transformPoint`, the point and a point
1 u out along the normal), then placed through the rig's matrix (the holder that mirrors a left
hand): so the eyes follow the knuckles as the fingers bend, a left or a right hand, a swap's turn and
mirror, the lean, the aim, the jaw and its nod. A rig without a skinned surface (the capsule rig)
keeps them rigid on the hand at the back's depth. A change of place, offsets or spacing re-anchors
them at once (the settings are read every frame through `eyeOptions()`, which validates each one: an
unknown place or pupil mode falls back to its default, a number is clamped to its range, so a stale
stored value or a bad URL is harmless).

The pupils: `settings.googlyPupils` (URL `pupils`), `PUPIL_MODES`:

- `wobbly` (the default): loose, a ball in the disc's plane under gravity (screen down, 1300 u/s²)
  and the eye's own acceleration on screen as an inertial force (its centre's client position, from
  the followed point without the bob — the follow, the lean, the aim, the jaw's nod — differentiated
  per frame and capped), lightly damped, bouncing softly off the rim where it just meets the ink (the
  travel follows the stroke width and the size). Kept where they are in the world as the eye turns
  (inertia), they settle at the bottom and fall asleep (no more redraws); each word (`onWord`) kicks
  them up, its lean from the word's index, so they jiggle as it reads.
- `fixed` (the panel's "Still"): still, looking out at you — where a gaze from the eye toward a point
  36 u in front of it (`GAZE.depth`) crosses the disc: on a disc turned up on the head, a little down
  from its middle.
- `follow`: looking at the cursor — the same gaze, toward the point 36 u in front of the cursor's
  pin, eased (9/s): a cursor right over the eye draws the pupil to the middle, one further off to the
  rim on its side.

They pop in with the beak in the enter phase (an overshoot from 0.06 s) and shrink away in the exit,
from the talk's clock, so a seek shows them as they would be; a talk cut short (two-handed mode, the
switch) pops them out in 0.18 s, and a duet hides them at once (`hide()`). Reduced motion: shown, no
pop, the pupils still in every mode (wobbly ones at the bottom of their eyes, the others looking at
you). The talk's clock frozen (`talk.timeScale` 0, the talk strip): wobbly pupils at the bottom, the
others where they look (so a strip shows `follow` looking at the cursor). Never in two-handed mode
(your other hand does not talk: the join starts from the beak as drawn, aim and eyes included, and
the eyes pop out on the way) or during duets (the talk stops first).

Panel: in the Talk section, under the Googly eyes switch, a compact group (`eyesGroup`, an ink rule
on its left; dimmed and disabled while the eyes are off): Place (a select of EYE_PLACES), Pupils
(Wobbly · Still · Follow), Along, Across, Size, Spacing. Every control goes through `setSetting` and
follows the `settings` events, so the URL and Reset show in it; the options are remembered per viewer
by the SettingsStore like the other settings (see Remembered settings). **Preview while tuning**: the
eyes only show while the hand talks, so touching an eye control (a change, pressing a slider, a pupil
mode, the switch turned on) calls `helper.previewEyes()`: when it is not talking it says a short line
(`EYES_PREVIEW`, "Quack! How do I look?"), and whatever line is up is kept up at least 2.5 s more
(`talk.linger`), so the eyes stay in view, re-placed live, for as long as the controls are being
touched; then the beak goes as after any line. Nothing when it cannot talk (switched off, two hands)
or while the eyes are off.


**Word sync** (`src/anim/wordTimeline.js`). The reading follows the line word by word at
`settings.talkWpm` (default 160, 80–320). Words are runs of non-space (punctuation stays on its
word, as the bubble shows it); a run in a script written without spaces (Chinese, Japanese, Thai,
Lao, Khmer, Burmese) is split into its words by `Intl.Segmenter`, each keeping the punctuation after
it (without a segmenter: one per Chinese character or kana). One unit is 60 / wpm s; a word takes
0.45 + 0.55 × syllables / 1.45 units. Syllables, 1–16: Latin vowel groups (silent `-e`, `-es`, `-ed`
dropped; 6 at most), digits one each (up to 4), Cyrillic and Greek vowel groups, one per Chinese
character, kana or Hangul block, about one per two letters of other scripts, and for a token over
12 letters (a URL) at least one per four letters. A token with no letter or digit (an emoji, a lone
dash, `&`) is a silent beat of 0.35 units, the jaw shut. 84 % of a word is voiced — one jaw opening
per syllable, opening in its first 34 % (ease out) and closing over the rest (smoothstep), closing
only to 30 % of the smaller opening between two syllables of a word — then the mouth is shut until
the next word, so words read as separate bites. A clause end (`, ; : – —`, CJK `、 ， ； ：`, or a
lone dash) adds 0.6 units of pause after its word, a sentence end (`. ! ? …`, CJK `。 ！ ？`;
closing quotes or brackets, `」』）】` too, allowed) 1.15. Openings are widest on open vowels (a, o
and their Cyrillic and Greek kin: 1) and least on i, y (0.72–0.74), a little less on later
syllables and two-letter words, more on `!` or all-caps words, ±6 % by a hash, within 0.35–1.15:
deterministic. Every duration is a multiple of the unit, so a new speed mid-line (`retime`)
rebuilds the timeline and scales the clock: the reading goes on from the same point of the same word.
`talk.word` is the word read from its start to the next word's start (−1 before the reading and
from the hold on); the bubble shows one span per word and tints the one being read with a 38 % mix
of the helper's colour into white (a background and a 2 px spread shadow: no reflow; 90 ms fade, none
with reduced motion). Test hook: `talk.timeScale = 0`, then `talk.seek(talk.readStart + t)` for a
time `t` of `talk.timeline` (e.g. a word's `start` or `peak`); `scripts/talk-strip.mjs` does that
for every word (its start, its first opening's peak, optionally the gap after it), checks the
highlighted word and the jaw (shut at the start and in gaps, open at the peak; held still without
animation) and exits 1 on a mismatch.

### Two-hand emotes (src/anim/DuetPlayer.js, src/render/DuetStage.js, src/duets)

```js
app.playDuet('high-five') → Promise<'completed' | 'interrupted'>;  app.stopDuet()
app.duets.list, .playing, .active, .timeScale (0 freezes), .seek(t), .stage, .onEvent
```

Our hand (the hand cursor) and the helping hand perform together: high five, fist
bump, exploding fist bump, kung fu salute, executive triangle, finger in the hole (`rude`),
twiddling thumbs, and four kinds of clapping (slow clap, clapping, small fast claps, vigorous
clapping). While one plays, both sprites lend their rigs to one `DuetStage`: their holders join its
scene (identity parent, so the left hand keeps its mirror and world points stay where they were),
and one renderer and one ToonOutlineRenderer (no occluders, device G-buffer) draw them together, so
contacts, occlusion and the line between the hands are right. The stage's canvas is fixed over the page
(z-index 2147482990, pointer-events none), fitted around both hands and the ink with the meeting
point on a device pixel and moved by a CSS transform, like a sprite's (backing store capped at 3×,
1536 px a side at most). It wears the sprites' own filter (`haloFor`: HALO round an Outline Icon
glove, PLUSH under a muppet one), so the hands look the same when the duet takes them over and gives
them back. One CSS filter cannot be both: while an icon hand and a muppet hand play together, each
is drawn on a canvas of its own wearing its filter, the muppet's under the icon's (a second
renderer, made the first time), the same scene and camera, the other canvas's glove drawn
depth-only and inkless (`STAND_IN`), so occlusion between the hands stays right; the stage's ink is
on the icon's. Its own ink (impact ticks, bursts, motion lines) is
drawn over a wider glove-white copy of itself (`InkBatch.addHalo()`). Meanwhile each sprite neither
advances nor draws (`sprite.duet` set, `visible` false); the hand cursor keeps the system cursor
hidden and holds a `duet` context (priority 60, so nothing else takes it over); the helping hand
stops a line it was saying, says nothing new (`say()` resolves 'skipped') and makes no reactions.

A duet (`src/duets/<id>.js`, format in DuetPlayer.js) gives each hand an `anchor` marker and sparse
keys — handshape (`shape`, a pose id or a joints object from `src/duets/shapes.js`, plus `joints`),
facing (`root`, the pose convention; the left hand's read in its mirror, so `mirrorHand(right)` is a
symmetric partner) and where the anchor is (`at`: [x, y, z] u around the meeting point, z deciding
who is in front) — plus `events` (contacts) and ink `overlays` (`ticks`, `ring`, `cross` of the
emotes, `burst` and motion `lines` of `src/duets/overlays.js`, at [x, y] u). Between keys, joints
and facing slerp and the anchor's point lerps, by the arriving key's ease; each frame the rig is
written, skinned, and moved so its anchor lands on its point. The meeting point is a page point
chosen at play — where our hand's first key puts its anchor where it is drawn now (the cursor
barely moves; the helper comes to it), moved so every key's anchor ± 74 u stays inside the window —
and positions around it are in u, so a duet scales with the cursor size. Both hands grow to
`scale` (1.6× the cursor) over the way in and back over the way home.

Duets are written with our hand the right one (`right`) and the helping hand the left (`left`).
When you are left-handed (the cursor a left hand, the helper a right one: see Swapping hands) the
whole choreography plays as its mirror image (`inst.mx` −1), so both roles still meet: each hand
plays its own part in its own rig — the mirror of a right hand holding a state is a left hand
holding the same state, so keys stay as written and each holder's mirror (now on the cursor) does
the rest — every key's `at` is reflected across the meeting point's vertical (`_keys`), and so is
the stage's ink (its batch root takes x −1 after `end()`, ticks, bursts and lines with it). The
meeting point, the room kept inside the window and the seams follow from the mirrored keys; a
duet placed without a pointer prefers the other side of the main model first. So in a mirrored
twiddling thumbs our thumb is on the right, and in the kung fu salute our left fist meets the
helper's right palm (the salute's traditional sides are the right fist in the left palm: mirrored,
like everything else). `node scripts/duet-strip.mjs --duet all --hand left` strips and seam-checks
every duet that way. A swap of hands asked for while a duet holds both hands waits until they are
back (the setting changes at once; HandSwap applies it then), and a duet that starts during a
swap's turn ends the turn first (`finishFlip`).

Seams: the first stop is each hand as its sprite last drew it (joints and facing from its rig, its
anchor's client px from `sprite.clientOf`, its key light turn, eased to the front's), so the first
duet frame is the sprites' last; the last stop is what each sprite shows next, read live (the pointer
may move): the helping hand's `HELPER_IDLE` turned by its attention layer's lean (frozen meanwhile)
with its followed point on `followGoal()` (its follow goal, bob and device pixel included), and the
cursor's pose from before with its pinned marker on the pointer. Then the rigs go back: the helper
`resumeAfterDuet(at)` (idle, layers cleared, following from there), the cursor `setPose(…, {
animate: false })`, a pin glide from where the duet drew it, and its `duet` context clears (it
shows the context underneath or returns to the main model). `scripts/duet-strip.mjs` compares the
sprites before with the duet's first frame and its last frame with the sprites after (under 0.2 % of
the pixels change, at the 0.9 u → 1.5 u mesh switch of a mirroring cursor). A hand that was hidden
(helping hand off, hand cursor off, no pointer seen yet: touch) pops in from 0.2× at its first key
and out at the end, and stays hidden; the
helping hand is switched on for the duet (`setSetting`) and back off after. `stop()`, the helping
hand switched off meanwhile, or another duet sends both hands home from where they are in 0.32 s
(another duet starts from there instead); the ink erases. Reduced motion (`settings.animate` off, or
`{ reduced: true }`) cuts to the poster frame with its ink complete, holds `reduced.hold`, and cuts
back (no pin glide). The sprites' own leftover ink (a tap's ticks) fades out over 0.15 s.

**Twiddling thumbs and clapping.** `twiddling-thumbs` builds the clasp side-on (our hand in front,
back to the viewer; the helping hand behind, palm to palm, fingers to screen-right, thumbs up), then
turns the whole clasp (`VIEW`) so its knuckles come a little toward the viewer and its top tips
forward: the back of our hand, the helper's fingers hooked over our knuckles, and the two thumbs side
by side on top, ours on the left. The rig's fingers are too short to reach round the other hand, and
fingers that interlace through each other leave intersections the ink cannot draw, so nothing the
viewer sees goes through anything: the palms are held just apart, the helper's hand sits a finger
further toward the fingertips (its fingers rise just past our curled ones and hook over our
knuckles), and our fingers curl into its palm out of sight. The thumbs go round cones half a turn
apart, so the tips stay across the circle from each other and pass over and under, never through each other; eight keys a turn, three turns; it plays at 2.1× (`scale`). The four
clapping duets come from `clapHands()` (`src/duets/claps.js`): the pair turned 30° like 👏 (our
palm to the viewer behind, the helper's back in front), palms parallel along the clap's normal,
opening to an apex like a book about the heels (a tilt in the screen plane: a pitch turns a
wrist's end to the viewer) and striking back, accelerating, at each beat, with `clapTicks()` on
the strike frames. Contacts are measured on the rig (the surface gap along our palm's normal, per
lateral cell, at each strike): `CLAP` (FLAT cupped a touch, the thumb laid along the index at
twist −30, where no crease shows at the heel) touches at `CLAP_CONTACT` = 6.6 u either side of the
meeting line, thumbs, thenars and every finger within ±0.6 u; the fingertip claps' `TIPS` (each
finger bent so the four tips lead together) at 19.95 u, tips within 0.1–0.7 u, palms 31 u apart.
Rhythms: slow clap 4 beats 0.9 s apart, held 0.14 s each (the last 0.5 s), one dry tick; clapping
6 at 0.36 s; small fast claps 12 at 0.125 s, the pair bouncing, a tiny tick every other clap;
vigorous clapping 9 at 0.2 s, flung wide open (`FLING`) between strikes, bouncing and swaying,
a five-ray burst on every strike. A `thumb_cmc` change moves the skinned palm-centre marker, so
re-measure the contacts after changing a clapping thumb.

Panel: the "Two hands" section (`src/ui/DuetsPanel.js`), one button per duet, pressed while it
plays (pressing it again sends the hands home), a flag chip on a `rude` one; its hint says "with both
your hands" in two-handed mode.

In two-handed mode (see there) duets still play, with you driving both hands, both white: the helping
hand's sprite is your other hand, so `_lend` first takes what it draws into its rig
(`helper.materialize()`), the helper is not switched on for the duet, and both go home to their pins
beside the crosshair — the cursor its pose and pinned marker on its pin, the other hand the same pose
(its holder mirrors it) and marker on its own pin — after which the other hand draws the cursor's
picture again. Switching the mode while a duet holds the hands waits until they are back. The
helping hand's glove keeps changing colour while lent (HelpingHand's `frame`), so a duet started
while it joins as your other hand turns it white, and one started while it leaves, its colour.

### Cursor contexts

What the hand cursor shows is decided by contexts, one per source, so each behaviour is a small rule
that sets or clears its own and none rewrites another:

```js
cursor.setContext(source, { pose, hotspot, emote, emoteOptions, once, ragdoll, priority } | null);
cursor.getContext(source);   // what that source set, or null
cursor.context;              // the context shown (null: mirroring the main model)
```

The highest-priority context set wins; with none, the cursor releases back to the main model.
`CONTEXT_PRIORITY` (HandCursor.js): `duet` 60 > `ragdoll` 50 > `drag` 40 > `tap` 30 > `select` 20 > `control` 10
> `limp` 5; another source passes `priority`, and the latest set wins a tie. The winner is shown in
own mode (taking over first, seamlessly): `pose` (id or object; omitted keeps the pose shown when it
took over; a pose id names what the hand shows as a right hand does it: a left-handed cursor shows
its `MIRROR_POSES` partner, Point left ↔ Point right, so it points the same way on screen), `hotspot` (a marker pinned under the pointer instead of the pose's hotspot; the hand glides
to it), `emote` (played when the context takes over; with `once` the context clears itself when the
emote ends, e.g. a tap), `ragdoll: true` (the cursor's own hand goes limp while the context wins; it
beats `emote`). Setting a source again with the same fields changes nothing, so a rule may call it
on every pointer event; `replay` (any value) makes it count as new when changed (a second tap
replays its emote). When a higher context ends, the next one is applied again (its pose, its
emote replayed).

Rules live in `src/ui/Cursor<Name>.js`, each mounted with one line in mountUI, listening to pointer
events captured on the window (`{ capture: true, passive: true }`), ignoring touch, and keeping the
main view (`app.container`, small views included) in mirror unless the behaviour is meant for it:

- `control` (`src/ui/CursorControls.js`, `watchControls(app)`): outside the stage, over a web
  control the cursor shows `{ pose: 'pointer', hotspot: 'index_tip' }`. `controlAt(target)` returns
  the control an element is or is in (`CONTROL_SELECTOR`: button, a[href], area[href], input of any
  type but hidden, select, textarea, summary, contenteditable, the interactive ARIA roles —
  button, link, checkbox, radio, switch, slider, spinbutton, tab, option, menuitem(…), combobox,
  listbox, searchbox, textbox, treeitem — and tabindex ≥ 0), or the control a `<label>` is tied to
  (`label.control`: `for`, or wrapping it); disabled ones (`:disabled`, `aria-disabled=true`) do
  not count. Evaluated on `pointerover` while no button is held (a press keeps its context until
  `pointerup`, which re-checks the element under the pointer: a slider dragged off its track keeps
  pointing). Leaving a control waits 120 ms before clearing, so crossing the gaps of a button grid
  does not flicker back to the main model. Off controls, on the panel's text and padding, the cursor
  mirrors the main model again.
- `tap` (`src/ui/CursorTap.js`, `watchTaps(app)`): a click anywhere, the stage included (a primary
  press and release, mouse or pen, that stayed within `DRAG_SLOP` = 5 px of the press, however long
  held) sets `{ emote: 'quick-tap', once: true, replay: n }`: the cursor's own hand plays Quick tap
  (`src/emotes/quick-tap.js`) over whatever it showed, then the context clears itself and the
  cursor shows the next context again (the pointer over a control) or returns to the main model.
  The clip blends to the pointer handshape and facing (`set: { pose: 'pointer', facing: { back,
  palm } }`: the Pointer's facing, or a palm-side pointer on a palm-facing hand) in 0.06 s, lifting
  the fingertip ~10 u, drops it onto the click point at 0.11 s, holds a beat and eases back
  (0.32 s). Its hotspot is the index fingertip at contact, so the cursor pins the click point; the
  motion stays in the screen plane so it reads at 48 px, and three ink ticks flick out above the
  fingertip. Each click replays it (a double-click taps twice). The ticks read over dark controls
  (a pressed pose button) thanks to the glove-white halo the cursor's canvas wears (see Hand
  sprites).
- `drag` (`src/ui/CursorDrag.js`, `watchDrags(app)`): a press (mouse or pen, any button) that has
  moved `DRAG_SLOP` px is a drag, anywhere (a slider, orbiting the stage, a joint ring, a text
  selection): `{ pose: 'pinch-drag' }`, the pinch point (the pose's hotspot) under the pointer.
  Cleared on release, on cancel, on window blur, or by a move with no button held (released outside
  the window); the context underneath then shows again (the tap rule sees the same slop, so a drag
  never taps). The pose (`src/poses/pinch-drag.js`, pack `cursor`, shown in the pose grid) is seen
  from the thumb side and the fingertips (`root` [83, 34, 4]: the pitch turns the fingertips toward
  the camera, the yaw brings the thumb side round, the roll puts the pinch at the top-left with the
  body below-right, like the pointer's), nearly square to the loop the thumb and index close: the
  thumb nearest, rising from the heel, the index arching over from its knuckle down onto the thumb
  tip, the hotspot the derived `pinch` marker between their pads; the middle loosely curled beside
  it, ring and pinky folded behind. The rig's short thumb needs the index folded ~90° at the knuckle
  and cupped forward (`index_cmc`) for the tips to meet, so the loop shows daylight about 6 u across:
  about the most this thumb allows.
- `select` (`src/ui/CursorSelect.js`, `watchSelects(app)`): outside the stage, over a select box
  (`SELECT_SELECTOR`: `<select>`, `[role=listbox]`, `[role=combobox]`; a label tied to one counts,
  disabled ones do not, as `controlAt()` decides) the cursor points sideways at it:
  `{ pose: 'point-left' | 'point-right', hotspot: 'index_tip' }`, re-chosen on every move over it
  and cleared at once off it (the `control` context's grace covers the gaps). `pointSide(rect, x,
  handPx, current)` picks where the hand's body fits; the body reaches `REACH` = 0.85 × the cursor
  size behind the fingertip (Point left/right are ~115 u from fingertip to wrist):
  1. room on screen: when only one side of the pointer has that much room before the window's
     edge, the body goes there (`point-left` puts it on the right, `point-right` on the left; the
     names are screen directions, the same for either hand: a left-handed cursor shows each as its
     partner's mirror, Point right mirrored pointing left, so the body sits where the rule put it);
  2. otherwise the box: the hand points into it from the nearer side, its body hanging off that
     edge (pointer in the right half: `point-left`, over the arrow and past the box rather than over
     the chosen option's text; in the left half: `point-right`);
  3. hysteresis: over the same box the side changes only once the pointer is a third of the box
     past its middle, so crossing the middle does not flip it.
  Point left (`src/poses/point-left.js`, emoji pack, 👈) is a right hand with its palm to the camera,
  rolled so the thumb lies on top: Point right's handshape and pitch, the two reading as mirror
  images (a right hand's back would put the thumb underneath and the curled fingers on top). Its
  facing is Point right's turned half round about the vertical (within 3°), so a swap of hands over
  a select box swaps them at the edge-on moment, unseen, and the hand turns back still pointing
  the same way (`HandCursor._onMirror`); a swap mid-transition goes to the partner by a transition.
- `ragdoll` (`src/ui/CursorShake.js`, `watchShake(app)`): a quick left-right shake of the mouse
  (or pen), anywhere, while no button is held, sets `{ ragdoll: true }`: the cursor's own hand goes
  limp and flaps with the motion (the Ragdoll of its own MotionLayers, driven by the pointer through
  its own camera; the main model is unaffected). `ShakeDetector` cuts the motion into strokes at
  each reversal (a turn back of 12 px from the farthest point reached, so jitter never splits one);
  a stroke counts when it travels ≥ 40 px at ≥ 400 px/s within 250 ms, drifting vertically at most
  0.6 of its travel, and four of them in a row (four reversals, two back-and-forths in under a
  second) are a shake; any other stroke starts the count again, and so does a pause of more than
  250 ms, after which the next motion starts a fresh stroke (the stroke before the pause never turns
  into a reversal). A press, or a move with a button held (dragging is not shaking), resets it.
  Reaching for a control with an overshoot, scanning the pose grid, hopping between neighbouring
  buttons, a slow wiggle or a big sweep never add up to one (checked with real mouse sequences). It
  ends, and the context underneath shows again:
  - on a press (the click then taps);
  - on a mouse over, once the shake is over (300 ms after its last shake stroke; while shaking,
    crossing buttons keeps it): the pointer over a place the shake did not cross (the pointer
    samples of the last 1.5 s tell which) — another element, or on the stage, which is one canvas,
    the main hand's projected box (its ink included) or the stage around it — or more than 80 px
    off the box the shake covered. A pointer that strays while still shaking is judged when the
    shake is over, wherever it is then;
  - 3 s after the last shake stroke once the pointer moves on without straying (shaking again
    extends it);
  - after 5 s without pointer motion.
- `limp` (`src/ui/CursorShake.js`, `watchMainRagdoll(app)`): the main model limp (settings.ragdoll:
  Escape, the panel) flaps with the pointer's motion as the stage sees it; a right-handed cursor
  mirroring it flaps the same way, lagging the pointer, but a left-handed one draws it reflected,
  so its flaps would lead the pointer. So while you are the left hand and the main model is limp,
  `{ ragdoll: true }` (priority 5, under every other context: where a right hand would mirror)
  hangs the cursor limp on its own rig, driven by the pointer the right way round.

### Swapping hands (src/anim/HandSwap.js, src/ui/HandSwapKeys.js)

```js
app.settings.dominant          // 'right' (default) | 'left': the hand you are; the helping hand is the other
app.setSetting('dominant', 'left');  app.swapHands()   // become the other hand
```

There are two roles: YOU, the hand under your pointer (the hand cursor: white, its hotspot pinned
on the pointer, the cursor contexts), and the AI, the helping hand (it follows you, reacts, talks,
wears its colour). `settings.dominant` says which hand you are. Swapping changes sides, not roles:
colour and identity travel with the role, so the hand under your pointer is always the white one
and the AI keeps its colour — the left and right hands swap colours and identities. `bindHands(app)`
(main.js) keeps both sprites in step: the cursor `setHandedness(dominant)`, the helper the other
(see Hand sprites: the turn edge-on and back, 0.3 s, the hotspot and the helper's followed point
pinned throughout; instant without animation or while a hand is hidden, as on touch). Each hand
keeps doing what it was doing, with no reset and no jump: the cursor's context goes on (pointing at
a control still points; mid-drag stays pinched; a shake's ragdoll stays limp; a quick tap in flight
finishes; over a select box it still points the same way, its pose swapped for its partner
edge-on) and so does mirroring the main model (reflected for a left hand); the helping hand's
following, reaction, emote or line goes on (the bubble stays and glides round with it, the beak
keeps reading from the other hand, its lean turns toward the cursor from where it is), then it goes
round the cursor's hand to its own side by its normal follow. A swap asked for during a duet waits
until the hands are back, and one asked for while two-handed mode blends out until you are one hand. The main 3D model stays a right hand (out of scope). In two-handed mode
both hands are yours, so there is nothing to trade: a double tap is a no-op with a small hint
(`app.twoHands.refuseSwap()`), the panel's hand switch waits (`aria-disabled`), and a change of
`dominant` from code applies when the mode is left (it says which hand the AI comes back as).

**Double-tap Ctrl** (`watchHandSwap(app)`, mounted by mountUI; `DoubleTap` is the detector): two
presses of Control (either one), the second within 350 ms (`DOUBLE_TAP`) of the first, each
released within 350 ms, nothing in between — another key pressed or released, a mouse button
(`pointerdown` and `mousedown`: a second button pressed while one is held is no pointerdown), the
wheel, another modifier held, the window losing focus or the page hidden start over — fires on the
second release. So Ctrl as a modifier never counts (Ctrl+C, Ctrl+click, Ctrl+wheel, a trackpad
pinch), nor a held Ctrl (its auto-repeat is ignored, its release comes too late); a mouse button
already held does not matter (a swap mid-drag works); a triple tap swaps once. Listened to on the
window, captured: it works wherever the focus is (Ctrl alone types nothing).

The panel's switch (Helping hand › Your hand: Right · Left, "double-tap Ctrl to swap hands") sets
it too, with a polite status line saying each swap ("You are the left hand; …"). The URL's `hand=`
(left | right) wins at load; otherwise the hand this viewer chose last, remembered in localStorage
(`bb-hands:hand`, every access in try/catch: private mode or blocked storage just forgets), else the
right. `scripts/hand-swap.mjs` checks it all with real keys and mouse (shots in shots/swap/): the
detection's cases, the mirror mode as an exact mirror image (ink within 1 px, at 112 px), talking,
an emote and a tap in flight, a drag, a select box, a swap reversed mid-turn, duets both ways and
deferred, storage, the URL, reduced motion and no pointer.

### Two-handed mode (src/anim/TwoHands.js, src/ui/Crosshair.js)

```js
app.setSetting('twoHanded', true)    // H, the Helping hand section's "Two hands", URL hands=2
app.twoHands.active, .k, .offset, .crosshair, .settled, .refuseSwap()
app.helpingHand.role                  // 'ai' | 'joining' | 'twin'; .twinPin, .materialize()
```

Both hands are yours, and the real cursor point is between them. `settings.twoHanded` (default off;
URL `hands=2`, `hands=1` for one hand; H anywhere but while typing, `TWO_HANDS_KEY` in
HelpingHandPanel.js; the "Two hands (H)" switch) is remembered per viewer (`bb-hands:two-hands`, in
try/catch like the hand you are); the URL wins at load. The controller (`app.twoHands`, an app
updater) applies it — at once from the URL or storage, else blended over `settings.transition`, and
not while a duet holds the hands (`_pending`: it waits until they are back) nor, entering, while a
swap of hands is turning them (it waits for the turn's end: a turn cut short would pop). A swap asked
for while the mode blends out waits until you are one hand again (HandSwap's `busy`), so your hand
never jumps to the pointer's other side mid-glide.

**Roles.** The AI steps aside: the helping hand's sprite becomes your other hand (HelpingHand `role`
'twin'), so both wear your identity, white. No follow lag, lean or bob, no reactions (`react()` →
null), no talking (`say()` → 'skipped'; a line being said stops, its bubble and googly eyes popping out; the Talk
section is disabled with "Both hands are yours: switch Two hands off (H) to talk."), whatever the
Helping hand switch says (it and the colour are for when the AI comes back; its distance and speed
wait). The hand cursor still decides — its contexts, its own rig, its emotes — and the other hand
draws the cursor's picture mirrored: its view is the cursor's view (`sprite.view`: the main model in
mirror mode, or the cursor's own scene with its ink), drawn reflected across the vertical through the
cursor's pinned point (the scene's root takes the reflection for that draw only, `withRootMatrix`, as
a left-handed cursor draws the main model) and lit by the same light, pinned at `twinPin`; it redraws
whenever the cursor drew (`cursor.stats.draws`). So the two are mirror images in everything — poses,
transitions, emotes, the ragdoll, ink — for one draw each. Your left hand is on the crosshair's left
and your right hand on its right: with `dominant` right the cursor is the right hand, else the left
one; each pose is named for a right hand and the left one shows its mirror image.

**Contexts, aimed in.** `cursor.setContextMap(twoHandedContext)` shows each context
(src/ui/Cursor*.js, unchanged) as the hand on the crosshair's right does it, aimed in at the crosshair
(no MIRROR_POSES swap: a left hand shows the mirror image): over a control the Pointer turned in
(`POINT_IN`, root [22, 3, 46]: its index aimed up-left, so the two fingertips point in at the
crosshair from below either side); over a select box Point left (both point straight at it, palms
out); a click the Tap in (`TAP_IN`, the cursor's own clip: whatever the hand shows, it draws back 4 u
and jabs 13 u in toward the crosshair — −x in its rig's space, in for either hand — the index giving a
little, 0.32 s, the pinned point floating), whose `contact` event flicks four short ink lines out of
the crosshair (`crosshair.burst()`); a drag the pinch & drag (both pinch points beside the crosshair,
as if holding what is dragged); a shake the ragdoll (both limp, with the single ragdoll's exits); over
the stage the main model's pose (the left hand its mirror image). Switching the map re-applies the
context shown (its pose and pin, not its emote).

**Placement.** The right-side hand's pinned point goes at the crosshair + `offset`, the left-side one
at its mirror image, both with no lag: `cursor.place` computes both pins on every pointer event (and
every frame), the cursor's and, through `helper.setTwinPin`, the other's. For an aimed pose
(`POINT_IN`, Point left, pinned at the index tip) the fingertip's ink edge sits `handSpacing / 2` px
(at least 7: clear of the dot) from the crosshair along the way it points; otherwise the hand's reach
toward the crosshair is kept that far from it, at the crosshair's height. The reach and the aim are
measured on a rigid HandSkeleton (bone heads, fingertips, palm corners, ± 8 u) for the pose the cursor
heads for — its own, or the main model's seen through the main camera — never the drawn frame, so a
flapping ragdoll or an emote never pushes the hands about; a new offset glides over
`settings.transition`. Each hand is then kept 8 px inside the window (squeezed in toward the
crosshair near an edge; at a side edge the other hand makes room, the pair side by side past the
crosshair), the crosshair still exactly on the pointer. Offsets and bounds are on the device pixel
grid, so for a mouse both pins are too and a move only moves canvases. `settings.handSpacing`
(default 28 px; the Spacing slider 0–120, URL `spacing`) is the gap between your two hands.

**The crosshair** (`src/ui/Crosshair.js`): the stage's hotspot marker at cursor size — a polish
`#FF4F9A` dot (r 3.6) with a 2 px ink ring and a fine 1.5 px ink crosshair (7.5–12 px out, a
glove-white halo under it) — fixed over the page, over both hands and the duet stage (z-index
2147483010, pointer-events none), its dot's centre exactly on the pointer (a CSS transform of the
pointer itself). The system cursor stays hidden (`bb-hand-cursor`). A click's burst is a Web
Animation (0.22 s; shown still for 0.3 s without animation). `hint(text, { say })` shows a small ink
pill over it (the hands reach up to its level, not past it; under it near the window's top) for
1.7 s, said by a polite live region: a double tap of Ctrl shows "Both hands are yours".

**Entering and leaving** never jump. Entering: the cursor's pin glides from the pointer to its side
(`k`, smootherstep over `settings.transition`) and the crosshair fades in; the helping hand joins from
what it draws (`joinTwin`, 'joining': like the cursor's return, its own rig slerps from where it
started into the twin's state as the cursor shows it now, the pinned point from its marker to the
twin's, the page pin from its follow position to `twinPin`, the light, its talking size back to 1, its
colour to white — `mixHandFill` eases the lit colour and the shade apart, so white's cool shade never
jumps), then draws the twin view, which that blend ends on exactly. Off screen, or without animation,
it is the twin at once (popping in where it was not shown). Leaving: the other hand takes what it
draws into its own rig (`materialize()`: the cursor's picture seen from the front as a snapshot pose,
its pinned marker, the light, the drawn pinned point gliding back to the marker) before the cursor's
contexts change, then is the helping hand again from there — its idle pose and its colour over
`settings.transition`, following from where it is drawn (the bob from its rest; its pin onto the
device pixel grid, the rest of a px going into the pinned point's glide, `_pinOnGrid()`; its follow
keeps beside the cursor's hand where it is pinned, `_cursorPin()`, while the cursor glides back onto
the pointer). The ink it draws then (the main model's emote marks, or a join's fading ones) is
copied into its own scene where it is drawn and fades out over the transition (`_takeInk()`,
`_carryInk()`). Left mid-join, the join's blend as drawn is what it keeps. Switched off meanwhile, it
fades out instead. `scripts/two-hands.mjs` checks the seams pixel by pixel — frames held, H pressed,
the next frame run with no time passing: under 0.1 % of the pixels change (the main model's 0.9 u
mesh against the sprite's 1.5 u one), as either hand, over the stage and over a control (its centre
between device pixels), left mid-join and mid-emote.

**Edges.** Touch (and the hand cursor switched off): no hand cursor, so neither hand nor the crosshair
shows and the system cursor is back; the switch still works and is remembered. Reduced motion:
entering and leaving are instant, the Tap in cuts to its poster, the click's lines show still. A
resize re-places both hands inside the window. A hidden tab draws no frames: every blend runs on frame
time (each step at most 0.05 s), so it waits and goes on from where it was.

### DetailsOverlay (src/ui/DetailsOverlay.js)

The current pose over the main view's top-right corner: its label very large (Bricolage 800), the
stroke in u and in CSS px at the current zoom (device px on a second line when the pixel ratio is
not 1), its `tags` as chips and its `description`. DOM, `pointer-events: none`, below the tiles and
the hand cursor. It follows 'pose' at once (the target pose, not the transition) and re-fits after
each frame whose layout changed. Every pose stays within 61 u (+ half the stroke) of the orbit
target in every preset view, so the name takes the largest size that fits above that square and
right of the small views, and the rest stacks in the column right of the hand. Under 120 px of
column (phones) it goes compact: all above the hand, one row of tags, no description. Not a live
region while the panel shows (its "Now showing" name announces poses), the name is one with `ui=0`.
`settings.details` (default on, `details=0`, the panel's Look section); `scripts/shot.mjs` turns it
off unless `--ui`.

### Bones

`settings.showBones` (panel "Bones", `bones=1`) puts `app.boneDisplay` (`src/render/BoneDisplay.js`)
in `app.overlayScene`: Blender-like octahedral bones, 4 u wide, from each joint to its child joint
(fingertip bones end at the tip markers, the fixed `hand` bone is a 10 u stub from the wrist), and
a joint sphere at each head. Cobalt bones and white joints with ink edges; `setHot(names)` turns
joints polish pink. The meshes copy the rig's bone world matrices whenever the overlay is drawn
(its group's `updateMatrixWorld`), so they show whatever moved the joints that frame. Main view
only, on top of the glove and its ink, depth-tested among themselves. `boneDisplay.pickables`:
the meshes to raycast, `userData.joint` = bone name.

Pointing at them (`src/ui/BoneTool.js`, mounted by mountUI; main view only, under the hand
cursor too): hovering with a mouse or pen turns a bone polish and names it in a tooltip
(`boneLabel()` in labels.js, plus the bone name). Clicking a joint (bone or sphere) selects it and
puts `JointGizmo` in the overlay: three rings at the joint, each turning exactly one angle — flex
(tangerine, about the joint's X after spread), spread (cobalt, about its bind Z), twist (polish,
about its own Y) — far halves pale, a constant size on screen. A ring facing the view turns like a
dial, an edge-on one by dragging along it; whole degrees, clamped to the joint's limits, applied
through `PoseEditor.setJoint()` (the draft + `app.setPose(draft, { animate: false })`, like its
sliders, so they, the "edited" badge and Copy JSON follow); `focusJoint()` opens the editor there.
Orbit is off only while a ring is pressed; a ring clicked without a drag selects the bone under
it. A click on empty space or on the fixed `hand` bone clears the selection, and so does hiding
the bones. No keys are bound.

Motion layers draw over the PoseController: `pc.baseState` (read-only `{ facing, joints }` of the pose or
transition frame shown), `pc.overlaid` (a layer wrote the rig), `pc.restoreBase()` (put the base
back; `setPose` calls it first, so it never measures or blends from an emote), and
`pc.hotspotOverride` (a layer's `fn(target) → bool`, consulted first by `getHotspotWorld`).

### Motion layers and emotes

```js
const motion = new MotionLayers(rig, poseController, { settings, camera, getPose });
motion.update(dt) → boolean      // after poseController.update(dt): every layer, then one rig write
motion.emotes                    // EmoteController
```

Each layer adds a `DeltaFrame` (joint angle deltas, a world rotation about the wrist, a wrist
offset). Deltas are added to the base's angle triples, decoded nearest to the pose's authored
angles (no fold above 90° flex), soft-clamped to `JOINT_LIMITS` (±10° of cartoon overshoot), and
written once. With no layer active the base is restored exactly. While a layer draws, the hotspot
is the base one ("float": the hand moves around the click point; the stage gets `bb-emote-float`
and the dot steps aside) unless an emote names a target (the ✕ of the pointing emotes).

An emote (`src/emotes/<id>.js`) is data, played additively over the live base pose:

```js
export default {
  id, label, glyph, key: 'b', description,
  duration: 1.35, poster: 1.0,        // poster: the reduced-motion still
  thumb: 0.5,                         // optional: the moment its thumbnail shows (default: poster)
  hotspot: 'float' | { marker, at, offset },
  fit: false,                         // never nudged clear of the covers (a tap lands where aimed)
  mirror: true,                       // on a palm-facing base, play as the mirror image (like the ink)
  set: { joints | pose, facing: 'upright' | [p, y, r] | { back, palm } },   // absolute, blended by `set`
  pivot: 'wrist' | 'palm' | [x, y, z],  // for `rotate`
  recenter: { at, include: ['target' | 'overlays'], axes, margin },          // framing of key moments
  follow: { k, lag, stagger, max, curl },   // fingers trail the roll (drag + flop)
  keys: [{ t, ease, set, hot, wrist, rotate, swing, offset, joints: { <joint|group>: [Δ…] } }],
  overlays: [{ type: 'arcs' | 'cross' | 'ticks' | 'ring' | 'drops', … }],
  events: [{ t, type }],
};
```

Keys are sparse; each `ease` shapes the segment arriving at its key. Every channel is 0 at 0 and
at `duration`, so a clip returns exactly to its base. `rotate` turns about the pivot, `swing` about
the wrist after it, both in the stage frame (roll + = counter-clockwise on screen); `wrist` is a
hand-frame joint. Interrupts (another emote, a pose change, `stop()`) fade the running clip's weight
out over 0.18 s with a smootherstep while its clock runs on (continuous position and velocity).
`set` is absolute: it blends from what the clips before it drew (handshape, facing, and their
offsets), not from the base, so a clip replayed over its fading self (a double tap) never sets twice.
Reduced motion (`settings.animate` off) cuts to the poster with the ink complete, holds, cuts back.
Ink overlays are instanced capsules/spheres of radius `strokeWidth / 2` on `INK_LAYER`, in the stage
plane through their anchor (sampled at play, relative to the base wrist). `ink.fade` scales every
mark's opacity; `copyFrom(batch)` then `end()` and `place(matrix)` draw another batch's marks
elsewhere (the hand cursor carrying the main view's ink); `addHalo()` draws every mark over a wider
glove-white one (the duet stage's ink; hand sprites rely on their canvas's halo instead). Test hooks:
`emoteController.timeScale` (0 freezes), `seek(t)`, `clear()`.

The ragdoll (`settings.ragdoll`: Escape, the panel switch or `?ragdoll=1`; `motion.ragdoll`)
blends in over 0.25 s to a limp hand: every finger joint's flex and spread and a virtual wrist are
damped springs toward a relaxed rest (soft curl, thumb fallen in, wrist drooping), integrated at a fixed 240 Hz substep.
A window-level `pointermove` (touches only on the stage, so scrolling the panel does not count)
places a mouse point on the camera plane; a critically damped follower
chases it and its acceleration is the inertial force on the hand. Each joint gets that force's
torque on the part beyond it (levers from the live skeleton) plus its parents' angular acceleration,
so the hand swings about the wrist and the fingers lag and overshoot. Ranges are clamped (the
wrist to where the hand still reads from the front, the curl to a band around the rest, the thumb
near its rest) and the drive is bounded, so no pointer speed breaks it. The wrist never moves: the
hand flaps in place. A still pointer lets it settle and sleep (no frames drawn). Pose changes only
change the base it hangs from and blends back to; playing an emote turns the ragdoll off first.
Reduced motion: on/off are instant and there is no flop, but the pointer still moves it.

### Remembered settings, collapsible sections, Reset (src/settingsStore.js, src/ui/panelState.js)

Everything a viewer sets in the panel comes back on their next visit, in this browser (localStorage,
a per-viewer convenience: every read and write in try/catch, and the app works without it):

- **Settings and selections** (`SettingsStore`, `bb-hands:settings`): every DEFAULT_SETTINGS key
  except `ui` and `rig` (URL-only, for scripts and debugging), `ragdoll` (a moment) and the three
  remembered by their own modules under their own keys (`dominant`, `twoHanded`, `googlyEyes`).
  That includes the pose (`pose`), the view and the zoom (`'auto'` while automatic, else the % the
  wheel or pinch is taking it to) and `animate` (only once chosen; until then it follows the OS).
  Load order: defaults, then what was remembered, then the URL, which always wins. Only keys the
  viewer changes are written (through `app.setSetting`, `app.setPose`, `app.setView`, the wheel and
  pinch), from the first pose shown on: what the URL or startup set is never written. Writes wait
  250 ms for more (a slider being dragged) and are flushed on `pagehide`. A remembered pose that no
  longer exists falls back to the pointer (getPose); a Mine pose resolves, since Mine is added
  before the first pose is shown.
- **The panel** (`bb-hands:panel`): every section's heading is a button (`.bb-sec-toggle`,
  `aria-expanded`, a chevron) that collapses it to its head (`.bb-sec--closed` hides every other
  child), remembered under the title's slug (`section(title, { key, open })` in dom.js); Edit pose
  is a `<details>` whose open state is remembered too (`rememberDetails`, closed by default). The
  pose set tab shown is remembered (a set id; the pose shown is then revealed in it if it is there).
- **Reset** (the header's button): a first click arms it ("Reset all?", inked, 4 s, or until it
  loses focus), a second resets: `forgetPanel()` (every section to its default, the first set's
  tab), then `app.resetSettings()`: every RESET_KEYS setting back to DEFAULT_SETTINGS through
  `setSetting` (the hand, two-handed mode and the googly eyes store their defaults), `animate`
  following the OS again, `resetView()` (front, automatic zoom), the default pose, and a `reset`
  event. Custom poses (Mine, `bb-hands:mine`) are kept.

### app object (src/main.js, also `window.__app`)

`renderer, scene, camera, controls, container, stage, rig, material, outline, handCursor, poseController,
poses, settings, getPose(id), setPose(id, opts) → Promise, setSetting(key, value),
setView(name, { animate }), resetView(), resetSettings() → Promise, requestRender(), on(event, fn) → off, whenSettled() →
Promise, frameCount, views, overlayScene, boneDisplay, addUpdater(fn) → remove`.
Events: `pose`, `settings` `{ key, value }`, `frame`, `resize`, `view` `{ name }`. `helpingHand`:
the helping hand (see above); `swapHands()`: you become the other hand (settings `dominant`, see
Swapping hands); `twoHands`: two-handed mode's controller (settings `twoHanded`, see Two-handed
mode). Pose sets add `poseSets`, `addPose(pose, { set })`, `removePose(id)`
and the event `poses` (see Pose sets). Duets add `duets` (the DuetPlayer), `playDuet(id, { speed,
reduced, t }) → Promise<'completed' | 'interrupted'>`, `stopDuet()` and the event `duet` `{ id,
phase: 'start' | 'event' | 'end', type, result }`.
Emotes add `motion`, `emoteController`, `emotes` (clip definitions), `playEmote(id, { speed,
reduced, t }) → Promise<'completed' | 'interrupted'>`, `stopEmote()`, and the event `emote`
`{ id, phase: 'start' | 'event' | 'end', type, result }`. Panel: an Emotes section; keys B (bye bye),
S (shake off), D and A (point down / jab down at ✕), Q (quick tap), U and N (thumbs up / thumbs down: the
Thumbs up and Thumbs down handshapes set over any pose, a snap with a bounce and approval ticks over
the thumb, a heavy drop with downward ticks and a small disappointed shake), and the Ragdoll switch
(Escape, ignored while a text or number field or a select has focus). H switches two-handed mode
(the Helping hand section).

**Framing and zoom.** `settings.zoom` is the height of the 140 u grid (`GRID_HEIGHT`) as a % of the
stage's smaller CSS side (10–400). By default it is automatic (`'auto'` in DEFAULT_SETTINGS,
`app.zoomAuto`): the framing from before there was a zoom control, 180 u of the stage's height or
more on a narrow stage so that 150 u fit across, i.e. 77.8 % on a landscape stage and up to 93.3 %
on a portrait one; `settings.zoom` holds that % and follows every resize, and the panel's Zoom field
shows it. A % from the URL (`zoom=`), the wheel, a pinch or the panel makes the zoom explicit (it
then keeps its % through resizes); `resetView()` and `setSetting('zoom', 'auto')` make it automatic
again. The main camera's frustum is derived from it on every resize, so `camera.zoom` stays 1 and
the hand keeps its size relative to the stage. OrbitControls only rotates (and pans); its zoom is
off. The wheel (and a trackpad pinch, which arrives as ctrl + wheel) anywhere on the stage
multiplies the zoom, eased toward the goal about the centre; a two-finger touch pinch follows the
fingers.

**Views.** Five presets (config `VIEWS`): front, left (azimuth −90), right (90), top, three-quarter.
The main view shows one (`settings.view`, front at start); four small views ("tiles",
`src/render/ViewTiles.js`) show the others, stacked down the stage's top-left. Their size starts at
21 % of the stage's smaller side within 56–128 px (~128 px on a desktop, ~76 px on a phone) and
shrinks, down to 24 px, until all four fit the stage's height and none meets the main hand: its
surface projected through the main camera, plus half the stroke and an 8 px gap (`tiles.update(dt,
moved)` each frame, measuring when the frame is dirty). They shrink at once, and grow back (eased)
once the room has stayed the same for 0.25 s: after a transition, an emote or a drag, not during
it; at once without animation. With no room even at 24 px (a stage under ~120 px tall, a hand zoomed
past the stage) they are hidden and `app.views` lists the main view only. Their label chips
(TileFrames) shrink with them (19, 16, 13 px tall; none under 44 px), and each tile's camera keeps
the hand (within 64 u of its centre) below the chip. When the rects change the app emits `tiles`
`{ views }`, and `whenSettled()` waits for them to stop growing. Clicking a tile (or Enter / Space
on its frame, `src/ui/TileFrames.js`), or a panel view button, calls `setView(name, { animate: true })`:
the main camera swings there (0.3 s ease-out, snapped without animation; a drag stops it), and the
tile that showed `name` takes the main view's previous preset, so all five stay reachable.
`setView(name)` from code snaps; `setView(name, { resetTiles: true })` puts the tiles back in their
default order instead (the screenshot scripts do, so a shot never depends on the shots before it).
`resetView()` also restores the default tiles. Tiles are drawn
into the MAIN canvas after the main view: each its own OrthographicCamera (layers 0, OUTLINE,
INK) looking at the centred hand with the 140 u grid at 75 % of the tile (independent of the zoom),
and its own ToonOutlineRenderer with a viewport rect. The shadow map is drawn once per frame, by
the main view (tiles run with `shadowMap.autoUpdate` off). `settings.tiles` / `tiles=0` hides them.

Extension points for code that draws or picks per view:

- `app.views` → `[main, ...tiles]`, each `{ name, camera, rect }`; `rect = { x, y, width, height }`
  in CSS px from the stage canvas's top-left (the main's is the whole canvas; tiles are listed only
  while shown). Pick with the view whose rect holds the pointer, then its camera.
- `app.overlayScene`: a THREE.Scene drawn last over the MAIN view only, with the main camera, after
  the ink, depth cleared (bones, gizmos). Not drawn in the tiles nor the hand cursor.
- `app.addUpdater(fn)`: `fn(dt)` runs each frame after `poseController.update` and before drawing;
  return true when it changed something (the frame is redrawn). Returns a function that removes it.
- Every view camera (main, tiles, hand cursor) has `INK_LAYER` in its colour pass.

### Poses

```js
export default {
  id: 'peace', label: 'Peace', glyph: '✌️',
  pack: 'launch',                // a PACKS id: the set it is listed in first (see Pose sets)
  sets: ['emoji'],               // optional: other sets it is listed in too
  motion: 'letter-j',            // optional: an emote played once the pose, chosen in the panel, settles
  tags: ['peace', 'victory', …], // 4–8 words from the vocabulary in docs/TAGS.md, flags last
  description: '…',              // one plain sentence, ≤ 120 characters: what it means or does
  hotspot: 'index_tip',          // a MARKERS name
  facing: 'palm',                // descriptive: palm | back | side
  brief: '…what the pose must read as…',
  root: [pitch, yaw, roll],      // facing, degrees
  joints: { index_mcp: [flex, spread, twist], … },   // omitted joints stay at bind
};
```

Bind pose has the fingers fanned (index +8°, middle +2°, ring −5°, pinky −12° of splay), so poses
that press fingers together use spread to close the fan (e.g. index −8, pinky +12).

### Pose sets (src/poses/sets.js, src/ui/PoseSetsPanel.js)

`PACKS` (src/poses/index.js) lists the sets in UI order, each `{ id, label, description, order? }`:
launch, emoji, cultural, asl-alphabet (ASL A–Z), asl-numbers, lsq, sign-words, counting, cursor,
mine. A pose is in its `pack`'s set (launch without one) and in each of its `sets` (the launch poses
that are hand emoji are in Emoji too), in `POSES` order — or, when the pack has an `order` (a list
of pose ids), those first in that order (Counting runs by number, zero to ten). Sets without poses
are not shown (Mine until it has one); a pack missing from PACKS gets a set after them, titled from
its id. The sign-language sets' descriptions carry the review note, and a sign pose whose
`review.status` is `unreviewed` shows "Not yet reviewed by Deaf signers" in the details overlay.

```js
app.poseSets                       // [{ id, label, description, poses }], recomputed after each change
app.addPose(pose, { set })         // a copy, in set `set` (default: its pack, else 'mine'); returns it
app.removePose(id)                 // runtime poses only (false otherwise); the shown one → its neighbour
app.on('poses', ({ sets, added, removed }) => …)
```

Runtime poses (the hand-tracking capture's) go through `registerPose` / `unregisterPose`, so
`getPose` finds them everywhere; they follow the built-in ones in `app.poses`, a built-in id throws,
and the same id again replaces the pose (redrawn if shown). Missing fields get defaults (bind root
and joints, `index_tip`, the id as label). They have no file in public/thumbs: their button shows
`pose.thumbSrc` (a data URL, say) or a thumbnail rendered in the page by the same Thumbnailer that
makes the files (`runtimeThumb` in src/ui/thumbs.js: lazily, one draw per frame, cached per facing
and joints, its WebGL context freed 2 s after the last draw), the outline until it is ready. Whoever adds them keeps them
(localStorage), adding them again at startup, before the first pose is set.

The panel's "Poses" section: a tablist of the sets ("Emoji 23", the count read as "23 poses"; ← →
Home End move between tabs, which select as they go; the tab's title is the description) over a
tabpanel with the active set's page. A page is `rows × cols` poses: columns from the panel's width
(72 px cells, 4–8), rows (2–4, 101 px each, a two-line label; longer names are cut, the button's
name keeps them) from the height left once the header, tabs, pager and 112 px for the next heading
are counted: 4 at 1440 × 900, 3 at 1280 × 800, 2 on a phone. A set over one page keeps its height
on its last page. The pager (hidden for one page): ‹ › (`aria-disabled` at the ends, so focus stays),
page dots up to 8 pages (mouse and touch only, the current one polish), "2 / 5", and a polite live
"Emoji, page 2 of 5". A sideways touch swipe on the grid (≥ 40 px, mostly sideways, < 0.7 s) turns
the page (`touch-action: pan-y`), and the click its release may make is swallowed. The new page
slides in 14 px (not with reduced motion). Each set remembers its page; resizing re-cuts the pages
where they started and keeps the shown pose in view.

A pose shown from anywhere (keys, code, a parked editor draft) brings its set and page into view
(the hand cursor's own poses are not the main pose and do not): the active set if it holds the
pose (fist stays in Emoji when chosen there), else its pack's. An edit of the same pose (the
editor, the joint rings) moves nothing, so paging away while editing sticks. Keys (window, not
while typing): 1–9 pick on the visible page, ← → cycle through the active set across its pages
(wrapping; not on a focused slider, radio or tab), `[` `]` turn the page anywhere, PageUp /
PageDown only while the focus is in the section (elsewhere they scroll). Held, a pick happens once
and a page key keeps turning (never scrolling the panel). Focus in the grid follows the chosen pose.

`motion`: a pose chosen in the panel (click, keys) that has one plays that emote once it has
settled, unless another pose came first or the ragdoll is on; choosing it again replays it. Poses
set from code (screenshots, the editor) never play it. Emotes with `listed: false` are a pose's
motion (J, Z, a sign's movement): the Emotes panel leaves them out (no button, no key).

### Thumbnails

The pose and emote buttons show the rendered hand, not the `glyph` emoji (kept as data only):
`public/thumbs/{poses,emotes}/<id>.png`, 192 px RGBA squares made by `npm run thumbs`. That script
starts Vite and headless Chrome (real GPU, like shot.mjs) on an empty page and imports
`src/render/Thumbnailer.js`, which has its own renderer, scene, HandRig, PoseController and
MotionLayers: the front view, transparent background, the stage's glove and ink outline, every
thumbnail at one scale and stroke (`THUMB_SPEC` in `src/render/thumbSpec.js`: 176 u across, 7 u
ink), each centred on its own ink (drawn on a larger canvas, the ink's box found, the square cut
around it, 2× supersampled). Emotes are their clip seeked to `thumb` (else `poster`) over the
Pointer pose, ink included. A thumbnail whose ink would not fit fails the script. Each PNG carries
a hash of what it was drawn from (spec, facing and joints, or the clip, its moment and poses) in a
`tEXt` chunk: `npm run check:thumbs` fails on a missing or malformed file and warns on a stale or
orphan one, and `npm run thumbs -- --stale` redraws just those. After adding a pose or an emote,
run `npm run thumbs -- --stale` and commit the new PNGs.

`src/ui/thumbs.js` puts them in the buttons (`<img alt="">`: the button's label names it) at 64 px
(pose grid) and 48 px (emote rows); on the pressed (ink) button a 1 px light halo keeps the outline.
A file that fails to load is replaced by a pale outline of the brand's pointing hand.

### Capture: a pose from your own hand (src/capture/, src/ui/CapturePanel.js)

The prototype of docs/research/improvements/07-hand-tracking.md. The "Capture" panel section (above
"Edit pose") has **Use my camera**: `getUserMedia` (640×480, user-facing) on the click, then
`@mediapipe/tasks-vision` 1.1.1 `HandLandmarker` (VIDEO mode, one hand, presence ≥ 0.7, GPU delegate
with a CPU fallback) on every video frame (`requestVideoFrameCallback`), on the main thread. Nothing of
it loads before the click: the library is a lazy chunk, its WASM is served from the npm package through
Vite `?url` imports (`src/capture/mediapipeAssets.js`, hashed assets in a build, no CDN), and the model
(`hand_landmarker.task`, float16 v1, 7.8 MB) is fetched once from Google's model storage, or from
`VITE_HAND_MODEL_URL` when the build sets it (self-hosting). Frames never leave the page; the panel says
so. The camera stops on Stop, when the tab is hidden, with `ui=0`, and after 60 s without a hand.

Per frame: world landmarks (m) → camera frame `(x, −y, −z)` (`fromMediaPipe`) → a 1€ filter per
coordinate (`PointSmoother`: min cutoff 0.7 Hz, β 12) → `Retargeter.solve(points, { handedness, hint })`:
a weighted Horn fit of the wrist and knuckles (with ring/pinky cupping iterated) gives `root`; each bone,
parents first, takes the Euler swing to its measured segment, the finger MCPs and the thumb CMC twist
from the bend plane of the chain beyond (a straight chain keeps 0, the thumb a flex-based prior;
knuckle twist within ±10), near flex 90 spread − twist goes to spread, PIP/DIP/thumb IP are hinges, all
clamped to `JOINT_LIMITS`. Handedness: Auto (MediaPipe's label, which is the camera-true hand on unmirrored
frames since Tasks 0.10.5, switching after 10 frames ≥ 0.8) or the user's Right / Left; a left hand is mirrored in X and solved as a right
one, so it moves like a reflection, while a right hand is kept as the camera sees it. The preview (2 px
ink frame) is the mirrored video with the 21 landmarks, zoomed toward the hand ("Crop to hand").

While **Follow my hand** is on, the main model shows the result: the first frame through
`app.setPose(livePose)` (id `capture-live`, label "Live camera": the details, the editor), the next ones
straight to `poseController.setPose(…, { animate: false })` with no 'pose' event per frame; the editor's
unedited draft is kept on the latest frame (its inputs refreshed at 10 Hz while it is open). Choosing
another pose, or editing the live one, pauses following (the edit stays); switching it off or stopping
the camera leaves the last frame as a capture (id `capture`) for the editor. **Capture in 3** counts down over the preview, averages the filtered landmarks of the last
0.4 s, retargets once and sets the result (id `capture`, hotspot: the fingertip or knuckle farthest from
the wrist) with `app.setPose`, so it becomes the pose editor's base, opened, to tune and copy as JSON.
**Save to Mine** stores `editor.toPoseObject()` under a name (`src/capture/customPoses.js`: id
`mine-<slug>`, pack `mine`, localStorage `bb-hands:mine`, sanitised on load) and calls
`app.addPose?.(pose, { set: 'mine' })` (and `app.removePose?.(id, { set })` on delete) when the app has
those; the panel lists Mine with Show, Copy (pose-file JSON) and Delete, plus Copy all and Download .json.
Tests: `npm run check:capture` (exact round trip of random visible poses, the authored poses' landmark
error, size/place/mirror invariance, noise medians, the filter) and `scripts/capture-smoke.mjs` (fake
camera fed a skin-toned, outline-free render of the rig; `--preview` runs it on a build, `--image` on a
photo of your own).

### Control methods (src/control/, src/ui/ControlPanel.js)

Edit pose has a **Control** switch under Hotspot and Facing — `Joints · Shape · Tips · Blend`
(`settings.controlMethod`, URL `control=`, Joints by default) — following
`docs/research/improvements/08-control-methods.md`. The methods are side-by-side lenses on the one
editor draft, not modes: choosing one changes the panel controls and the main view's handles, never
an angle. Joints is today's editor (sliders, and the bones' rings); under the other methods the
joint sliders sit in a "Joint values" disclosure (`editor.jointsEl`, moved), still live.

```js
editor.setJoints({ index_mcp: [80, -13, 0], … }, { source: 'shape', edited: true, root: null });
// several joints (and the facing, with root) clamped where changed, one app.setPose(draft, { animate: false })
editor.onDraft((draft, source) => {});   // after every write: 'joints', 'facing', 'hotspot', 'load', or a method's source
```

Every method writes plain joint angles through `setJoints`, so the sliders, the "edited" badge, Copy
JSON and the per-pose unsaved drafts follow, and switching mid-edit loses nothing (switching writes
nothing; a method re-reads the draft when shown and on every `onDraft` from elsewhere). A gesture
writes **deltas from the grab**: D = D₀ + f(P) − f(P₀), so what a method's model cannot describe
(twists, odd spreads) is kept and a gesture moved back to its start gives D₀ bit for bit. While a
control is pressed the hand holds its place (`poseController.holdLayout()`), Escape cancels the
gesture (before the ragdoll's Escape), and with the ragdoll on every method is disabled.

- **Shape** (curl & spread: postural synergies; `fingerModel.js`, `ShapeControls.js`). Hand: Grasp
  (the whole hand toward a fist, `graspShape`), Fan (MCP spreads = fan × bind splay), Cup (ring and
  pinky metacarpals). Thumb: Oppose (in across the palm … out) and Bend (CMC, MCP, IP together;
  the CMC twist follows its flex). Curl per finger (MCP 90c + knuckle, PIP 98c, DIP from Tuck; past
  half a curl the spread is drawn to the fist's fan, the ring/pinky metacarpals cup); Tuck, Knuckle and
  Spread per finger in a disclosure. `fitShape()` reads them back from any pose (413 of the library's
  420 fingers within 10°, 405 within 5°; the worst, ASL 0's middle finger, 29° off: stylised
  fingerspelling shapes are approximations); a finger it misses by more than 5° is marked ≈. A
  gesture starts from the value its slider shows (snapped to the step), so returning there is exact.
- **Tips** (fingertip IK; `ik.js`, `TipHandles.js`, `TipsTool.js`). Five handles on the `<digit>_tip`
  markers in `app.overlayScene` (white, 2 px ink ring, glove halo; polish when hovered, focused or
  dragged; constant size on screen; picked before the bones' rings, the press never reaches orbit).
  Hovering shows the hand cursor pointing (context `tips`, priority 15) and a tooltip; a drag pinches
  (the `drag` context). A drag moves the tip in the view plane through the tip at the grab: one
  `solveTip` per frame (an app updater), warm-started from the last so the drag keeps its branch.
  The solver is damped least squares over a few angles per digit — a finger's MCP flex and spread
  and PIP flex, its DIP following the PIP at the grab's ratio (½ for a straight finger); the thumb's
  CMC flex, spread, twist, MCP and IP — with a forward-difference Jacobian through `HandSkeleton`'s
  own frames, JOINT_LIMITS as box limits (clamping loop), the residual's component along the view
  dropped (orthographic), and priors (MCP ≈ PIP, IP ≈ 1.33 MCP, twist ≈ −1.5 CMC flex, no
  hyperextension, least change) only in the task's null space. A front view of a straight finger is
  singular (a curl moves the tip along the view): the first solve of a drag also tries the pose curled
  a little and, when both reach, keeps the one that un-flexes least, so dragging a tip down the screen
  curls the finger. Missed targets try canonical starts; out of reach, the nearest pose and a readout.
  Keyboard: the panel's fingertip buttons, arrows 1 u (Shift 5 u), Page Up / Down in depth.
  ~0.015 ms of solving per pointer move; the frame stays dominated by skinning.
- **Blend** (`blend.js`, `BlendPad.js`). Four corner poses (selects with thumbnails; Splayed, Pointer,
  Fist, Pinched at first) mixed bilinearly in angle space by a puck (pointer, or arrows 2 %, Shift
  10 %), per-digit toggles of what it moves, and the facing (off at first: a weighted quaternion
  mix, applied as the rotation it makes, each angle wrapped into ±180°). The puck starts where the
  mix is nearest the draft, so a draft that is one of the corners reaches the other corners exactly.
