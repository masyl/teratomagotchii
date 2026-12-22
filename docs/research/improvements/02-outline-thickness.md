# 02 — Outline thickness: options and recommendation

Status: research, nothing implemented. Inputs: `docs/ARCHITECTURE.md`, `src/config.js`, `src/rig/spec.js`,
and the identity canvas (`Main`, `Poses`, `Wardrobe`, `Agents` `.dc.html`). Written against the
ToonOutlineRenderer contract (G-buffer edges → jump flood → ink where distance < stroke/2), not the stub.

## Summary and recommendation

1. **Keep u as the unit of truth.** World-scaled stroke (6 u on the 120 × 140 u grid, like SVG) stays the
   baseline. All thickness math goes through **one `resolveStroke()` function** with three modes: `world`
   (pure SVG), `screen` (constant CSS px, like SVG `non-scaling-stroke`), and `auto` (the default).
2. **`auto` = world at normal sizes, optical sizing below.** If H is the rendered height of the 140 u grid in
   CSS px, the stroke is multiplied by `1 + 0.42·ln(104/H)` (between ×1 and ×1.6) and floored at 1.5 CSS px. This curve
   matches the brand's own small icons: 9 u at about 30 px, 8 u at 47 px, 7 u at 75 px, and 6 u at 103 px or more.
3. **Named weights:** thin 4 · regular 6 · bold 8 · black 10 u. They multiply the stroke in every mode. The stroke
   stays **centred** (SVG parity) up to 8 u. Above that, extra width grows **outward**, so the 12 u pinky keeps some white.
4. **Outline and interior lines share one width** (brand parity). A thinner-interior ratio is allowed only as an
   automatic measure at small sizes (Phase 2), and interior lines are never thicker than the outline. The outline is never tapered.
5. **Exports** (cursor PNGs, sprite sheets) use a fixed px-per-u for the whole set (never fit-to-bbox). They resolve
   thickness in output px with the same function, supersample 8×, and put the hotspot on an integer pixel.
6. **Phase 0 belongs inside the renderer pass now in progress.** It needs the resolver, the JFA pass count derived from radius,
   sub-pixel seeds, a per-seed class+strength channel, an inner half-width ≥ 1 device px, and sRGB-space coverage. These
   are cheap to add now and would need a rewrite later.
7. **Why it matters:** pure 6 u is **1.37 px at a 32 px cursor**, too thin next to the 16 u fingers to read as the
   brand. Phase 1 (weights, modes, optical curve, preview strip, cursor export) fixes that.

---

## 1. What the brand already does (data, not opinion)

The canvas text says "Stroke is 6u with round joins, at every size". The canvas's own small renderings do not
follow that rule. Every number below comes from the identity files (grid height H = CSS px of 140 u).

| Where (file) | Rendered size | H (CSS px) | Stroke (u) | Stroke (CSS px) |
|---|---|---|---|---|
| Canonical hand (`Main`) | 260 × 303 | 303 | 6 | 13.0 |
| Pose library tiles (`Poses`) | 129 × 150 | 150 | 6 | 6.45 |
| Clicker on canvas (`Agents`) | 92 × 110 | 107 | 6 | 4.6 |
| Lookout / Mover on canvas (`Agents`) | 88 × 103 | 103 | 6 | 4.4 |
| Walker on progress bar (`Agents`) | 64 × 75 | 75 | **7** | 3.7 |
| Crew list (`Agents`) | 40 × 47 | 47 | **8** | 2.7 |
| Header mark, motion arcs on ink (`Agents`) | 38 × 32 (176 × 150 u box) | ≈30 | **9** | 1.9 |

The canvas also uses a weight hierarchy for things that are not the hand. These become tokens for overlays and props, not hand options:

| Element | Stroke (u) | Ratio to hand |
|---|---|---|
| Hand outline, motion arcs | 6 | 1 |
| Costume props: cuffs, hats, shoes, watch (`Wardrobe`) | 5 | 0.83 |
| Small props: plaster, hammer, antenna (`Wardrobe`) | 4 | 0.67 |
| Tap rings, ground dots, drag path (`Poses`, `Agents`) | 3–4 | 0.5–0.67 |
| Tiny details: watch hands, "ouch" crosses | 2–3.5 | 0.33–0.6 |
| Hat brims (round-capped bars) | 7 | 1.17 |

Two conclusions follow. (a) The brand already practises optical sizing: small hands get a heavier stroke in u.
(b) Interior lines inside the hand path (the finger separations, e.g. `L46,70 L46,26`) are doubled-back segments of
the same path. They are the **same 6 u** as the silhouette and end in a **full-width round end** (round join on a 180° reversal).

## 2. Scaling modes

What a regular (6 u) stroke becomes at each size (CSS px; `auto` = optical curve + 1.5 px floor):

| H (CSS px) | Use | `world` 6 u | `screen` 2 px | `world` + clamp [2 px, ∞) | **`auto` (optical)** | Brand |
|---|---|---|---|---|---|---|
| 24 | small cursor | 1.03 | 2.0 | 2.0 | **1.65** (9.6 u) | — |
| 32 | standard cursor | 1.37 | 2.0 | 2.0 | **2.05** (9.0 u) | ≈1.9 (9 u @ 30) |
| 48 | crew list, agents | 2.06 | 2.0 | 2.06 | **2.73** (7.9 u) | 2.7 (8 u @ 47) |
| 64 | large cursor | 2.74 | 2.0 | 2.74 | **3.30** (7.2 u) | 3.7 (7 u @ 75) |
| 96 | canvas agents | 4.11 | 2.0 | 4.11 | **4.25** (6.2 u) | 4.4 (6 u @ 103) |
| 128 | pose tiles | 5.49 | 2.0 | 5.49 | **5.49** (6 u) | 6.45 (6 u @ 150) |
| 622 | stage default (800 px, zoom 1) | 26.7 | 2.0 | 26.7 | **26.7** (6 u) | 13 (6 u @ 303) |

| Mode | Definition | Pros | Cons | Brand fit | Use |
|---|---|---|---|---|---|
| `world` | `w_dev = w_u · k` (k = device px per u) | Exact SVG parity. Zooms like the identity canvas. Simplest. Current contract. | Thin and fragile below about 64 px. 1 px at 24 px. | Literal reading of "6 u at every size" | Marketing renders, the editor at normal sizes, SVG comparison |
| `screen` | `w_dev = px · dpr · weightFactor`, zoom-independent | Predictable for UI. Same as SVG [`vector-effect: non-scaling-stroke`](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/vector-effect) and Lucide [`absoluteStrokeWidth`](https://lucide.dev/guide/react/basics/stroke-width). | Thins out relative to the 16 u fingers as the hand grows (0.45 u at stage size). Proportions drift. | Off-brand at large sizes | Inspection at high zoom, UIs that pin a px weight |
| `world` + clamp | `clamp(w_u·k, min, max)` | One extra line of code. Fixes the tiny end. | Kink at the clamp point. Mid sizes (48–96 px) stay lighter than the brand's own icons. | Partial | Fallback if the optical curve is rejected |
| **`auto`** (recommended default) | `clamp(w_u · opt(H) · k, min, max)` | Identical to `world` at H ≥ 104 px (the whole stage range at zoom ≥ 0.4). Reproduces the brand's small-icon weights. Continuous, so no pop while zooming. | One curve to own and tune | Matches what the canvas actually does | Default everywhere, cursor mode, exports |

`opt(H) = clamp(1 + 0.42·ln(104 / H), 1, 1.6)`. Fit check against the brand points above: H 30 → 9.1 u (brand 9), 47 → 8.0 u
(8), 75 → 6.8 u (7), 103 → 6.0 u (6). The minimum is 1.5 CSS px, so it never goes under 3 device px at 2×. There is no
maximum by default: zooming in stays SVG-like.

## 3. Optical sizing: how icon systems do it, and what we take

| System | Mechanism | What we take |
|---|---|---|
| Material Symbols ([docs](https://developers.google.com/fonts/docs/material_symbols)) | Variable axes: weight 100–700, grade (fine thickness without changing size; low grade "to reduce glare" for light icons on dark, positive grade to emphasise), **optical size 20–48 dp**: "automatically adjust the stroke weight when you increase or decrease the symbol size". | An automatic size→weight curve kept separate from the user's weight choice. Grade does not need its own control here: a 0.5 u step of the numeric weight does the same job. On dark backgrounds, consider a small auto bump (open question 6). |
| SF Symbols ([HIG](https://developer.apple.com/design/human-interface-guidelines/sf-symbols), [WWDC20 notes](https://wwdcnotes.com/notes/wwdc20/10207)) | 9 weights (ultralight → black) matched to SF font weights, plus 3 scales (small/medium/large, about −20 % / +30 %) relative to cap height. | **Weight and size are separate axes.** Named weights stay a style choice. Size handling is automatic. |
| Lucide ([stroke width](https://lucide.dev/guide/react/basics/stroke-width)) | 2 px stroke on a 24 grid. Scales with size by default. `absoluteStrokeWidth` keeps it constant in px. | This is exactly our `world` vs `screen` toggle. |
| Heroicons ([npm](https://www.npmjs.com/package/heroicons)) | 24 px outline (1.5 stroke). The 20 px "mini" and 16 px "micro" sets are **solid** re-drawings. | At the smallest sizes, systems simplify rather than just thicken. Our version of that is the interior ratio and outward bias (Phase 2). |
| Type design (opsz) | Small optical sizes get heavier strokes, open counters, and looser spacing. | "Counters" = the white inside fingers. Keep them open at small sizes by biasing the stroke outward (§6). |

Small-size levers, in the order to try them:

| Lever | Effect at H = 32 (index finger 15 u = 3.4 px wide) | Phase |
|---|---|---|
| Optical weight (`auto`) | Outline 2.05 px instead of 1.37 px | 1 |
| Supersampled render (4–8×) | Stable edges and true coverage AA. Without it, the edge pass sees 2–3 px fingers and drops or doubles lines | 1 |
| Outward bias at small H | White inside the index goes from 1.4 px (centred) to ≈ 2.4 px (inner half pinned to 1 device px) | 2 |
| Interior ratio < 1 | Curled-finger lines 1.4 px vs 2.05 px outline, so a fist does not fill with ink | 2 |
| Drop crease-class lines below a size | Removes the weakest interior lines first | 2 |

## 4. Named weights

Weights set the base `strokeWidth` (u) and act as a factor (`w_u / 6`) in `screen` mode. In the table, "white" is what remains
of a finger with a **centred** stroke at the reference size (fingers are 12–16 u wide, from `spec.js`).

| Name | u | Factor | White in index (15 u) | White in pinky tip (12 u) | Brand precedent | Alignment |
|---|---|---|---|---|---|---|
| thin | 4 | 0.67 | 11 u | 8 u | small props | centred |
| **regular** | **6** | 1 | 9 u | 6 u | the hand, everywhere | centred |
| bold | 8 | 1.33 | 7 u | 4 u | crew-list hands (40 px) | centred |
| black | 10 | 1.67 | 7 u (outer bias) | 4 u (outer bias) | header arcs 9 u (30 px) | inner half capped at 4 u, the rest outward |

Numeric u (2–12, step 0.5) stays available. Light 5 / medium 7 are reachable numerically and need no names.
Prop and overlay weights (5 / 4 / 3 u) are **separate tokens** for later wardrobe and overlay work, not hand weights.
They should scale with the hand weight: props = 0.83×, small props = 0.67×, rings = 0.5×. Since they come out of the same resolver, a
bold hand gets bold props.

## 5. Outline vs interior widths

Interior = every edge that is not adjacent to background: overlap (curled finger over palm, thumb across fingers),
contact (touching fingers), and strong creases. The edge pass already tells these apart (ARCHITECTURE: silhouette, depth
discontinuity, part-id change with a real break, crease).

| Option | Look | Brand rule "one outline, always closed" | Risk | Verdict |
|---|---|---|---|---|
| Same width (ratio 1) | Exactly the SVGs: doubled-back 6 u lines | Fits. Also fits "adjacent fingers share one stroke" | Small sizes fill with ink | **Default** |
| Fixed thinner interior (e.g. 0.6) | Many icon sets do this; reads as "illustration" | The outline stays closed and dominant. It breaks ARCHITECTURE's "uniform width" | **Classification flip**: touching fingers (interior, thin) vs fingers 1–3 u apart (two outline seeds over a background gap, thick) change weight when a gap opens, so lines pop during transitions | Not as a style |
| Auto ratio by size: 1 at H ≥ 64, linear to 0.6 at H = 24 | Brand at normal sizes, legible fists at cursor sizes | Fits | Same flip risk, so it needs the gap-seam test (R12) | **Phase 2** |
| Interior heavier than outline | — | Breaks "outline reads first" | — | Never |

Invariants: `interior ≤ outline`, and interior ≥ 1 CSS px. When fingers nearly touch, the centred stroke closes gaps narrower than its
width on its own, which gives "never a double line or a gap" for free at ratio 1.

## 6. Stroke alignment (inner / centre / outer)

SVG strokes are centred on the path. The brand's 16 u finger "bars" are path geometry, and the 3D finger radii (7.8 u → 15.6 u)
were matched to that. A [`stroke-alignment`](https://w3c.github.io/svgwg/specs/strokes/) property (inner/outer) exists only
as an SVG Strokes draft and is not implemented in browsers. Figma and Illustrator offer inside/outside strokes.

| Alignment | Pros | Cons | Use |
|---|---|---|---|
| **Centre** | SVG parity. Interior lines and outline behave the same | Heavy weights eat the white (black 10 u leaves 2 u in the pinky) | Default up to 8 u |
| Outer | White fill preserved at any weight. Better counters at tiny sizes | Hand reads bigger by w/2 per side. Only meaningful for the outline (interior lines have no outside) | Above 8 u, and as a small-size bias |
| Inner | Silhouette size unchanged | Eats the fill even more | No |
| **`auto`**: inner half = `min(w/2, 4 u, max(1 device px, …))`, outer = `w − inner` | Centre ≤ 8 u. Black grows outward. At small H the inner half shrinks toward 1 device px | One more rule | **Recommended** (Phase 2; Phase 1 ships centre plus the 4 u cap) |

Renderer cost is near zero. The composite knows whether a pixel is inside the hand (G-buffer part id ≥ 0), so it compares
the distance against `inner` or `outer`. **Hotspot:** markers sit on the surface, which is the path (stroke centre). The visual ink
tip is `outer` beyond it (1 px at a 32 px cursor). Live cursor mode keeps the surface. Exports offer `hotspotAnchor: surface | ink` (open question 5).

## 7. Line ends and taper

| Option | How | Brand fit | Verdict |
|---|---|---|---|
| Full-width round end | Distance to the last seed is a round cap automatically | Exact SVG behaviour (round join on reversal) | **Default** |
| Strength ramp (short taper) | Width × `smoothstep(strength)` over the last ≈ 1 stroke width. Strength = how far past the edge threshold (depth jump, normal angle) | Off-brand if visible. Its real value is **anti-flicker**: interior lines fade instead of popping as an overlap turns into a crease | Lab. Allowed for crease-class lines only, with a short ramp |
| Along-stroke taper (Freestyle-style [thickness modifiers](https://docs.blender.org/api/4.3/bpy.types.LineStyleThicknessModifier_Calligraphy.html): along stroke, calligraphy, distance from camera) | Needs edges chained into polylines (vectorisation). A screen-space JFA cannot do it | Off-brand ("uniform width") | No |
| Taper on the outline | — | Breaks "one outline, always closed" visually | Never |

## 8. Consistency across poses, facings, and transitions

| Situation | What happens | Rule |
|---|---|---|
| Facing changes (back → side) | Orthographic, so px per u is constant and the stroke stays constant. The silhouette shrinks (bind box 81 × 120 u; side view about 23 u deep), so ink/area rises and side views read heavier | **Accept.** The brand's Thumb and Crawl icons have different footprints and the same 6 u. Do not compensate by area: that would make transitions "breathe" and break "same hand" |
| Pose transitions (PoseController slerp) | Zoom does not change, so the stroke does not change | Stroke must never depend on the posed bbox |
| Centring / fit framing | If a future "fit pose to frame" zooms per pose, px/u varies per pose and so does the weight | Framing for icons uses a **fixed u-frame** (140 u). Fit-to-bbox is allowed only with `screen` mode |
| Depth | Orthographic, so no perspective thinning | No depth-based width (common NPR technique, off-brand here) |
| Interior lines appearing and disappearing | Threshold toggles pop | Hysteresis in the edge pass, optional strength ramp (§7) |
| Weight animation (emotes) | Weight is a uniform and can be tweened | Do not pulse the hand's own weight. Use overlays (tap rings, arcs), which share the resolver |

## 9. DPR and antialiasing

| Topic | Requirement |
|---|---|
| Units | Resolve in device px = CSS px × **renderer** pixel ratio. `main.js` caps it at 2, so do not use `window.devicePixelRatio`. Recompute on `setSize` (moving between monitors) |
| Fractional DPR (1.25, 1.5) | No snapping in the live view. AA handles fractional widths |
| Coverage | `cov = clamp(halfWidth − d + 0.5, 0, 1)`, with d the Euclidean distance in device px. That is a 1-device-px box filter, correct for any width |
| Sub-pixel seeds | Place each seed at the boundary midpoint between the inside and outside pixel, not at a pixel centre. Otherwise a centred stroke is biased by 0.5 px, which is 25 % of a 2 px cursor stroke |
| MSAA | `antialias: true` only affects the canvas. The float G-buffer is aliased and cannot be meaningfully MSAA-resolved (averaged depth/normals). The stroke hides the aliased fill edge **only if the inner half ≥ 1 device px**, so that is a hard floor |
| Blend space | Browsers blend SVG in sRGB (`color-interpolation` defaults to [sRGB](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/color-interpolation)). Mixing ink in linear light makes AA edges look lighter, so the line looks thinner than the reference SVG. Mix coverage in output-encoded (sRGB) space |
| Small live hands | When the hand's screen box is under ≈ 256 device px (cursor mode), render G-buffer → JFA at 4× and box-downsample. That costs little at that size |
| Precision and formats | A three.js JFA outline demo failed on mobile with full-float targets, and switching to `HalfFloatType` helped ([three.js forum](https://discourse.threejs.org/t/outline-post-process/61911)). Use half-float targets that store the **offset to the seed** (RG16F, with ≤ 0.125 px steps for \|offset\| ≤ 256 px), not absolute coordinates, which half-float can only hold to 2 px steps above 2048. Use highp in JFA shaders |

## 10. Mapping onto the jump-flood renderer

The JFA ([Rong & Tan 2006](https://www.comp.nus.edu.sg/~tants/softShadow/p173-rong.pdf), [overview](https://en.wikipedia.org/wiki/Jump_flooding_algorithm);
outline use popularised by [Golus, "The Quest for Very Wide Outlines"](https://bgolus.medium.com/the-quest-for-very-wide-outlines-ba82ed442cd9))
needs steps `2^(m−1) … 1` to reach `2^m − 1` px. **Passes = ⌈log₂(R + 1)⌉ + 1**. The +1 is a step-1 pass first ("1+JFA"):
same cost as JFA+1, error about as low as JFA+2 (per the overview). R = largest half-width on any side + 1 px AA.
three.js's stock OutlinePass hard-codes `MAX_RADIUS = 4` ([forum](https://discourse.threejs.org/t/outline-post-process/61911)).
With JFA, the cost grows only with the log of the width.

| Scenario | device px/u | Stroke (device px) | R | Passes |
|---|---|---|---|---|
| Cursor 32 px @2×, `auto` | 0.46 | 4.1 | 3.1 | 4 |
| Agent 64 px @2×, `auto` | 0.91 | 6.6 | 4.3 | 4 |
| Export 32 px, 8× supersampled | 1.83 | 16.4 | 9.2 | 5 |
| Stage 800 px @1× | 4.44 | 26.7 | 14.3 | 5 |
| Stage 800 px @2× | 8.89 | 53.3 | 27.7 | 6 |
| Stage @2×, zoom 6 (max) | 53.3 | 320 | 161 | 9 |
| 4K full screen @2×, zoom 6 | 72.0 | 432 | 217 | 9 |

Each pass is one draw with 9 taps of an RG16F texture. Cost per option:

| Option | Renderer change | Extra cost |
|---|---|---|
| Modes, weights, optical curve, clamps | `resolveStroke()` feeds the composite threshold and the pass count | None. Passes follow R, so thin strokes get cheaper |
| Alignment (centre/outer/auto) | Composite picks inner or outer half-width from the inside mask | One mask tap |
| Interior ratio ≠ 1 | **Two fields**: outline seeds and interior seeds, coverage = max. A single field with per-seed widths is wrong at junctions (Voronoi ≠ union of discs, so a thin line notches the thick one) | About 2× JFA. The interior field has smaller R, often one pass fewer |
| Taper / strength ramp | Per-seed strength read at the nearest seed position | One tap. Fine within a class, where neighbouring widths are similar |
| Gap-seam test (R12) | Edge pass marches up to w px through background along the edge normal. If it hits the hand, the seed is interior class | Edge pass only |
| Scissor | Limit JFA and composite to the hand's projected box + R (`rig.computeWorldBox` → screen) | Saves about 3× at the default view (the hand covers about 34 % of the canvas) |
| Half-res JFA when R > 64 px | Seeds keep full-res sub-pixel offsets. Errors fall near the medial axis, not on the stroke edge | Saves 4× at high zoom. Lab |
| Hard cap | R ≤ 256 device px (10 passes) | Never reached within `maxZoom` 6 |

## 11. Exports (cursor PNGs, sprite sheets)

| Rule | Why |
|---|---|
| **Fixed scale per set**: px/u = size / 140 u (frame 144 u with stroke margin) for every pose. Never fit-to-bbox. Poses that overflow are flagged, not rescaled | Same stroke and same hand size across the set. A fist must not get a fatter line than the open hand |
| Thickness = `resolveStroke({mode: 'auto', H: output grid height})` in **output** px | A 32 px export looks like live cursor mode at 32 px |
| Supersample 8× (≤ 64 px) or 4× (larger), box-downsample in sRGB | Coverage AA like browser SVG, stable seeds, no shimmer between frames |
| Hotspot snapped to an integer pixel: translate the hand by the sub-pixel residual before rendering | CSS cursor hotspots are integer image pixels from the top-left, clamped to the image ([MDN cursor](https://developer.mozilla.org/en-US/docs/Web/CSS/cursor)) |
| Sizes: 24, 32, 48, 64 CSS px at 1× and 2× (max 128 device px) | Browsers cap cursor images at 128 × 128 and recommend 32 × 32 ([MDN cursor](https://developer.mozilla.org/en-US/docs/Web/CSS/cursor)) |
| 2× delivery: `image-set()` in `cursor`, with a 1× fallback. **Verify per browser.** Chromium/WebKit added `-webkit-image-set` cursors ([WebKit](https://lists.webkit.org/pipermail/webkit-dev/2012-October/022549.html)), Chromium rasterises SVG cursors at DPR ([CL](https://codereview.chromium.org/105363002/)), and general `image-set()` support is in [caniuse](https://caniuse.com/css-image-set) (it says nothing about cursors) | HiDPI cursor support is uneven |
| Sprite sheets (emotes, agent loops): resolve the stroke **once per sheet**, fixed camera, integer-pixel hand origin per frame | Weight must not change between frames |
| Transparent PNG: premultiplied coverage. GIF: matte onto the target background (1-bit alpha) | The outer AA edge needs alpha |
| `world` override for print/marketing (exact 6 u at large sizes) | SVG parity on request |

## 12. Settings, URL params, UI

Thickness is a **render style**, not pose data. Keep it out of pose JSON and the pose editor export, and share a `style` object with the colour work (doc 01).

| Setting (`DEFAULT_SETTINGS`) | Default | URL param | Notes |
|---|---|---|---|
| `strokeWidth` (u) | 6 | `stroke` (exists) | Base weight. `weight=` names write this |
| — | — | `weight` = thin/regular/bold/black | Alias: 4/6/8/10 u |
| `strokeMode` | `'auto'` | `strokeMode` = world/screen/auto | |
| `strokePx` (CSS px) | 2 | `strokePx` | `screen` mode base, × weight factor |
| `strokeMinPx` / `strokeMaxPx` (CSS px) | 1.5 / 0 (off) | `strokeMin`, `strokeMax` | `auto` only. `world` stays pure SVG |
| `strokeOptical` | true | `optical=0` | Turns `auto` into a clamp-only hybrid |
| `strokeAlign` | `'auto'` | `align` = center/outer/auto | Phase 1: centre + 4 u inner cap |
| `strokeInterior` | `'auto'` | `interior` = 0.5–1 or auto | Phase 2. Phase 1 is fixed at 1 |
| `strokeTaper` | 0 | `taper` (0–1) | Lab |

Panel, "Outline" section:

- **Weight:** segmented Thin / Regular / Bold / Black + slider 2–12 u (step 0.5), with a live readout `6.0 u · 26.7 px · 6 passes`.
- **Scale:** segmented World / Screen / Auto. Screen shows a px slider (1–6). Auto shows min/max px under "Advanced".
- **Size preview strip** (Phase 1): the current pose rendered at 24 / 32 / 48 / 64 px, each labelled with its resolved px. This is the tool for tuning `opt(H)`.
- **Advanced** (Phase 2+): Align (Centre / Auto / Outer), Interior (50–100 % + "auto at small sizes"), Taper (lab).
- Keyboard: `[` / `]` step the weight by 0.5 u.

## 13. Rig and renderer requirements

| # | Requirement | Phase |
|---|---|---|
| R1 | `src/render/stroke.js`: pure `resolveStroke({settings, kDevPerU, dpr}) → {H, outlineIn, outlineOut, interior, R, passes}`, shared by the renderer, exports, 2D overlays (arcs, rings, ground lines), and the UI readout | 0 |
| R2 | JFA pass count from R (1+JFA), recomputed on resize, zoom, or setting change. R capped at 256 device px | 0 |
| R3 | Sub-pixel seeds at boundary midpoints. JFA stores the offset to the seed in RG16F. highp shaders | 0 |
| R4 | Edge pass writes per seed: **class** (outline = one side is background; interior: overlap / contact / crease; reserve ids for prop outline / prop detail) and **strength** 0–1 | 0 |
| R5 | Inside mask (part id ≥ 0) available to the composite | 0 |
| R6 | Composite: `cov = clamp(half − d + 0.5, 0, 1)`, half chosen by side and class, ink mixed in sRGB space | 0 |
| R7 | Inner half-width ≥ 1 device px, always | 0 |
| R8 | Scissor JFA and composite to the hand box + R | 1 |
| R9 | Internal supersample factor (auto 4× when the hand box < 256 device px; 8× for exports) | 1 |
| R10 | Never derive the stroke from the posed bbox or depth. Orthographic u→px only | 0 |
| R11 | Two JFA fields (outline, interior) when interior ≠ outline width. Single field otherwise | 2 |
| R12 | Gap-seam test: outline seeds facing a background gap narrower than w are classed interior (no weight pop when fingers touch or separate) | 2 |
| R13 | Edge hysteresis for overlap and crease thresholds (temporal stability) | 1 |
| Rig | No change needed. Thickness assumptions rely on `spec.js` finger widths (12–16 u); the 4 u inner cap is derived from the pinky tip radius 6 u. Changing finger radii means revisiting the cap | — |

## 14. Phased plan

Effort: S ≤ 1 day, M ≈ 2–4 days, L ≥ 1 week (one person, estimates).

| Phase | Ships | Why this order | Effort | Exit criteria |
|---|---|---|---|---|
| **0 — inside the current renderer pass** | R1–R7, R10. `world` behaviour unchanged (6 u, SVG-like) | Costs little while the renderer is being written. Sub-pixel seeds, class channel, and offset storage are hard to retrofit | S | A shot-script "stroke ruler" (scanline across the middle finger in the rest pose) measures stroke = expected ± 0.5 device px at 1×/2× and 3 zooms. The pass count varies with zoom |
| **1 — weights, modes, optical** | `strokeMode` world/screen/auto (default auto), `opt(H)` curve, min/max clamps, named weights, centre + 4 u inner cap, URL params, panel controls, size preview strip, R8, R9, R13. `scripts/export-cursors.mjs` (fixed scale, 8× SS, integer hotspot, 1×/2× PNG + CSS snippet) | Cursors and agents are the product, and 24–64 px is where the hand fails today. One JFA field. No change at stage sizes | M | All 8 poses legible at 32 px in a contact sheet. Exported 47 px pointer matches the brand crew icon weight (8 u) by eye |
| **2 — small-size legibility** | Interior auto ratio + R11 + R12, `strokeAlign: auto` with outward bias at small H, crease-line drop below about 32 px | Needs a second field, per-pose visual QA, and the brand decisions (Q2, Q3) | M | Fist / pinched / horns read at 24 and 32 px. No weight pop in transitions where fingers touch |
| **3 — lab** | Strength ramp on crease lines, half-res JFA for R > 64, dark-background weight bump, vector (SVG) export study | Off-brand or optimisation only | M–L | Opt-in flags only |

## 15. Open questions

1. **"6 u at every size" vs the Agents mockup (7–8–9 u at small sizes):** is optical sizing endorsed? This decides whether the default is `auto` or `world`. ARCHITECTURE's "same width at every size" line would then be updated.
2. **Thinner interior lines at cursor sizes** (ratio down to 0.6 at 24 px): acceptable, or keep uniform and drop interior lines instead?
3. **Black weight growing outward:** the silhouette grows by 6 u per side (vs 3 u at regular, 5 u for a centred black). Is that acceptable, or should black be dropped (bold 8 u as the max)?
4. **Cursor set:** which sizes (24/32/48/64?), which DPRs, which formats (PNG + CSS, `.cur` for Windows)? Is the hand the OS-level cursor, or only the in-app cursor mode?
5. **Hotspot vs ink:** in exports, does the click point sit on the surface (stroke centre, current markers) or on the outermost ink pixel of the tip? Note the SVG pink dot sits at the tip-cap centre (52, 22), 8 u below the path top, which neither 3D marker option matches.
6. **Dark backgrounds** (cobalt, ink header): add an automatic +0.5 u, in the spirit of Material's grade, to offset the white glove's irradiation? The colour doc (01) owns ink-on-dark choices.
7. **High zoom:** should `auto` get a default max (e.g. 48 CSS px) for the inspection view, or stay pure SVG?
