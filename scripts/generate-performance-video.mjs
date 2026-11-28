import {mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
await mkdir('test-results',{recursive:true});
// Low-entropy media isolates extension rendering cost while still decoding 720p30.
// This is not a benchmark of complex footage or hardware video decoding.
const result=spawnSync(process.argv[2]||'ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=0x18283f:size=1280x720:rate=30:duration=600','-an','-c:v','libx264','-preset','ultrafast','-crf','32','-g','60','-pix_fmt','yuv420p','-movflags','+faststart','-y','test-results/performance-720p30.mp4'],{stdio:'inherit',windowsHide:true});
if(result.error)throw result.error;if(result.status!==0)throw new Error('Performance video generation failed.');
console.log('Generated synthetic 600s 720p30 fixture: test-results/performance-720p30.mp4.');
