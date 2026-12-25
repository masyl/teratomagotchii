import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { defineConfig } from 'vite';

/** The version of a build: the commit and the moment, so every build has its own. */
function stamp() {
  let commit = 'nogit';
  try {
    commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
  } catch {
    // Built outside the repository: the moment is enough.
  }
  return `${commit}-${new Date().toISOString()}`;
}

const here = (...path) => join(import.meta.dirname, ...path);
/**
 * The two engines (ARCHITECTURE §5.1): `three` is three.js without its drawing half, which only src/render/threeRenderer.js asks for. The dev server gives PlayCanvas in one file:
 * its package would send over a thousand.
 */
const engines = (isServed) => ({
  resolve: {
    alias: [
      { find: /^three$/, replacement: here('src/render/three.js') },
      { find: /^three-core$/, replacement: here('node_modules/three/build/three.core.js') },
      { find: /^three-drawing$/, replacement: here('node_modules/three/build/three.module.js') },
      ...(isServed ? [{ find: /^playcanvas$/, replacement: here('node_modules/playcanvas/build/playcanvas.mjs') }] : []),
    ],
  },
});

/** A build carries its version, and the same one in version.json next to index.html (src/core/updater.js). */
export default defineConfig(({ command }) => {
  if (command !== 'build') return engines(true);
  const version = stamp();
  return {
    ...engines(false),
    define: { __VERSION__: JSON.stringify(version) },
    plugins: [
      {
        name: 'version-file',
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: 'version.json', source: `${JSON.stringify({ version })}\n` });
        },
      },
    ],
  };
});
