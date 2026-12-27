import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { checkVideo } from "../src/index.js";

const found = spawnSync("ffmpeg", ["-version"]).status === 0;

// On a computer without FFmpeg these tests are left out; in CI they must run.
describe.skipIf(!found && !process.env.CI)("a finished video", () => {
  const dir = mkdtempSync(join(tmpdir(), "whiskers-video-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const make = (name: string, ...args: string[]) => {
    const file = join(dir, name);
    const { status, stderr } = spawnSync(
      "ffmpeg",
      ["-v", "error", "-y", ...args, file],
      { encoding: "utf8" },
    );
    if (status !== 0) throw new Error(stderr);
    return file;
  };
  const picture = (source: string) => ["-f", "lavfi", "-i", source];
  const h264 = ["-c:v", "libx264", "-preset", "ultrafast"];
  const good = [...h264, "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
  const messages = async (file: string, loop = false) =>
    (await checkVideo(file, { loop })).findings.map((f) => f.message);

  it("says nothing about a good video", async () => {
    const file = make(
      "good.mp4",
      ...picture("testsrc2=s=1920x1080:r=30:d=4"),
      ...picture("sine=f=440:d=4"),
      ...["-af", "volume=5.5dB", "-ac", "2"],
      ...good,
    );
    const report = await checkVideo(file);
    expect(report.findings).toEqual([]);
    expect(report.failed).toBe(false);
    expect(report.sound?.loudness).toBeGreaterThan(-18);
  });

  it("finds an empty start, a frozen place and loud sound", async () => {
    const file = make(
      "bad.mp4",
      ...picture("color=white:s=1920x1080:r=30:d=1"),
      ...picture("testsrc2=s=1920x1080:r=30:d=2"),
      ...picture("smptebars=s=1920x1080:r=30:d=4"),
      ...picture("sine=f=440:d=7"),
      ...["-filter_complex", "[0][1][2]concat=n=3:v=1[v];[3]volume=18dB[a]"],
      ...["-map", "[v]", "-map", "[a]"],
      ...good,
    );
    const { findings, failed } = await checkVideo(file);
    expect(findings).toEqual([
      expect.objectContaining({
        at: 0,
        message: "The video starts with 1.0 s of an empty picture",
      }),
      expect.objectContaining({
        at: 3,
        message: "Nothing moves for 4.0 s",
      }),
      expect.objectContaining({
        message: expect.stringContaining("too loud") as string,
      }),
      expect.objectContaining({
        message: expect.stringContaining("dBTP") as string,
      }),
    ]);
    expect(failed).toBe(false);
  });

  it("does not call a slow zoom or a moving cursor frozen", async () => {
    const cursor = make(
      "cursor.mp4",
      ...picture("smptebars=s=1920x1080:r=30:d=5"),
      ...picture("color=black:s=24x32:r=30:d=5"),
      ...["-filter_complex", "overlay=x=200+t*60:y=300"],
      ...good,
    );
    expect(await messages(cursor)).toEqual([]);
    const zoom = make(
      "zoom.mp4",
      ...picture("smptebars=s=1920x1080:r=30:d=5"),
      ...["-vf", "zoompan=z='1+on*0.0005':d=1:s=1920x1080:fps=30"],
      ...good,
    );
    expect(await messages(zoom)).toEqual([]);
  });

  it("fails on a format that does not play everywhere", async () => {
    const file = make(
      "format.mp4",
      ...picture("testsrc2=s=1280x720:r=30:d=1"),
      ...[...h264, "-pix_fmt", "yuv444p"],
    );
    const { findings, failed } = await checkVideo(file);
    expect(failed).toBe(true);
    expect(findings.map((f) => f.message)).toEqual([
      expect.stringContaining("yuv444p"),
      expect.stringContaining("+faststart"),
      expect.stringContaining("1280×720"),
    ]);
  });

  it("checks a loop: no sound, and the end meets the start", async () => {
    const box = (x: string) => [
      ...picture("color=white:s=640x360:r=30:d=4"),
      ...picture("color=navy:s=200x200:r=30:d=4"),
      ...["-filter_complex", `overlay=x='${x}':y=80`],
      ...good,
    ];
    const smooth = make("smooth.mp4", ...box("220-200*cos(PI*t/2)"));
    expect(await messages(smooth, true)).toEqual([]);
    const jump = make("jump.mp4", ...box("t*110"));
    expect(await messages(jump, true)).toEqual([
      expect.stringContaining("the loop jumps"),
    ]);
    const sound = make(
      "sound.mp4",
      ...picture("testsrc2=s=640x360:r=30:d=1"),
      ...picture("sine=d=1"),
      ...good,
    );
    expect((await checkVideo(sound, { loop: true })).failed).toBe(true);
  });

  it("explains a file that is not a video", async () => {
    await expect(checkVideo(import.meta.filename)).rejects.toThrow(
      /cannot read this file|no picture/,
    );
  });
});
