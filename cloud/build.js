import {build} from 'esbuild'
import fs from 'node:fs'
const seed=fs.readFileSync('src/template.md','utf8')
await build({entryPoints:['cloud/worker.js'],bundle:true,format:'esm',outfile:'dist/_worker.js',define:{SEED:JSON.stringify(seed)}})
