/**
 * MediaPipe's WASM files, served from the npm package by Vite (hashed assets in a build, the
 * package's own files in dev): no CDN. Only imported by HandTracker.start(), so nothing of it is
 * fetched before the camera is turned on.
 */
import loader from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import binary from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import loaderNoSimd from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url';
import binaryNoSimd from '@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url';

export const WASM_FILESETS = {
  simd: { wasmLoaderPath: loader, wasmBinaryPath: binary },
  nosimd: { wasmLoaderPath: loaderNoSimd, wasmBinaryPath: binaryNoSimd },
};
