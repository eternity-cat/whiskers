import { spawn } from "node:child_process";
import { open } from "node:fs/promises";
import { resolve } from "node:path";

export interface VideoFinding {
  /** An error: the file does not play everywhere or breaks a rule for a loop. A warning: look at this place. */
  level: "error" | "warning";
  /** Seconds from the start, when the finding is about one place. */
  at?: number;
  message: string;
}

export interface VideoReport {
  file: string;
  seconds: number;
  width: number;
  height: number;
  bytes: number;
  codec: string;
  /** Loudness of the whole video in LUFS and the highest peak in dBTP. Not there without sound. */
  sound?: { loudness: number; peak: number };
  findings: VideoFinding[];
  failed: boolean;
}

/** The limits of `skills/motion/video.md`. */
const LIMITS = {
  loop: { seconds: 15, bytes: 2_000_000 },
  demo: { seconds: 90, bytes: 10_000_000 },
  shortSide: 1080,
  loudness: { min: -18, max: -13 },
  peak: -1,
  blankSeconds: 0.3,
  stillSeconds: 3,
};

/** Frames are compared small and gray, ten times a second. */
const RATE = 10;
const SIDE = 256;
const FRAME = SIDE * SIDE;
/** A difference that a person sees; compression alone stays below it. */
const VISIBLE = 16;

async function run(
  command: "ffmpeg" | "ffprobe",
  args: string[],
  onData: (chunk: Buffer) => void,
): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    child.stdout.on("data", onData);
    child.stderr.on("data", (chunk: Buffer) => {
      // The summary is at the end, so a long log keeps only its tail.
      log = (log + chunk.toString()).slice(-20_000);
    });
    child.on("error", (error: NodeJS.ErrnoException) =>
      fail(
        error.code === "ENOENT"
          ? new Error(`whiskers video needs ${command}: install FFmpeg`)
          : error,
      ),
    );
    child.on("close", (code) =>
      code === 0
        ? done(log)
        : fail(new Error(`${command} cannot read this file:\n${log.trim()}`)),
    );
  });
}

interface Probe {
  streams: {
    codec_type: string;
    codec_name: string;
    pix_fmt?: string;
    width?: number;
    height?: number;
  }[];
  format: { format_name: string; duration?: string; size: string };
}

async function probe(file: string): Promise<Probe> {
  let text = "";
  await run(
    "ffprobe",
    ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
    (chunk) => (text += chunk.toString()),
  );
  return JSON.parse(text) as Probe;
}

/** In an MP4 the index (`moov`) must stand before the data (`mdat`), or the video starts late. */
async function indexIsFirst(file: string): Promise<boolean> {
  const handle = await open(file);
  try {
    const head = Buffer.alloc(16);
    for (let at = 0; ;) {
      const { bytesRead } = await handle.read(head, 0, 16, at);
      if (bytesRead < 8) return true;
      const type = head.toString("latin1", 4, 8);
      if (type === "moov") return true;
      if (type === "mdat") return false;
      const short = head.readUInt32BE(0);
      const size = short === 1 ? Number(head.readBigUInt64BE(8)) : short;
      if (size < 8) return true;
      at += size;
    }
  } finally {
    await handle.close();
  }
}

interface Stretch {
  from: number;
  to: number;
}

interface Picture {
  /** Places with one flat color and nothing on it. */
  blank: Stretch[];
  /** Places where nothing moves. */
  still: Stretch[];
  /** The last frame does not lead into the first one. */
  jump: boolean;
}

function isBlank(frame: Buffer): boolean {
  let [min, max] = [255, 0];
  for (const value of frame) {
    if (value < min) min = value;
    if (value > max) max = value;
    if (max - min > VISIBLE) return false;
  }
  return true;
}

/** A few points are enough: a cursor that moves is about ten of them. */
function differs(a: Buffer, b: Buffer): boolean {
  let points = 0;
  for (let i = 0; i < FRAME; i++)
    if (Math.abs((a[i] ?? 0) - (b[i] ?? 0)) > VISIBLE && ++points > 3)
      return true;
  return false;
}

function distance(a: Buffer, b: Buffer): number {
  let sum = 0;
  for (let i = 0; i < FRAME; i++) sum += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  return sum / FRAME;
}

async function readPicture(file: string): Promise<Picture> {
  const blank: Stretch[] = [];
  const still: Stretch[] = [];
  const steps: number[] = [];
  let first: Buffer | undefined;
  let last: Buffer | undefined;
  /** The first frame of the place where nothing has moved so far: a slow zoom differs from it sooner or later. */
  let anchor: Buffer | undefined;
  let count = 0;

  // Counted in frames, not in seconds: sums of 0.1 are not exact.
  const grow = (list: Stretch[], fresh: boolean) => {
    const open = list.at(-1);
    if (open && !fresh) open.to = count + 1;
    else list.push({ from: count, to: count + 1 });
  };
  const take = (frame: Buffer) => {
    if (isBlank(frame)) grow(blank, blank.at(-1)?.to !== count);
    const moved = !anchor || differs(anchor, frame);
    if (moved) anchor = frame;
    grow(still, moved);
    if (last) steps.push(distance(last, frame));
    first ??= frame;
    last = frame;
    count++;
  };

  let rest = Buffer.alloc(0);
  await run(
    "ffmpeg",
    // prettier-ignore
    ["-v", "error", "-i", file, "-map", "0:v:0", "-vf", `fps=${RATE},scale=${SIDE}:${SIDE}:flags=area,format=gray`, "-f", "rawvideo", "-"],
    (chunk) => {
      rest = Buffer.concat([rest, chunk]);
      while (rest.length >= FRAME) {
        take(Buffer.from(rest.subarray(0, FRAME)));
        rest = rest.subarray(FRAME);
      }
    },
  );
  const usual = steps.sort((a, b) => a - b)[Math.floor(steps.length / 2)] ?? 0;
  const inSeconds = (list: Stretch[], over: (frames: number) => boolean) =>
    list
      .filter(({ from, to }) => over(to - from))
      .map(({ from, to }) => ({ from: from / RATE, to: to / RATE }));
  return {
    blank: inSeconds(blank, (n) => n >= LIMITS.blankSeconds * RATE),
    still: inSeconds(still, (n) => n > LIMITS.stillSeconds * RATE),
    jump: !!first && !!last && distance(first, last) > Math.max(2, usual * 3),
  };
}

async function readSound(
  file: string,
): Promise<{ loudness: number; peak: number }> {
  const log = await run(
    "ffmpeg",
    // prettier-ignore
    ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:0", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"],
    () => undefined,
  );
  const summary = log.slice(log.lastIndexOf("Summary:"));
  const number = (pattern: RegExp) => {
    const text = pattern.exec(summary)?.[1];
    if (!text) throw new Error("ffmpeg did not measure the sound");
    return text === "-inf" ? -Infinity : Number(text);
  };
  return {
    loudness: number(/I:\s+(-?[\d.]+|-inf) LUFS/),
    peak: number(/Peak:\s+(-?[\d.]+|-inf) dBFS/),
  };
}

/** Checks a finished video: does it play everywhere, is something empty or frozen, is the sound too loud. */
export async function checkVideo(
  target: string,
  { loop = false }: { loop?: boolean } = {},
): Promise<VideoReport> {
  const file = resolve(target);
  const { streams, format } = await probe(file);
  const video = streams.find((s) => s.codec_type === "video");
  if (!video) throw new Error("There is no picture in this file");
  const audio = streams.some((s) => s.codec_type === "audio");
  const [width, height] = [video.width ?? 0, video.height ?? 0];
  const seconds = Number(format.duration ?? 0);
  const bytes = Number(format.size);
  const limits = loop ? LIMITS.loop : LIMITS.demo;

  const findings: VideoFinding[] = [];
  const add = (level: VideoFinding["level"], message: string, at?: number) =>
    findings.push({ level, message, ...(at === undefined ? {} : { at }) });

  if (["vp8", "vp9", "av1"].includes(video.codec_name))
    add(
      "warning",
      `${video.codec_name} does not play everywhere: give an H.264 file too`,
    );
  else if (video.codec_name !== "h264")
    add("error", `${video.codec_name} does not play everywhere: use H.264`);
  else if (!["yuv420p", "yuvj420p"].includes(video.pix_fmt ?? ""))
    add(
      "error",
      `${video.pix_fmt ?? "This pixel format"} does not play everywhere: use -pix_fmt yuv420p`,
    );
  if (format.format_name.includes("mp4") && !(await indexIsFirst(file)))
    add("warning", "The video starts late: use -movflags +faststart");
  if (bytes > limits.bytes)
    add(
      "warning",
      `${(bytes / 1e6).toFixed(1)} MB, the limit is ${limits.bytes / 1e6} MB`,
    );
  if (seconds > limits.seconds + 0.5)
    add(
      "warning",
      `${seconds.toFixed(0)} seconds, the limit is ${limits.seconds}`,
    );
  if (!loop && Math.min(width, height) < LIMITS.shortSide)
    add(
      "warning",
      `${width}×${height}: the short side is less than ${LIMITS.shortSide}`,
    );

  const picture = await readPicture(file);
  for (const { from, to } of picture.blank)
    add(
      "warning",
      from === 0
        ? `The video starts with ${(to - from).toFixed(1)} s of an empty picture`
        : `An empty picture for ${(to - from).toFixed(1)} s`,
      from,
    );
  for (const { from, to } of picture.still)
    // An empty place is already named above.
    if (!picture.blank.some((b) => b.from <= from && b.to >= to))
      add("warning", `Nothing moves for ${(to - from).toFixed(1)} s`, from);
  if (loop && picture.jump)
    add("warning", "The end does not meet the start: the loop jumps");

  let sound: VideoReport["sound"];
  if (loop && audio)
    add("error", "A loop has no sound: remove the sound track with -an");
  else if (audio) {
    sound = await readSound(file);
    const { loudness, peak } = sound;
    const { min, max } = LIMITS.loudness;
    if (loudness <= -70) add("warning", "The sound track is silent");
    else if (loudness > max || loudness < min)
      add(
        "warning",
        `The sound is too ${loudness > max ? "loud" : "quiet"}: ${loudness} LUFS, aim at -16 to -14`,
      );
    if (peak > LIMITS.peak)
      add(
        "warning",
        `The loudest moment is ${peak} dBTP, keep it below ${LIMITS.peak}`,
      );
  }
  return {
    file: target,
    seconds,
    width,
    height,
    bytes,
    codec: video.codec_name,
    ...(sound ? { sound } : {}),
    findings,
    failed: findings.some((f) => f.level === "error"),
  };
}
