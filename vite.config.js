import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import {install} from './storage.js'
export default defineConfig(({mode})=>({
 publicDir:mode==="cloud" ? false : "public",
 plugins:[vue(),{name:'ledger',configureServer:install,configurePreviewServer:install}],
 server:{watch:{ignored:['**/data/**']}},
 preview:{port:5173,strictPort:true},
 base:'./'
}))
