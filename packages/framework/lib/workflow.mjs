// Reads just enough of a GitHub workflow to know what starts it. Not a YAML parser: the plugin has no dependencies.

const stripComment = (line) => line.replace(/(^|\s)#.*$/, '');

/** { pull_request: {}, push: { branches: true, tags: false }, workflow_dispatch: {} } */
export function triggers(text) {
  const lines = text.split('\n').map(stripComment);
  const at = lines.findIndex((l) => /^(on|"on"|'on'):/.test(l));
  if (at < 0) return {};
  const result = {};
  const inline = lines[at].replace(/^[^:]+:/, '').trim();
  if (inline) {
    for (const name of inline
      .replace(/[[\]{}]/g, ' ')
      .split(/[\s,:]+/)
      .filter(Boolean))
      result[name] = {};
    return result;
  }
  let eventIndent = null;
  let event = null;
  for (const line of lines.slice(at + 1)) {
    if (!line.trim()) continue;
    const indent = line.search(/\S/);
    if (indent === 0) break;
    eventIndent ??= indent;
    const key = line.trim().match(/^-?\s*["']?([\w-]+)["']?\s*:?/)?.[1];
    if (indent === eventIndent) {
      event = key;
      result[event] = {};
    } else if (event && /^[\w-]+\s*:/.test(line.trim())) {
      result[event][key] = true;
    }
    if (indent === eventIndent && /\{.*\}/.test(line)) for (const k of ['branches', 'tags']) if (line.includes(`${k}:`)) result[event][k] = true;
  }
  return result;
}

const TEST_COMMAND =
  /\b(?:pnpm|npm|yarn|bun)\b[^\n&|;]*\s(?:[\w-]+:)*(?:test|check|lint|typecheck)(?::[\w-]+)?\b|\bturbo run[^\n&|;]*\b(?:test|lint|typecheck|check)\b|\bgradlew\b[^\n&|;]*\b(?:test\w*|lint\w*|check)\b|\bxcodebuild\s+test\b|\b(?:go|swift|cargo|dotnet)\s+test\b|\b(?:pytest|vitest|jest|eslint)\b/;

/** Run lines that test, lint or typecheck. */
export function testCommands(text) {
  return text
    .split('\n')
    .map((line, i) => ({ line: i + 1, text: stripComment(line).trim() }))
    .filter((l) => !/^-?\s*(name|uses|if|group|description):/.test(l.text) && TEST_COMMAND.test(l.text));
}

/** The jobs of a workflow: { name, line, text } with comments removed. */
export function jobs(text) {
  const lines = text.split('\n').map(stripComment);
  const at = lines.findIndex((l) => /^jobs:/.test(l));
  const result = [];
  let indent = null;
  for (let i = at + 1; at >= 0 && i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const here = lines[i].search(/\S/);
    if (here === 0) break;
    indent ??= here;
    if (here === indent)
      result.push({
        name: lines[i]
          .trim()
          .replace(/["']?:.*$/, '')
          .replace(/^["']/, ''),
        line: i + 1,
        text: '',
      });
    else result.at(-1).text += `${lines[i].slice(indent)}\n`;
  }
  return result;
}

/** Keys of a job itself, not of its steps. */
export const jobKey = (job, key) => {
  const first = job.text.match(/^( +)\S/)?.[1] ?? '';
  return job.text.match(new RegExp(`^${first}${key}:(.*)$`, 'm'))?.[1].trim();
};

/** What is wrong with the Xcode of a job, or null. `macos-latest` moves to a new Xcode months after Apple starts to ask for it. */
export function appleProblem(job, { sdk, xcode, runner }) {
  const use = `use \`runs-on: ${runner}\` with Xcode ${xcode}`;
  const image = [...job.text.matchAll(/(?<![\w-])macos-(latest|\d+)[\w-]*/g)].find(([, version]) => version === 'latest' || Number(version) < sdk);
  if (image) return { level: 'error', message: `runs on ${image[0]}, which has no iOS ${sdk} SDK; ${use}` };
  const old = [...job.text.matchAll(/\bXcode_(\d+)[\w.]*/g)].find(([, version]) => Number(version) < sdk);
  if (old) return { level: 'error', message: `takes ${old[0]}; ${use}` };
  if (/^xcode-/.test(jobKey(job, 'runs-on') ?? '') && !/\bXcode_\d/.test(job.text))
    return { level: 'warning', message: `takes the default Xcode of the image, which is often not the newest; set DEVELOPER_DIR to Xcode ${xcode}` };
  return null;
}
