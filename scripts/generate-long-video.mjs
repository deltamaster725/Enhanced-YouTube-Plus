import {mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
await mkdir('test-results',{recursive:true});
const result=spawnSync(process.argv[2]||'ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=0x18283f:s=160x90:r=1:d=36000','-an','-c:v','libx264','-preset','ultrafast','-crf','35','-g','60','-pix_fmt','yuv420p','-movflags','+faststart','-y','test-results/long-video.mp4'],{stdio:'inherit',windowsHide:true});
if(result.error)throw result.error;if(result.status!==0)throw new Error('FFmpeg generation failed.');
console.log('Generated real 10h MP4: test-results/long-video.mp4 (test fixture, not included in extension).');
