import {build} from 'esbuild';
await build({stdin:{contents:"export {validateDocument} from './src/chapters';export {validateLocalization} from './src/localization';",resolveDir:process.cwd()},outfile:'server/generated/validators.mjs',bundle:true,format:'esm',platform:'node',target:'node24'});
