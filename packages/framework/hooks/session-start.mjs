// Turns the rules on when the plugin is new in the project or was updated, and says when the project differs from them. Silent in every other case.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isAdopted, isWorktree, projectState } from '../lib/connect.mjs';
import { VERSION } from '../lib/rules.mjs';

const bin = fileURLToPath(new URL('../../../bin/whiskers', import.meta.url));
const run = (dir, ...args) => spawnSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8' });

const found = projectState(process.cwd());
if (found) {
  const { dir, state } = found;
  if (state === 'current') {
    if (isAdopted(dir)) process.stdout.write(run(dir, 'check', '--brief').stdout);
  } else {
    const what = `Whiskers ${VERSION} ${state === 'connect' ? 'turned on its common rules in this project' : 'has newer common rules than this project'}.`;
    const next = 'Commit these files on their own, "Update the Whiskers rules", together with your task, and tell the owner in one line.';
    const guess = state === 'connect' ? ' In project.json the name, summary, platforms and check are a guess: correct them.' : '';
    // In the main checkout other sessions may be working, so there the agent does it in the worktree of its task.
    const done = isWorktree(dir) ? run(dir, 'sync') : null;
    if (!done)
      console.log(
        `${what} Before you change files, run \`whiskers sync\` in the folder where you work and read the Whiskers block in AGENTS.md.${guess} ${next}`,
      );
    else if (done.status === 0)
      console.log(`${what} They are written to this worktree: read the Whiskers block in AGENTS.md now, it applies.${guess} ${next}\n${done.stdout}`);
    else console.log(`${what} \`whiskers sync\` failed, tell the owner: ${done.stderr}`);
  }
}
