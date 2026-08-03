/**
 * Gradle launcher for the Android project.
 *
 * WHY THIS EXISTS: CLAUDE.md's verification rule 2 and .agents/hooks/
 * post-edit-check.sh both require a real Gradle build before any android/
 * change can be called done. That requirement was unsatisfiable in practice.
 * Recorded verbatim from real session transcripts in CLAUDE_MEMORY.md:
 *
 *   step 253: ./gradlew: The term './gradlew' is not recognized
 *   step 256: .\gradlew:  The term '.\gradlew' is not recognized
 *   step 258: ERROR: JAVA_HOME is not set and no 'java' command could be found
 *
 * Three failure modes stacked: `./` is not a PowerShell path prefix, gradlew
 * lives in android/ rather than the repo root, and no JAVA_HOME is set in a
 * plain shell (Android Studio sets it only for its own child processes). An
 * agent that cannot run the build either gives up or claims success it never
 * verified — the exact failure CLAUDE.md's verification rules exist to stop.
 *
 * So this is not a convenience wrapper. Removing the excuse is the point.
 *
 * Usage (from the repo root, any shell):
 *   npm run gradle -- :app:assembleDebug
 *   npm run android:compile
 *   npm run android:release
 *   npm run android:lint
 *
 * Exit code is propagated verbatim. A failed Gradle build MUST fail this
 * script — swallowing it would manufacture precisely the silent success this
 * file was written to prevent.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ANDROID_DIR = join(REPO, 'android');
const isWindows = process.platform === 'win32';

/** A directory is a usable JDK only if it actually contains a java binary. */
function isJdk(dir) {
  if (!dir) return false;
  const java = isWindows ? join(dir, 'bin', 'java.exe') : join(dir, 'bin', 'java');
  return existsSync(java);
}

/**
 * Locate a JDK. Android Studio ships a bundled JBR that is already the exact
 * JDK the IDE builds with, so preferring it keeps CLI and IDE builds on one
 * toolchain — a mismatch there produces failures that reproduce in one and not
 * the other, which is miserable to debug.
 */
function findJdk() {
  const local = process.env.LOCALAPPDATA || '';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';

  const candidates = [
    // An explicitly-set JAVA_HOME wins: if someone configured it deliberately,
    // silently overriding it would be its own confusing bug.
    process.env.JAVA_HOME,
    join(programFiles, 'Android', 'Android Studio', 'jbr'),
    join(programFiles, 'Android', 'Android Studio Preview', 'jbr'),
    local && join(local, 'Programs', 'Android Studio', 'jbr'),
    local && join(local, 'Programs', 'Android Studio Preview', 'jbr'),
    // Pre-2022 Studio shipped a JRE rather than a JBR.
    join(programFiles, 'Android', 'Android Studio', 'jre'),
    // macOS / Linux installs, so this script is not Windows-only by accident.
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    process.env.HOME && join(process.env.HOME, 'Android', 'Studio', 'jbr'),
  ].filter(Boolean);

  return candidates.find(isJdk) || null;
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error(
    'Usage: npm run gradle -- <gradle args>\n' +
      '  e.g. npm run gradle -- :app:assembleDebug\n' +
      'Shortcuts: npm run android:compile | android:release | android:lint'
  );
  process.exit(2);
}

if (!existsSync(ANDROID_DIR)) {
  console.error(`[gradle] No android/ directory at ${ANDROID_DIR}.`);
  process.exit(1);
}

const gradlew = join(ANDROID_DIR, isWindows ? 'gradlew.bat' : 'gradlew');
if (!existsSync(gradlew)) {
  console.error(`[gradle] Gradle wrapper missing at ${gradlew}.`);
  process.exit(1);
}

const javaHome = findJdk();
if (!javaHome) {
  // Fail loudly and specifically. A vague "build failed" here is what sends an
  // agent down the guess-and-retry path those transcripts recorded.
  console.error(
    '[gradle] No JDK found. Looked for JAVA_HOME and the Android Studio\n' +
      '         bundled JBR in the standard install locations.\n' +
      '         Fix: install Android Studio, or set JAVA_HOME to a JDK.'
  );
  process.exit(1);
}

console.error(`[gradle] JAVA_HOME=${javaHome}`);
console.error(`[gradle] cwd=${ANDROID_DIR}`);
console.error(`[gradle] gradlew ${args.join(' ')}`);

// On Windows a .bat must be launched through the command processor; Node 18.20+
// refuses to spawn one directly. Passing argv as an array (rather than
// shell: true) keeps Node's own quoting, so paths with spaces survive.
const command = isWindows ? process.env.ComSpec || 'cmd.exe' : gradlew;
const commandArgs = isWindows ? ['/d', '/s', '/c', gradlew, ...args] : args;

const child = spawn(command, commandArgs, {
  cwd: ANDROID_DIR,
  env: { ...process.env, JAVA_HOME: javaHome },
  stdio: 'inherit',
});

child.on('error', (err) => {
  console.error(`[gradle] Failed to launch Gradle: ${err.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  // Propagate faithfully. A signal death is a failure, not a success.
  if (signal) {
    console.error(`[gradle] Gradle terminated by signal ${signal}`);
    process.exit(1);
  }
  process.exit(code ?? 1);
});
