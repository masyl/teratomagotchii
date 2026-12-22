# 01 · Color options: surface (glove fill) and outline (stroke)

## Summary and recommendation

- **The brand rule, applied to the code:** the fill is the costume and is set per hand. The outline color is set once per surface (the background or theme) and is ink unless ink fails. In the renderer that means fill and shade are **material uniforms on each rig**, and ink is **one uniform in the composite pass**. No costume or part ever changes the outline.
- **Ship first (Phase 1):** tokens, 9 presets, fill, outline and background pickers, an **auto outline** that stays ink almost everywhere, a **shade derived from the fill** (darker and cooler in OKLCH, never grey), URL params and localStorage. This adds 3 uniforms and one pure `resolveAppearance()` function, and needs nothing from the rig.
- **Ask the parallel render pass now (Phase 0):** an unlit toon material whose lit pixels are *exactly* the token hex, an `uInk` uniform in the composite, `NoToneMapping`, and sRGB conversion applied only once. The current stub (Lambert, lights summing above 1) already clips cobalt to `#3D5AFF`, and its shading is a plain multiply-darken.
- **Then (Phase 2):** a 6-entry per-part LUT read from the existing `partId` (look it up in the vertex stage and interpolate the *color*, not the id). It enables finger highlights for teaching and sign language, skin tones tied to emoji modifiers, and a ringed hotspot marker.
- **Later (Phase 3):** sub-part regions (nail polish, cuff band, crisp finger-root boundaries) worked out per fragment from a static `restPosition` attribute.
- **Accessibility facts that drive the design:** ink on any palette fill is ≥ 3.5:1, so ink can stay the default. The polish hotspot dot alone reaches 3:1 only on white, so it needs a ring. Tangerine/polish and blush/peach are **not** colour-blind-safe pairs. The darkest skin tone gets 2.7:1 interior lines with ink. Accept that and document it; do not lighten the tone and do not flip its outline.

---

## 1. What the brand canvas already says about color

| Rule / evidence | Source (identity canvas) | Consequence here |
|---|---|---|
| "White by default. The fill is the costume: color it, glove it, dress it." | Main, `fill` row | Fill is a free, per-hand choice. White is the default. |
| Costumes "never cut it open or replace it" (the outline) | Wardrobe header | Per-part colors and props never change the outline's path or color. Nails are fill-only, with no stroke. |
| Night shift = **cobalt fill, ink outline** on peach `#FFD9BF`. White glove = white fill + **polish nail tip** (no stroke) + cuff, on cobalt. Ouch = white on blush `#FFD3E5` | Wardrobe cards | Night shift and White glove become presets. The nail is an unstroked fill region on the pointing tip. |
| Crew fills: Helper/Clicker/Tidy white, Scout cobalt, Mover tangerine, Lookout blush `#FFD3E5`, **all with ink outlines** | Agents crew list + stage | Agent identity comes from the fill. The outline stays ink across every fill. |
| Header mark on ink `#16141C`: **white fill + white stroke** (a knockout silhouette, 38 px) | Agents header | White outline = a dark-surface, small-size mode ("knockout"), not the general dark mode. |
| Mark panel `accent` options: cobalt, tangerine, **ink**, polish, each with a white glove + ink outline | Main `data-props` | On an ink background, an ink outline is legitimate: the white fill carries the silhouette. |
| Hotspot = small **polish** dot. Tap = **cobalt** rings around the tip | Main grid, Poses "Tap", Agents Clicker | Two accent roles: polish = *where* (hotspot), cobalt = *action* (contact rings). |
| Deep text variants beside the accents: `#2C44D6`, `#B34A00`, `#A3245E`, `#1F7A3D` | Agents status labels | These are ready-made "deep" tokens for a soft tinted outline (§4). |

---

## 2. Tokens

Proposed `src/theme/tokens.js`, which replaces and extends `PALETTE` in `config.js`. All values except **sky** come from the canvas.

| Group | Token | Hex | Role |
|---|---|---|---|
| Core | `glove` | `#FFFFFF` | Default fill |
| | `ink` | `#16141C` | Outline, text |
| | `cobalt` | `#3D5AFE` | Accent / action, fill (Scout, Night shift), background |
| | `tangerine` | `#FF7A1A` | Accent, fill (Mover) |
| | `polish` | `#FF4F9A` | Hotspot, nails |
| | `desk` | `#E9ECF2` | Default background |
| Tints (pale fills / backgrounds) | `blush` | `#FFD3E5` | Lookout fill, Ouch background |
| | `peach` | `#FFD9BF` | Night shift background |
| | `wash` | `#FFF1E6` | Highlighted row (UI only) |
| | `workspace` | `#F6F7FA` | Agents stage background |
| | **`sky` (proposed)** | **`#D5E1FF`** | The missing cobalt tint. Computed at the blush/peach lightness and chroma (OKLCH L 0.91, C 0.055, hue of cobalt). Needs designer sign-off. |
| Deep (text-safe) | `cobalt-deep` | `#2C44D6` | Soft outline for sky/white |
| | `tangerine-deep` | `#B34A00` | Soft outline for peach |
| | `polish-deep` | `#A3245E` | Soft outline for blush, dark nail polish |
| | `ok` | `#1F7A3D` | Status only (not a hand color) |
| Neutrals | `slate-700` / `slate-600` | `#3C3F4C` / `#565A6B` | UI text |
| | `grey-400 … grey-150` | `#9AA0B2` `#B7BCCB` `#C9CEDA` `#D5D9E3` | UI rules, props (hammer `#9AA0B2`) |
| Props | `bandage` | `#F4C9A3` | Ouch bandage |
| Skin (§3.2) | `tone-1 … tone-5`, `emoji-yellow` | see §3.2 | Bare-hand fills tied to emoji modifiers |

Semantic tokens, resolved per scene and per hand: `hand.fill`, `hand.shade` (derived), `hand.nail`, `hand.parts[6]`, `scene.ink`, `scene.bg`, `scene.floorShadow` (derived), `accent.hotspot` (polish), `accent.action` (cobalt).

---

## 3. Fill (surface) options

### 3.1 Palette fills

Figures are WCAG 2 contrast ratios, computed from the hex values (script method in §12).

| Fill | Hex | vs ink outline | Best backgrounds | Avoid on | Notes |
|---|---|---|---|---|---|
| glove | `#FFFFFF` | 18.2 | desk, cobalt, blush, peach, ink | white (costume vanishes; the outline still carries the shape) | Default |
| cobalt | `#3D5AFE` | **3.6** | peach, desk, white, workspace | cobalt | Lowest-contrast palette fill. The shade floor applies (§3.3). |
| tangerine | `#FF7A1A` | 7.0 | desk, white, ink | polish, tangerine | Mover |
| polish | `#FF4F9A` | 5.9 | desk, white, ink | tangerine, cobalt (protan: 1.0:1) | It collides with the polish hotspot and nails, so they need the ring (§6) |
| blush | `#FFD3E5` | 13.6 | white, workspace, cobalt | peach (ΔE 5.8, tritan 1.0) | Lookout |
| peach | `#FFD9BF` | 13.8 | white, cobalt | blush | |
| sky *(proposed)* | `#D5E1FF` | 13.9 | white, desk | cobalt-tint backgrounds | |
| ink | `#16141C` | 1.0 → **needs a white outline** | cobalt, desk, ink ("inverse") | — | Only valid with outline = white (auto enforces this) |

A fill does not need contrast against the background, because the ink outline carries the silhouette (white glove on desk is only 1.2:1, which is the brand look). The real risk is the *costume* disappearing when fill ≈ background, so the UI greys out same-family fill/background pairs.

### 3.2 Skin tones vs glove colors

The brand's hands are **gloves** (characters), and emoji are **bare hands** (people). Keep both, but separate them: skin tones form their own fill family and are opt-in. They are driven mainly by the Emoji collection.

- Unicode defines five modifiers based on the Fitzpatrick scale: U+1F3FB (type 1–2) … U+1F3FF (type 6). "The exact shades may vary between implementations", and a human emoji with no modifier "should use a generic, *non-realistic* skin tone, such as RGB #FFCC22" ([UTS #51 §2.4](https://www.unicode.org/reports/tr51/#Diversity)).
- Recommended starting values: **Twemoji's flat tones**, read from its SVGs ([jdecked/twemoji 1f44b-1f3fb … 1f3ff](https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f44b-1f3fd.svg)). Twemoji is flat and outline-free, which is the style closest to ours. Each of its tones ships with its own shadow tone, which lets us check the derived shade (§3.3).

| Token | Modifier | Fill | Our derived shade | Twemoji's shade | vs ink | vs desk |
|---|---|---|---|---|---|---|
| `emoji-yellow` | none (emoji parity) | `#FFCC22` (Unicode example) | `#E3A60C` | `#EF9645` (their yellow `#FFDC5D`) | 12.1 | 1.3 |
| `tone-1` | U+1F3FB 🏻 | `#F7DECE` | `#D9B8A8` | `#E0AA94` | 14.2 | 1.1 |
| `tone-2` | U+1F3FC 🏼 | `#F3D2A2` | `#D9AC7A` | `#D2A077` | 12.6 | 1.2 |
| `tone-3` | U+1F3FD 🏽 | `#D4AB88` | `#BE8A69` | `#B78B60` | 8.7 | 1.8 |
| `tone-4` | U+1F3FE 🏾 | `#AF7E57` | `#9F633E` | `#90603E` | 5.2 | 3.0 |
| `tone-5` | U+1F3FF 🏿 | `#7C533E` | `#824F3D`* | `#583529` | **2.7** | 5.6 |

\* The shade floor (§3.3) stops `tone-5` from getting darker. Its shading becomes a hue/chroma shift only, so the darkest hand renders nearly flat.

Decisions:
- **Do not lighten tone-5 to reach 3:1, and do not give it a different outline.** Either change would single out the darkest skin. Its silhouette is 5.6:1 on desk, and only the interior lines (ink on brown) sit at 2.7:1. List this as a known limitation (§8).
- The brand default for the Emoji collection is **glove white**. A modifier in the source emoji (👋🏽) maps to `tone-N`, and `emoji-yellow` is an explicit "emoji parity" preset.
- A lighter palm side (real hands have lighter palms) is a Phase 3 option (§5.3). It is off by default because emoji sets do not do it.

### 3.3 Shading must follow the fill (shadow = darker and cooler fill, never grey)

The architecture asks for "faint, cool, soft shadow tones … nothing grey". With a colored fill, a fixed cool tint or a Lambert multiply produces grey or muddy shadows. The stub shows this: cobalt goes from `#3D5AFF` lit to `#3A56F7` at the edges, the same hue scaled down. So the shade is **derived per fill on the CPU**, in OKLCH ([Ottosson, OKLab](https://bottosson.github.io/posts/oklab/)):

```
shadeOf(fill, outline):
  L' = 0.88·L                      (12 % darker)
  C' = 1.05·C + 0.008              (keep saturation; never toward grey)
  h' = h moved ≤ 8° toward 285° along the shortest arc
       (blue → ultramarine, orange/skin → red, pink → magenta)
  neutral fills (C < 0.02): h' = 265°, C' = 0.022   (the cool desk hue)
  gamut-clip by reducing C'
  floor: raise L' until contrast(outline, shade) ≥ min(3, contrast(outline, fill))
  a preset may override `shade` explicitly
```

The material then shades with `mix(fill, shade, settings.shadow · ramp)`, where `ramp` is 0 on lit areas, so the lit areas show the exact token. The contrast **floor** keeps interior lines (curled fingers over the palm are usually in shade) at 3:1 or better.

| Fill | Derived shade (full strength) | ≈ at default `shadow` 0.35 | ink vs shade |
|---|---|---|---|
| glove `#FFFFFF` | `#D0D8E7` | `#EFF1F7` | 12.7 |
| cobalt `#3D5AFE` | `#523EFC` (floored) | `#4450FD` | 3.0 |
| tangerine `#FF7A1A` | `#E75401` | `#F76D11` | 4.9 |
| polish `#FF4F9A` | `#E12095` | `#F53F98` | 4.2 |
| blush `#FFD3E5` | `#DDAEC8` | `#F3C6DB` | 9.5 |
| peach `#FFD9BF` | `#E2B29A` | `#F5CBB2` | 9.6 |
| sky `#D5E1FF` | `#B4BCE1` | `#C9D4F5` | 9.8 |

The check against Twemoji's hand-made skin shadows: our values agree on direction (darker, hue toward red) and differ by ΔL 0.02–0.06. Twemoji's yellow shadow swings much further, to orange. Presets may override when a designer wants that. On cobalt the floor leaves very little room for shading. Choosing "visible shading on cobalt" over "interior lines ≥ 3:1" is an open question (§10).

The same function gives the **stage drop shadow**: `floorShadow = shadeOf(bg)`. For example, desk gives `#C0C7D6` instead of a grey/black multiply.

---

## 4. Outline (stroke) color options

| Mode | Value | When | Evidence / trade-off |
|---|---|---|---|
| **ink** (default) | `#16141C` | Every light and mid background, every fill except ink | ≥ 3.6:1 against every palette fill and 3.6–18:1 against every background except ink |
| **auto** (default *mode*) | resolves to ink or white | Always on, so the outline never needs thought | Rule below. In practice ink everywhere, and white only when ink is broken |
| **white** | `#FFFFFF` | Ink fill ("inverse"), or a dark fill on a dark background | The Agents header uses it. With a white fill it becomes knockout (no interior lines) |
| **knockout** (preset) | white outline + white fill, shading off | Logo / avatar ≤ 48 px on ink | The interior lines vanish by design, so poses like fist read only by silhouette |
| **soft** (tinted) | Same-family deep token: blush→`#A3245E` (5.3:1), peach→`#B34A00` (4.1:1), sky/white→`#2C44D6` (5.5 / 7.2:1); other fills: computed same-hue ink at 4.5:1 (e.g. tangerine→`#5E2701`, polish→`#5B052F`) | Opt-in for pastel marketing illustrations | Uses the canvas's own deep tokens. Fails on a cobalt background (1.0–1.4:1). Brand risk: the ink line is the identity (open question) |
| **custom** | any hex | Explicit only | Validated by the same contrast badge |

**Auto rule** (evaluated per scene against the background and every visible hand; ink is the brand, so switch only when ink is *broken*):

1. Ink is broken for a hand if `contrast(ink, fill) < 2.0` (the interior lines effectively disappear: ink fill) **or** `max(contrast(ink, bg), contrast(fill, bg)) < 3` (the silhouette is lost).
2. If ink is broken for some hand and white is broken for none, use **white**. Otherwise keep **ink** and show a warning.
3. Interior lines between 2.0 and 3.0 (only `tone-5`, at 2.7) raise a **warning badge only** and never flip the outline.

Results on the 8 backgrounds × 16 fills tested (desk, white, cobalt, ink, peach, blush, workspace, tangerine): **ink in every case except** an ink fill (any background) and `tone-5` on an ink background (silhouette 2.7, so white at 6.6). A white glove on ink stays ink ("ink-panel", the Main mark with `accent=ink`). The outer half of the stroke merges into the background, so the hand looks about 3 u slimmer on screen. That is acceptable, and the stroke-thickness analysis (sibling doc in this folder) can offset it.

Transparent canvas (hands overlaid on a host page as agents): the renderer cannot see the page underneath. Take a `surface=<hex>` hint for auto, and default to ink.

---

## 5. Per-part coloring

### 5.1 What it is for

| Use | Parts | Color rule |
|---|---|---|
| Teaching / sign language: "these fingers" | any of palm, thumb, index, middle, ring, pinky | **Tint** the highlighted digits with cobalt when `contrast(cobalt, fill) ≥ 3` (white glove: 5.1, worst colour-blind case 4.1). Otherwise (skin tones, colored fills) **dim the others**: `mix(fill, bg, 0.6)`, outline unchanged. Dimming works for every fill, while cobalt tinting on tone-3/4/5 drops to 2.4 / 1.5 / 1.3:1 (on tone-1/2 it stays 4.0 / 3.6). |
| Agent identity | whole hand | Fill only (already covered) |
| Nail polish | dorsal tip of the hotspot digit (Wardrobe), or all digits | Polish on white (3.1:1). On light tones use `polish-deep` (4.9–5.5:1). Fill-only, no stroke |
| Cuff | wrist | Wardrobe draws it as a **separate outlined shape** (stroke 5 u), so it is a prop mesh on the `hand` bone. A fill-only "cuff band" region is the cheap fallback |

Poses carry **semantics, not colors**. A sign-language pose may declare `highlight: ['index','middle']`, and the theme resolves the color. Pose JSON stays free of appearance data (coordinate this with the Sign Language and Emojis collection docs).

### 5.2 Digit-level LUT (Phase 2): use the existing `partId`

- `uniform vec3 uPartFill[6], uPartShade[6]`, indexed by `PART_IDS` (palm 0 … pinky 5). With no overrides, all 6 entries equal the hand's fill and shade, so there is a single code path.
- Do the lookup **in the vertex shader**: `vFill = uPartFill[int(partId + 0.5)]`, and let the *color* interpolate. If the float id were interpolated instead, a triangle between palm (0) and index (2) would pass through thumb (1).
- The result: crisp where an ink line already covers the boundary (fingers touching each other, curled over the palm), and a soft one-triangle blend (about 1 u) where a finger grows smoothly out of the palm. That matches the "no line at the finger root" rule.
- CapsuleRig: `partId` is constant per mesh, so the same shader works.
- The G-buffer `partId` is untouched. Color regions never create outline seeds.

### 5.3 Sub-part regions (Phase 3): analytic, in rest space

Nails, a cuff band, a crisp finger-root boundary and the palm-side lift do not line up with `partId` or with the mesh tessellation. Add a static **`restPosition`** attribute: the bind-pose position in the hand frame, uploaded once, never rewritten by CPU skinning. Pass it to the fragment shader and evaluate the shapes analytically, so the edges stay smooth at any zoom:

- **Nail**: in the distal bone's bind frame (`<f>_dip`, `thumb_ip`; +Y along the bone, +Z dorsal), take the dorsal cap (`p.z > 0.35·r`) inside an ellipse about 0.62 × finger width wide. It runs from the tip cap down to about 0.25 × the distal length above the DIP, matching the Wardrobe nail (10 u on a 16 u finger, reaching the tip outline). Anti-alias with `fwidth`.
- **Finger-root boundary** (optional): pick the region by the nearest spec primitive (rounded-box palm vs round cones; [iq distance functions](https://iquilezles.org/articles/distfunctions/)). Ship the primitives as a uniform array exported from `spec.js`.
- **Palm lift** (skin tones only, optional): on the palmar side (`restPosition.z < 0`), raise L by 0.05.

---

## 6. Hotspot and accent colors

| Element | Color | Problem | Rule |
|---|---|---|---|
| Hotspot dot | polish `#FF4F9A` | Alone it reaches 3:1 only on white (3.07). On cobalt 1.7, tangerine 1.2, blush 2.3, tones 1.2–2.4. It disappears on a polish fill or polish nail | **Ringed marker** (DOM overlay, in px): 6 px polish core + 2 px white halo + 2 px ring **in the scene ink**. This reads on every fill and background, including inverse (white ring) |
| Tap / contact rings | cobalt `#3D5AFE` | Invisible on a cobalt background (1.0) | White on cobalt (5.1), cobalt elsewhere (4.3 on desk) |
| Teaching highlight | cobalt | See §5.1 | Tint or dim, resolved automatically |

---

## 7. Recommended presets

| Preset | Fill | Outline | Background | Extras | From |
|---|---|---|---|---|---|
| `glove` (default) | `#FFFFFF` | `#16141C` | desk `#E9ECF2` | — | Canonical hand |
| `formal` | `#FFFFFF` | `#16141C` | cobalt `#3D5AFE` | polish nail on the hotspot digit (+ cuff prop later) | Wardrobe "White glove" |
| `night-shift` | cobalt `#3D5AFE` | `#16141C` | peach `#FFD9BF` | (watch prop later) | Wardrobe "Night shift" |
| `mover` | tangerine `#FF7A1A` | `#16141C` | desk `#E9ECF2` | — | Agents "Mover" |
| `lookout` | blush `#FFD3E5` | `#16141C` | workspace `#F6F7FA` | — | Agents "Lookout" |
| `ink-panel` | `#FFFFFF` | `#16141C` | ink `#16141C` | — | Main mark, `accent=ink` |
| `knockout` | `#FFFFFF` | `#FFFFFF` | ink `#16141C` | shading 0; ≤ 48 px | Agents header |
| `inverse` *(experimental)* | ink `#16141C` | `#FFFFFF` | ink `#16141C` | line-art on dark | New |
| `emoji-yellow` | `#FFCC22` | `#16141C` | white | — | Unicode default |
| `tone-1 … tone-5` | §3.2 | `#16141C` | desk | — | Emoji modifiers |
| `soft-blush` *(optional)* | `#FFD3E5` | `#A3245E` | white | soft outline | Deep tokens |

### Contrast table (WCAG 2; 3:1 is the [non-text minimum](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html))

| Preset | Fill / outline (interior lines) | Outline / bg | Fill / bg | Silhouette (best of the two) | Shade / outline | Polish dot alone / fill | Deutan fill / outline |
|---|---|---|---|---|---|---|---|
| glove | 18.2 | 15.4 | 1.2 | 15.4 | 12.7 | 3.1 | 18.2 |
| formal | 18.2 | 3.6 | 5.1 | 5.1 | 12.7 | 3.1 | 18.2 |
| night-shift | **3.6** | 13.8 | 3.9 | 13.8 | 3.0 | 1.7 → ring | 3.7 |
| mover | 7.0 | 15.4 | 2.2 | 15.4 | 4.9 | 1.2 → ring | 8.0 |
| lookout | 13.6 | 17.0 | 1.2 | 17.0 | 9.5 | 2.3 → ring | 14.0 |
| sky (proposed) | 13.9 | 18.2 | 1.3 | 18.2 | 9.7 | 2.3 → ring | 13.7 |
| ink-panel | 18.2 | 1.0 | 18.2 | 18.2 | 12.7 | 3.1 | 18.2 |
| knockout | 1.0 (by design) | 18.2 | 18.2 | 18.2 | n/a (shading off) | 3.1 | 1.0 |
| inverse | 18.2 | 18.2 | 1.0 | 18.2 | 19.0 | 5.9 | 18.2 |
| emoji-yellow | 12.1 | 18.2 | 1.5 | 18.2 | 8.5 | 2.0 → ring | 12.7 |
| tone-1 | 14.2 | 15.4 | 1.1 | 15.4 | 9.9 | 2.4 → ring | 14.4 |
| tone-2 | 12.6 | 15.4 | 1.2 | 15.4 | 8.8 | 2.1 → ring | 13.0 |
| tone-3 | 8.7 | 15.4 | 1.8 | 15.4 | 6.1 | 1.5 → ring | 9.0 |
| tone-4 | 5.2 | 15.4 | 3.0 | 15.4 | 3.8 | 1.2 → ring | 5.5 |
| tone-5 | **2.7** (known limit) | 15.4 | 5.6 | 15.4 | 2.7 | 2.2 → ring | 2.9 |
| soft-blush | 5.3 | 7.1 | 1.3 | 7.1 | 3.7 | 2.3 → ring | 4.7 |

---

## 8. Accessibility

**Colour-blind pairs.** Simulation: Machado et al. 2009 at severity 1.0, applied to linear RGB ([matrices](https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html)). ΔE is OKLab × 100. Below roughly 10 the colors read as the same.

| Pair | Typical use | ΔE normal / protan / deutan / tritan | Contrast | Verdict |
|---|---|---|---|---|
| cobalt / tangerine | two agents, highlight vs base | 43.9 / 35.2 / 42.3 / 32.1 | 2.0 | **Safe by hue.** Don't rely on lightness |
| cobalt / white | teaching highlight | 50.8 / 46.0 / 50.1 / 43.9 | 5.1 | **Best pair** |
| tangerine / polish | polish dot on Mover, two agents | 17.8 / 18.8 / 14.2 / **5.1** | 1.2 | **Unsafe.** Never use to distinguish |
| blush / peach | two pastel agents | 5.8 / 5.8 / 5.3 / **1.0** | 1.0 | **Unsafe.** Pick one pastel per scene |
| cobalt / polish | — | 35.5 / 17.4 / 28.9 / 33.8 | 1.7 (protan 1.0) | Caution |
| polish / white | nails, hotspot on glove | 37.8 / 40.9 / 29.8 / 40.8 | 3.1 (deutan 2.7) | OK for nails. Hotspot gets the ring |
| `ok` / `tangerine-deep` | agent status text | 22.2 / 7.3 / 7.1 / 27.6 | 1.0 | Unsafe in the UI. Pair with an icon or word (Agents already shows words) |

Rules:
- Never identify an agent or state by fill hue alone. The brand already makes pose the state ("every pose is a verb"), with a label next to it.
- `prefers-contrast: more`: force the ink outline, desk/white background, shading ≤ 0.2, and turn off soft outlines ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-contrast)).
- `forced-colors: active`: read `CanvasText` / `Canvas` through `getComputedStyle` on a probe element and use them as outline / background + fill ([MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)).
- `prefers-reduced-motion`: color changes apply instantly (no crossfade).
- Known limit: `tone-5` interior lines are 2.7:1 with ink. WCAG notes that thicker graphics help perception but sets no thickness exemption. Document this in the UI (warning badge), and do not change the tone.

---

## 9. UI, persistence, URL

### Controls (a "Color" section in the panel)

| Control | Widget | Values | Default |
|---|---|---|---|
| Preset | chip row, each chip a mini glove (fill + outline on its background) | §7 | `glove` |
| Fill | swatch grid in 3 rows: palette / tints / skin (5 tones + yellow, labelled with the modifier emoji) + `<input type=color>` | tokens or hex | glove |
| Outline | segmented: Auto · Ink · White · Soft · Custom | — | Auto |
| Background | swatches: desk, white, workspace, cobalt, ink, peach, blush + custom | — | desk |
| Nails | toggle + swatch + scope (hotspot digit / all) | — | off |
| Parts | "Paint" mode: click a finger on the stage (raycast → `partId`) to apply the active swatch. Alt-click clears it. A list of the 6 parts with swatches | — | none |
| Highlight | digit multi-select (teaching). Tint or dim chosen automatically | — | none |
| Shading | existing `shadow` slider | 0–1 | 0.35 |
| Contrast badge | live read-out: "lines 18.2 ✓ · silhouette 15.4 ✓", with ⚠ under 3 | read-only | — |
| Copy link | button | — | — |

Swatches need accessible names ("Cobalt, #3D5AFE"), `aria-pressed`, and the canvas's focus ring (3 px cobalt, 2 px offset).

### URL params (hex values without `#`)

| Param | Example | Maps to |
|---|---|---|
| `preset` | `preset=night-shift` | Base appearance |
| `fill` | `fill=cobalt`, `fill=3D5AFE`, `fill=tone-3` | `appearance.fill` |
| `tone` | `tone=3` | Alias for `fill=tone-3` (= U+1F3FD) |
| `ink` | `ink=auto\|ink\|white\|soft\|16141C` | Outline color (the existing `outline=0` stays the on/off switch) |
| `bg` | `bg=peach`, `bg=F6F7FA`, `bg=transparent&surface=FFFFFF` | Background (extends `BACKGROUNDS`) |
| `nails` | `nails=polish`, `nails=all:A3245E`, `nails=0` | Nail color / scope |
| `parts` | `parts=index:cobalt,middle:cobalt` | Per-part LUT |
| `hl` | `hl=index,middle` | Teaching highlight |

Precedence: defaults < preset < localStorage (`bbh.appearance.v1`, wrapped in try/catch, viewer convenience only) < URL. "Copy link" writes only the non-default keys. Appearance JSON (`{preset, fill, ink, bg, nails, parts, hl}`) is exported **separately** from pose JSON.

---

## 10. Implementation in this renderer

### Data flow

```
settings (user choices: 'auto', 'night-shift', …)
   └─ resolveAppearance(settings, hands[]) → { bg, ink, floorShadow,
          hands: [{ fill, shade, nail, partFill[6], partShade[6] }], warnings[] }   // pure, unit-tested
         ├─ updateHandMaterial(material, handAppearance)     → material uniforms (one material per rig)
         ├─ outline.setInk(color)                             → composite uniform (one per frame)
         ├─ stage.update(settings, appearance)                → scene.background, floor, shadow color
         └─ UI badge / hotspot overlay                        → warnings, ink for the ring
```

New `app` surface: `app.appearance` (resolved, read-only) and the event `appearance`. `applySetting` calls `resolveAppearance` whenever `preset|fill|ink|bg|nails|parts|hl|shadow` changes. Color math (OKLCH, contrast, shade) lives in `src/theme/color.js`, at about 80 lines and with no dependencies.

### Material (glove)

```glsl
// vertex
attribute float partId;
uniform vec3 uPartFill[6];  uniform vec3 uPartShade[6];   // linear, resolved on CPU
varying vec3 vFill;  varying vec3 vShade;
  int pid = int(partId + 0.5);
  vFill = uPartFill[pid];  vShade = uPartShade[pid];      // interpolate colors, never ids
// fragment
uniform float uShadow;                                     // settings.shadow
  float ramp = toonRamp(dot(normal, lightDir));            // 0 on the lit plateau → exact token
  vec3 col = mix(vFill, vShade, uShadow * ramp);
  // Phase 3: nail = nailMask(vRest); col = mix(col, uNail, nail);
```

- Unlit/toon only. The lit plateau must output the fill unchanged (no light intensity, no ambient term on albedo).
- `THREE.Color.set(hex)` converts sRGB → linear. Convert exactly once at output (`colorspace_fragment` in the composite) and use `NoToneMapping` ([three.js color management](https://threejs.org/docs/#manual/en/introduction/Color-management)).

### Composite (ToonOutlineRenderer)

```glsl
uniform vec3 uInk;                       // linear; scene ink resolved by auto rule
float cov = 1.0 - smoothstep(halfW - 0.5, halfW + 0.5, distPx);   // existing JFA coverage
vec3 rgb = mix(sceneColor.rgb, uInk, cov);
// transparent canvas: premultiplied — rgb*a + uInk*cov, a = max(a, cov)
```

Only one ink per frame, so a per-hand outline color is **not** supported. If a mixed scene ever needs it, the JFA already carries each pixel's nearest seed coordinate: write a hand id into the G-buffer and look up the ink per seed. Not recommended unless a real need appears.

### Acceptance tests (shot.mjs)

- `node scripts/shot.mjs --pose all --query "preset=night-shift" --sheet`, plus a presets × backgrounds contact sheet.
- Pixel probes. `--eval` can already `readPixels` after a `frame` event (used for this doc: the cobalt stub sampled `#3D5AFF` lit, `#3A56F7` at the edge). Checks: a flat-lit fill pixel equals the token ±1 per channel, the stroke centre equals the ink ±1, and the shade at full ramp equals `shadeOf(fill)` ±2.
- Unit tests for `resolveAppearance`: the auto-outline matrix (§4), the shade floor, and the contrast values in §7.

---

## 11. Explicit rig / renderer requirements

| # | Owner | Requirement | Phase |
|---|---|---|---|
| R1 | materials | Toon material with `uPartFill[6]`, `uPartShade[6]`, `uShadow`. The lit plateau equals the fill exactly. No Lambert/Phong light scaling | 0 |
| R2 | outline | `uInk` uniform (linear) in the composite + `setInk()`. sRGB conversion done once, at the end | 0 |
| R3 | main | `renderer.toneMapping = NoToneMapping`. Any render target before the composite stays linear (half-float) | 0 |
| R4 | stage | Background and floor shadow colors from `appearance` (`floorShadow = shadeOf(bg)`). `BACKGROUNDS` extended (ink, peach, blush, workspace, custom hex, transparent) | 1 |
| R5 | HandRig / CapsuleRig | Keep `partId` constant per surface region (no blending of ids in the attribute itself) | 0 (confirm) |
| R6 | HandRig | Static `restPosition` (vec3, hand frame), not rewritten by skinning. CapsuleRig computes it from the bind matrices | 3 |
| R7 | spec.js | Export the nail ellipse params per digit and the primitives (palm box, 15 visible round cones) as plain arrays for uniforms | 3 |
| R8 | rigs | One material instance per rig (`createHandMaterial(appearance)`), so multiple hands can wear different costumes | 3 |
| R9 | UI | Hotspot overlay draws the ringed marker using `appearance.ink`. Raycasting returns `partId` for Paint mode | 1–2 |
| R10 | G-buffer | Color regions must never feed edge detection (keep `partId` and color separate) | 0 |

---

## 12. Phased plan

| Phase | Ships | Why this order | Size |
|---|---|---|---|
| **0 · Now, inside the render pass** | R1, R2, R3, R5, R10 | Nearly free while the material and composite are being written, and expensive to retrofit. It also makes "exact hex" true | Small |
| **1 · Color basics** | tokens, `resolveAppearance`, derived shade + floor, auto outline, presets glove / formal (without nail) / night-shift / mover / lookout / ink-panel / knockout / soft-blush, fill, outline and background pickers, contrast badge, URL + localStorage + Copy link, preset contact sheet + pixel tests | Unlocks every Wardrobe and Agents look with 3 uniforms, with no rig dependency | Medium |
| **2 · Parts and people** | per-part LUT (vertex lookup), Paint mode, `highlight` semantic + tint/dim, ringed hotspot, skin tones 1–5 + emoji-yellow + modifier mapping, `prefers-contrast` / `forced-colors` | Needed by the Sign Language and Emojis collections. It uses the existing `partId` | Medium |
| **3 · Fine regions and crowds** | `restPosition`, nails (formal preset complete), crisp finger-root boundary, optional palm lift, cuff band fallback, one material per rig (multiple hands), 200 ms OKLab color crossfade | Depends on the skinned rig settling. Nails need analytic shapes to look like the Wardrobe card | Medium |
| 4 · Only if needed | per-hand outline color via JFA seed id | Conflicts with "one outline per surface" | Large |

---

## 13. Open questions

1. **Soft (tinted) outline:** on-brand for pastel illustrations, or is ink sacred? Wardrobe forbids *replacing* the outline, which I read as its path, not its color. The Agents header already uses a white one.
2. **Dark surfaces:** confirm `ink-panel` (ink outline, interior lines kept) as the dark default above about 64 px, and `knockout` only for ≤ 48 px marks.
3. **Cobalt shading:** keep the contrast floor (interior lines ≥ 3:1, so cobalt shading is barely visible), or allow deeper cobalt shadows (interior lines in shade about 2.5:1)?
4. **Skin tones:** adopt the Twemoji-derived values, or commission a brand-tuned set? Confirm the policy of accepting 2.7:1 interior lines on tone-5 rather than altering the tone.
5. **Emoji collection default:** glove white (recommended) or Unicode yellow `#FFCC22`?
6. **Nails:** hotspot digit only (Wardrobe) or all digits? Should the nail follow the hotspot when the pose changes the hotspot digit?
7. **`sky` `#D5E1FF`:** add it as a token (and decide its name)?
8. **Palm lift** for skin tones: wanted, or should we stay emoji-flat?
9. **Multiple hands on one stage** (Agents scenes): when does the app get more than one rig? That decides when R8 is needed.

---

## Sources

- Unicode UTS #51, Emoji modifiers and default tone: https://www.unicode.org/reports/tr51/#Diversity
- Twemoji flat tones and shadows (waving hand + modifiers): https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/1f44b.svg (and `-1f3fb` … `-1f3ff`)
- WCAG 2.2 SC 1.4.11 Non-text Contrast: https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- Machado, Oliveira, Fernandes 2009, colour-blindness simulation matrices: https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
- OKLab / OKLCH: https://bottosson.github.io/posts/oklab/
- three.js color management: https://threejs.org/docs/#manual/en/introduction/Color-management
- Distance functions (rounded box, round cone): https://iquilezles.org/articles/distfunctions/
- MDN `prefers-contrast` / `forced-colors`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-contrast · https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors
- Brand canvas (design data): Main, Poses, Wardrobe, Agents boards of the "Bye Bye Hands" identity canvas.

The contrast, OKLCH and colour-blind figures were computed with a small Node script (WCAG 2 relative luminance; OKLab per Ottosson; Machado matrices on linear sRGB). It can be ported into `src/theme/color.js` and its tests.
