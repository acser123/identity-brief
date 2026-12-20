const fs = require('node:fs')
const seed = fs.existsSync('initial-signals.json')
  ? JSON.parse(fs.readFileSync('initial-signals.json', 'utf8'))
  : []
const worker = fs.readFileSync('server.mjs', 'utf8')
  .replace('INITIAL_RECORDS', () => JSON.stringify(seed))
  .replace('HTML_CONTENT', () => JSON.stringify(fs.readFileSync('index.html', 'utf8')))
fs.mkdirSync('dist/server', {recursive:true})
fs.writeFileSync('dist/server/index.js', worker)
