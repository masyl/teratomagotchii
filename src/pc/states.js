import {
  BLENDEQUATION_ADD, BLENDEQUATION_MAX, BLENDEQUATION_MIN, BLENDEQUATION_REVERSE_SUBTRACT, BLENDEQUATION_SUBTRACT, BLENDMODE_DST_ALPHA, BLENDMODE_DST_COLOR, BLENDMODE_ONE,
  BLENDMODE_ONE_MINUS_DST_ALPHA, BLENDMODE_ONE_MINUS_DST_COLOR, BLENDMODE_ONE_MINUS_SRC_ALPHA, BLENDMODE_ONE_MINUS_SRC_COLOR, BLENDMODE_SRC_ALPHA, BLENDMODE_SRC_ALPHA_SATURATE,
  BLENDMODE_SRC_COLOR, BLENDMODE_ZERO, BlendState, DepthState, FUNC_ALWAYS, FUNC_EQUAL, FUNC_GREATER, FUNC_GREATEREQUAL, FUNC_LESS, FUNC_LESSEQUAL, FUNC_NEVER, FUNC_NOTEQUAL,
} from 'playcanvas';
import {
  AddEquation, AdditiveBlending, AlwaysDepth, CustomBlending, DstAlphaFactor, DstColorFactor, EqualDepth, GreaterDepth, GreaterEqualDepth, LessDepth, LessEqualDepth, MaxEquation,
  MinEquation, NeverDepth, NoBlending, NormalBlending, NotEqualDepth, OneFactor, OneMinusDstAlphaFactor, OneMinusDstColorFactor, OneMinusSrcAlphaFactor, OneMinusSrcColorFactor,
  ReverseSubtractEquation, SrcAlphaFactor, SrcAlphaSaturateFactor, SrcColorFactor, SubtractEquation, ZeroFactor,
} from 'three-core';

/** How a three material mixes with what is there, and what it does with the depth, as PlayCanvas's states: one object for each kind. */

const SUMS = {
  [AddEquation]: BLENDEQUATION_ADD, [SubtractEquation]: BLENDEQUATION_SUBTRACT, [ReverseSubtractEquation]: BLENDEQUATION_REVERSE_SUBTRACT, [MinEquation]: BLENDEQUATION_MIN,
  [MaxEquation]: BLENDEQUATION_MAX,
};
const SHARES = {
  [ZeroFactor]: BLENDMODE_ZERO, [OneFactor]: BLENDMODE_ONE, [SrcColorFactor]: BLENDMODE_SRC_COLOR, [OneMinusSrcColorFactor]: BLENDMODE_ONE_MINUS_SRC_COLOR,
  [SrcAlphaFactor]: BLENDMODE_SRC_ALPHA, [OneMinusSrcAlphaFactor]: BLENDMODE_ONE_MINUS_SRC_ALPHA, [DstAlphaFactor]: BLENDMODE_DST_ALPHA,
  [OneMinusDstAlphaFactor]: BLENDMODE_ONE_MINUS_DST_ALPHA, [DstColorFactor]: BLENDMODE_DST_COLOR, [OneMinusDstColorFactor]: BLENDMODE_ONE_MINUS_DST_COLOR,
  [SrcAlphaSaturateFactor]: BLENDMODE_SRC_ALPHA_SATURATE,
};
const DEPTHS = {
  [NeverDepth]: FUNC_NEVER, [AlwaysDepth]: FUNC_ALWAYS, [LessDepth]: FUNC_LESS, [LessEqualDepth]: FUNC_LESSEQUAL, [EqualDepth]: FUNC_EQUAL, [GreaterEqualDepth]: FUNC_GREATEREQUAL,
  [GreaterDepth]: FUNC_GREATER, [NotEqualDepth]: FUNC_NOTEQUAL,
};
const blends = new Map();
const depths = new Map();
const kept = (map, key, make) => {
  let one = map.get(key);
  if (!one) map.set(key, (one = make()));
  return one;
};

function blendOf(m) {
  const w = m.colorWrite;
  if (m.blending === NoBlending || (m.blending === NormalBlending && !m.transparent)) return kept(blends, `no ${w}`, () => new BlendState(false, 0, 1, 0, 0, 1, 0, w, w, w, w));
  if (m.blending === CustomBlending) {
    const { blendEquation: sum, blendSrc: src, blendDst: dst, blendEquationAlpha, blendSrcAlpha, blendDstAlpha } = m;
    const all = [SUMS[sum], SHARES[src], SHARES[dst], SUMS[blendEquationAlpha ?? sum], SHARES[blendSrcAlpha ?? src], SHARES[blendDstAlpha ?? dst]];
    return kept(blends, `${all} ${w}`, () => new BlendState(true, ...all, w, w, w, w));
  }
  const first = m.premultipliedAlpha ? BLENDMODE_ONE : BLENDMODE_SRC_ALPHA;
  if (m.blending === NormalBlending) return kept(blends, `normal ${first} ${w}`, () => new BlendState(true, 0, first, BLENDMODE_ONE_MINUS_SRC_ALPHA, 0, BLENDMODE_ONE, BLENDMODE_ONE_MINUS_SRC_ALPHA, w, w, w, w));
  if (m.blending === AdditiveBlending) return kept(blends, `adds ${first} ${w}`, () => new BlendState(true, 0, first, BLENDMODE_ONE, 0, BLENDMODE_ONE, BLENDMODE_ONE, w, w, w, w));
  throw new Error(`PlayCanvas: the blending ${m.blending} is not known (src/pc/states.js)`);
}

function depthOf(m) {
  const func = m.depthTest ? DEPTHS[m.depthFunc] : FUNC_ALWAYS;
  const write = m.depthTest && m.depthWrite;
  const [slope, bias] = m.polygonOffset ? [m.polygonOffsetFactor, m.polygonOffsetUnits] : [0, 0];
  return kept(depths, `${func} ${write} ${slope} ${bias}`, () => Object.assign(new DepthState(func, write), { depthBias: bias, depthBiasSlope: slope }));
}

/** All that a material says about it. */
const SAID = ['blending', 'transparent', 'premultipliedAlpha', 'colorWrite', 'blendSrc', 'blendDst', 'blendEquation', 'blendSrcAlpha', 'blendDstAlpha', 'blendEquationAlpha', 'depthTest', 'depthWrite', 'depthFunc', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits'];
/** The two states of a material; `last`: the answer of the last time, for as long as it says the same. → { blend, depth, said } */
export function statesOf(material, last) {
  if (last && last.said.every((value, i) => value === material[SAID[i]])) return last;
  return { said: SAID.map((name) => material[name]), blend: blendOf(material), depth: depthOf(material) };
}
