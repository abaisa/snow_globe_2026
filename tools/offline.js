// Build one portable file for play without a web server or network connection.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
import { inlinePage } from './inline.js'

const { output } = await build({
  configFile: false,
  base: './',
  logLevel: 'error',
  build: {
    write: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const html = output.find((o) => o.fileName === 'index.html').source
const style = output.find((o) => o.fileName.endsWith('.css')).source
const js = output.find((o) => o.type === 'chunk' && o.isEntry).code
const licenses = ['OFL.txt', 'third-party.txt']
  .map((name) => readFileSync('public/' + name, 'utf8'))
  .join('\n')
const page = inlinePage({
  html,
  style,
  js,
  licenses,
  readAsset: (file) => readFileSync('public/' + file),
})
mkdirSync('dist', { recursive: true })
writeFileSync('dist/Snowfall.html', page)
console.log('Offline game written to dist/Snowfall.html')
