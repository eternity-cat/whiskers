import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from './rules.mjs';

export const BUILD = JSON.parse(readFileSync(join(ROOT, 'rules/build-computer.json'), 'utf8'));
const SSH = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=30'];

/** Text in single quotes for PowerShell. */
const quote = (text) => `'${text.replaceAll("'", "''")}'`;

/** What goes to the build computer: files that git knows or could add, so uncommitted work too, and the client config of Firebase. Other ignored files, such as keys, stay here. */
export function filesToSend(dir) {
  const git = (...args) => execFileSync('git', ['-C', dir, 'ls-files', '-z', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0');
  const files = new Set([
    ...git('-co', '--exclude-standard'),
    ...git('-oi', '--exclude-standard', '--', ':(glob)apps/android/*/google-services.json', ':(glob)app/google-services.json'),
  ]);
  return [...files].filter((f) => f && !/^apps\/(ios|macos|apple)\//.test(f) && existsSync(join(dir, f)) && lstatSync(join(dir, f)).isFile()).sort();
}

/** The commands of one platform, for PowerShell in the root of the project. `builds` in project.json replaces the usual ones. */
export function stepsOf(p, platform, files) {
  const own = p.builds?.[platform];
  if (own) return [own].flat().map((run) => ({ run }));
  const at = files.some((f) => f.startsWith(`apps/${platform}/`)) ? `apps/${platform}` : '.';
  const inside = files.filter((f) => at === '.' || f.startsWith(`${at}/`));
  if (platform === 'android') {
    const gradle = at === '.' ? 'gradlew.bat' : `${at}/gradlew.bat`;
    if (!inside.includes(gradle)) throw new Error(`${gradle} is missing: the Gradle wrapper needs its Windows file too`);
    return [{ at, run: '.\\gradlew.bat --no-daemon --console=plain --max-workers=2 testDebugUnitTest assembleDebug' }];
  }
  const solutions = inside.filter((f) => /\.slnx?$/.test(f));
  const projects = inside.filter((f) => f.endsWith('.csproj'));
  if (solutions.length === 1)
    return [{ run: `dotnet build ${quote(solutions[0])} -c Debug` }, { run: `dotnet test ${quote(solutions[0])} -c Debug --no-build` }];
  if (!projects.length) throw new Error('no .sln or .csproj found for Windows');
  return projects.map((f) => ({ run: `dotnet ${/tests?\.csproj$/i.test(f) ? 'test' : 'build'} ${quote(f)} -c Debug` }));
}

/**
 * The script for the build computer. It has little memory, so a mutex lets only one build of any project run at a time.
 * The folder stays between builds to make the next one faster; files that left the project are removed.
 */
export function remoteScript({ name, archive, steps, clean }) {
  return `$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$archive = Join-Path $HOME ${quote(archive)}
$root = Join-Path $HOME ${quote(`${BUILD.folder}\\${name}`)}
$mutex = New-Object Threading.Mutex($false, 'Global\\whiskers-build')
$mine = $false; $code = 1
try {
  try { $mine = $mutex.WaitOne(0); if (-not $mine) { 'waiting for another build to finish'; $mine = $mutex.WaitOne(1800000) } }
  catch [Threading.AbandonedMutexException] { $mine = $true }
  if (-not $mine) { throw 'another build has been running for 30 minutes' }
  ${clean ? 'if (Test-Path $root) { cmd /c rd /s /q $root }' : ''}
  New-Item -ItemType Directory -Force $root | Out-Null
  Set-Location $root
  $free = [math]::Round((Get-PSDrive $root.Substring(0, 1)).Free / 1GB, 1)
  if ($free -lt ${BUILD.minFreeGb}) { throw "only $free GB free on the disk" }
  $old = @(); if (Test-Path .whiskers-files) { $old = Get-Content .whiskers-files -Encoding UTF8 }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::OpenRead("$archive.zip")
  try {
    foreach ($e in $zip.Entries) {
      $to = Join-Path $root $e.FullName; [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to))
      if ($e.Name) { [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $to, $true) }
    }
  } finally { $zip.Dispose() }
  $new = New-Object 'Collections.Generic.HashSet[string]'; Move-Item "$archive.txt" .whiskers-files -Force; Get-Content .whiskers-files -Encoding UTF8 | ForEach-Object { [void]$new.Add($_) }
  foreach ($f in $old) { if ($f -and -not $new.Contains($f) -and (Test-Path -LiteralPath $f -PathType Leaf)) { Remove-Item -LiteralPath $f -Force } }
  $env:JAVA_HOME = Join-Path $HOME ${quote(BUILD.jdk)}; $env:ANDROID_HOME = Join-Path $HOME ${quote(BUILD.androidSdk)}
  $env:MSBUILDDISABLENODEREUSE = '1'; $env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'; $env:CI = 'true'
  $ErrorActionPreference = 'Continue'; $code = 0
${steps
  .map(
    ({ at = '.', run }) => `  if (-not $code) {
    Set-Location (Join-Path $root ${quote(at)}); Write-Output ${quote(`> ${run}`)}
    $global:LASTEXITCODE = 0; ${run}; $ok = $?; $code = $LASTEXITCODE; if (-not $ok -and -not $code) { $code = 1 }
  }`,
  )
  .join('\n')}
} catch { Write-Output "whiskers: $_"; $code = 1 }
finally {
  Set-Location $HOME; Remove-Item "$archive.zip", "$archive.txt" -Force -ErrorAction SilentlyContinue
  if ($mine) { $mutex.ReleaseMutex() }
}
exit $code`;
}

/** Builds and tests the platforms on the build computer. Returns the list of results; throws when the computer cannot be used. */
export function build(dir, p, platforms, { clean, host = p.buildHost } = {}, log = () => {}) {
  if (!host) throw new Error('no build computer: put "buildHost": "user@computer" into project.json');
  const files = filesToSend(dir);
  const plan = platforms.map((platform) => ({ platform, steps: stepsOf(p, platform, files) }));
  const tmp = mkdtempSync(join(tmpdir(), 'whiskers-'));
  try {
    return plan.map(({ platform, steps }, i) => {
      const archive = `whiskers-${randomBytes(6).toString('hex')}`;
      const local = join(tmp, archive);
      pack(dir, files, local);
      const sent = spawnSync('scp', ['-q', ...SSH, `${local}.zip`, `${local}.txt`, `${host}:`], { encoding: 'utf8' });
      if (sent.status !== 0)
        throw new Error(`cannot reach the build computer ${host} over SSH, so ${platform} is not built: ${(sent.stderr || sent.error?.message || '').trim()}`);
      log(`== ${platform} on ${host}: ${files.length} files`);
      const script = remoteScript({ name: p.name, archive, steps, clean: clean && i === 0 });
      const encoded = Buffer.from(script, 'utf16le').toString('base64');
      const start = Date.now();
      const run = spawnSync('ssh', [...SSH, host, `powershell -NoProfile -NonInteractive -OutputFormat Text -EncodedCommand ${encoded}`], {
        stdio: ['ignore', 'inherit', 'inherit'],
      });
      if (run.status === 255 || run.status === null) throw new Error(`the connection to ${host} was lost, the result of ${platform} is unknown`);
      return { platform, ok: run.status === 0, seconds: Math.round((Date.now() - start) / 1000) };
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** <id>.zip with the files and <id>.txt with their names. Not tar.gz: tar in Windows cannot read names outside its own code page. */
function pack(dir, files, archive) {
  writeFileSync(`${archive}.txt`, files.join('\n') + '\n');
  execFileSync('tar', ['-cf', `${archive}.zip`, '--format', 'zip', '--null', '-T', '-'], {
    cwd: dir,
    input: files.join('\0') + '\0',
    env: { ...process.env, COPYFILE_DISABLE: '1', LC_ALL: 'en_US.UTF-8' },
  });
}
