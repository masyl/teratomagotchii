import { execFileSync } from 'node:child_process';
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

/** A build carries its version, and the same one in version.json next to index.html (src/core/updater.js). */
export default defineConfig(({ command }) => {
  if (command !== 'build') return {};
  const version = stamp();
  return {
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
