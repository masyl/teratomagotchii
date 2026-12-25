import {
  ADDRESS_CLAMP_TO_EDGE, ADDRESS_MIRRORED_REPEAT, ADDRESS_REPEAT, FILTER_LINEAR, FILTER_LINEAR_MIPMAP_LINEAR, FILTER_LINEAR_MIPMAP_NEAREST, FILTER_NEAREST,
  FILTER_NEAREST_MIPMAP_LINEAR, FILTER_NEAREST_MIPMAP_NEAREST, PIXELFORMAT_DEPTH, PIXELFORMAT_R16F, PIXELFORMAT_R32F, PIXELFORMAT_R8, PIXELFORMAT_RG16F, PIXELFORMAT_RG32F,
  PIXELFORMAT_RG8, PIXELFORMAT_RGBA16F, PIXELFORMAT_RGBA32F, PIXELFORMAT_RGBA8, PIXELFORMAT_SRGBA8, RenderTarget, Texture,
} from 'playcanvas';
import {
  ClampToEdgeWrapping, FloatType, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearMipmapNearestFilter, MirroredRepeatWrapping, NearestFilter,
  NearestMipmapLinearFilter, NearestMipmapNearestFilter, RedFormat, RepeatWrapping, RGBAFormat, RGFormat, SRGBColorSpace,
} from 'three-core';

/** three's pictures and targets as PlayCanvas's. */

const FILTERS = {
  [NearestFilter]: FILTER_NEAREST, [LinearFilter]: FILTER_LINEAR, [NearestMipmapNearestFilter]: FILTER_NEAREST_MIPMAP_NEAREST, [NearestMipmapLinearFilter]: FILTER_NEAREST_MIPMAP_LINEAR,
  [LinearMipmapNearestFilter]: FILTER_LINEAR_MIPMAP_NEAREST, [LinearMipmapLinearFilter]: FILTER_LINEAR_MIPMAP_LINEAR,
};
const EDGES = { [RepeatWrapping]: ADDRESS_REPEAT, [ClampToEdgeWrapping]: ADDRESS_CLAMP_TO_EDGE, [MirroredRepeatWrapping]: ADDRESS_MIRRORED_REPEAT };
/** Bytes, half floats, floats. */
const FORMATS = {
  [RedFormat]: [PIXELFORMAT_R8, PIXELFORMAT_R16F, PIXELFORMAT_R32F], [RGFormat]: [PIXELFORMAT_RG8, PIXELFORMAT_RG16F, PIXELFORMAT_RG32F],
  [RGBAFormat]: [PIXELFORMAT_RGBA8, PIXELFORMAT_RGBA16F, PIXELFORMAT_RGBA32F],
};
/** PlayCanvas 2.25 forgets the depth of a target with several samples a spot and leaves it on the card, unless another target may share it. */
class Target extends RenderTarget {
  destroy() {
    const own = this.impl && !this.impl.msaaDepthBufferKey ? this.impl._glMsaaDepthBuffer : null;
    const { gl } = this.device ?? {};
    super.destroy();
    if (own) gl?.deleteRenderbuffer(own);
  }
}

/** One picture is no list for the engine: a list is told anew at every draw. */
export const listed = (all) => (all.length === 1 ? all[0] : all);
const hasCopies = (texture) => texture.minFilter !== NearestFilter && texture.minFilter !== LinearFilter;
function formatOf(texture) {
  if (texture.isDepthTexture) return PIXELFORMAT_DEPTH;
  const format = FORMATS[texture.format]?.[texture.type === HalfFloatType ? 1 : texture.type === FloatType ? 2 : 0];
  if (format === undefined) throw new Error(`PlayCanvas: a picture of the format ${texture.format} is not known (src/pc/textures.js)`);
  return format === PIXELFORMAT_RGBA8 && texture.colorSpace === SRGBColorSpace ? PIXELFORMAT_SRGBA8 : format;
}

/** watch: hears when one is disposed of (watch.js). */
export function createTextures(device, info, watch) {
  /** three's texture → { it: PlayCanvas's, version }. */
  const known = new WeakMap();
  const targets = new WeakMap();
  const none = {};
  const dark = (more) => {
    const { layers } = more;
    const black = new Uint8Array(4);
    return new Texture(device, { width: 1, height: 1, format: PIXELFORMAT_RGBA8, mipmaps: false, minFilter: FILTER_NEAREST, magFilter: FILTER_NEAREST, levels: [layers ? Array(layers).fill(black) : black], ...more });
  };
  /** What a sampler reads that was given nothing: black, as with three; PlayCanvas gives pink. */
  const nothing = (kind) => (none[kind] ??= kind === 'cube' ? dark({ cubemap: true, layers: 6 }) : kind === 'many' ? dark({ arrayLength: 1, layers: 1 }) : kind === 'deep' ? dark({ volume: true, depth: 1 }) : dark({}));

  const look = (texture) => ({
    minFilter: FILTERS[texture.minFilter], magFilter: FILTERS[texture.magFilter], anisotropy: texture.anisotropy,
    addressU: EDGES[texture.wrapS], addressV: EDGES[texture.wrapT], addressW: EDGES[texture.wrapR ?? texture.wrapT],
  });
  function forget(texture) {
    watch.off(texture);
    const one = known.get(texture);
    if (!one) return;
    known.delete(texture);
    one.it.destroy();
    info.memory.textures--;
  }
  function make(texture, size, levels) {
    const it = new Texture(device, {
      ...size, name: texture.name || 'picture', format: formatOf(texture), mipmaps: hasCopies(texture), ...look(texture),
      flipY: texture.flipY, premultiplyAlpha: texture.premultiplyAlpha, ...(levels && { levels }),
    });
    known.set(texture, { it, version: texture.version });
    watch.on(texture, forget);
    info.memory.textures++;
    return it;
  }
  /** What a picture that somebody painted holds, as PlayCanvas wants it: a picture, a volume, or an array of layers. */
  function contentOf(texture) {
    const { image } = texture;
    if (!image) return null;
    if (image.data === undefined) return image.width ? { size: { width: image.width, height: image.height }, levels: [image] } : null;
    if (!image.data) return null;
    const { width, height, depth, data } = image;
    if (texture.isDataArrayTexture) {
      const one = data.length / depth;
      return { size: { width, height, arrayLength: depth }, levels: [Array.from({ length: depth }, (_, i) => data.subarray(i * one, (i + 1) * one))] };
    }
    return { size: { width, height, ...(texture.isData3DTexture && { volume: true, depth }) }, levels: [data] };
  }

  /** The PlayCanvas picture of three's; null: it has nothing yet. */
  function of(texture) {
    const one = known.get(texture);
    if (texture.isRenderTargetTexture || texture.isDepthTexture) return one?.it ?? null;
    if (one && one.version === texture.version) return one.it;
    if (texture.version === 0) return null;
    const content = contentOf(texture);
    if (!content) return one?.it ?? null;
    if (!one || one.it.width !== content.size.width || one.it.height !== content.size.height) {
      if (one) forget(texture);
      return make(texture, content.size, content.levels);
    }
    Object.assign(one.it, look(texture));
    one.it._levels[0] = content.levels[0];
    one.it.upload();
    one.version = texture.version;
    return one.it;
  }

  function forgetTarget(target) {
    const one = targets.get(target);
    if (!one) return;
    targets.delete(target);
    for (const it of one.layers.values()) it.destroy();
    one.depth?.destroy();
    for (const texture of target.textures) forget(texture);
    if (target.depthTexture) forget(target.depthTexture);
  }
  /** PlayCanvas's target for one layer (or side) and one of the smaller copies of three's. */
  function target(target_, layer = 0, mip = 0) {
    let one = targets.get(target_);
    if (!one) {
      const { width, height, depth, textures, depthTexture } = target_;
      const isDeep = target_.isWebGL3DRenderTarget, isMany = target_.isWebGLArrayRenderTarget, isCube = target_.isWebGLCubeRenderTarget;
      const size = { width, height, ...(isDeep && { volume: true, depth }), ...(isMany && { arrayLength: depth }), ...(isCube && { cubemap: true }) };
      const colours = textures.map((texture) => make(texture, size));
      let deep = depthTexture ? make(depthTexture, { width, height }) : null;
      // One depth for all layers, as three has it; PlayCanvas would keep one for each.
      const own = !deep && target_.depthBuffer && (isMany || isCube) ? new Texture(device, { width, height, format: PIXELFORMAT_DEPTH, mipmaps: false, minFilter: FILTER_NEAREST, magFilter: FILTER_NEAREST }) : null;
      deep ??= own;
      targets.set(target_, (one = { colours, deep, depth: own, layers: new Map() }));
      watch.on(target_, forgetTarget);
    }
    const key = layer * 32 + mip;
    let it = one.layers.get(key);
    if (!it) {
      it = new Target({
        name: 'target', colorBuffers: one.colours, layer, mipLevel: mip, samples: Math.max(1, target_.samples),
        ...(one.deep && mip === 0 ? { depthBuffer: one.deep } : { depth: target_.depthBuffer && mip === 0 }),
      });
      one.layers.set(key, it);
    }
    return it;
  }
  return {
    of, target, nothing,
    /** Whether that is still one of its targets here. */
    has: (target_, it) => [...(targets.get(target_)?.layers.values() ?? [])].includes(it),
    /** After a picture: from what each of its smaller copies is made. */
    finish(target_, it) {
      if (it.samples > 1) it.resolve(true, !!target_.depthTexture);
      for (const texture of target_.textures) if (texture.generateMipmaps && hasCopies(texture)) device.generateMipmaps(known.get(texture).it);
    },
  };
}
