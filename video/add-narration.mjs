import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const [kind, recording] = process.argv.slice(2);
if (!['process', 'trailer'].includes(kind) || !recording) {
  console.error('Usage: node add-narration.mjs <process|trailer> <recording-file>');
  process.exit(1);
}

const video = resolve('out', kind + '.mp4');
const output = resolve('out', kind + '-narrated.mp4');
const encoder = process.env.WEDDING_FFMPEG_PATH || 'ffmpeg';
const result = spawnSync(encoder, [
  '-hide_banner', '-v', 'error', '-n',
  '-i', video, '-i', resolve(recording),
  '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
  '-af', 'highpass=f=75,loudnorm=I=-16:TP=-1.5:LRA=11,apad',
  '-shortest', '-movflags', '+faststart', output,
], { stdio: 'inherit' });

if (result.error) console.error(result.error.message);
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(output);
