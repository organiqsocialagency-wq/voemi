import {build} from 'esbuild';
import {copyFile} from 'node:fs/promises';
await build({entryPoints:['src/mobile/components.jsx'],bundle:true,minify:true,format:'iife',globalName:'VoemiBits',target:['safari16','chrome110'],jsx:'automatic',outfile:'dist/mobile-components.js',define:{'process.env.NODE_ENV':'"production"'},banner:{js:"/*! React Bits by David Haz. MIT + Commons Clause. See react-bits-LICENSE.txt. Voemi paper adaptations. */"},legalComments:'eof'});

await copyFile('src/react-bits/LICENSE.md','dist/react-bits-LICENSE.txt');
