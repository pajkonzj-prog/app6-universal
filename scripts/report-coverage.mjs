import { createServer } from 'vite'
import db from '../src/data/symbols-master.json' with { type: 'json' }
import en from '../locales/en/symbols.json' with { type: 'json' }
import pl from '../locales/pl/symbols.json' with { type: 'json' }

const vite = await createServer({
  configFile: false, optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null },
})
try {
  const { report } = await vite.ssrLoadModule('/scripts/coverage.ts')
  console.log(JSON.stringify(report(db, en, pl), null, 2))
} finally {
  await vite.close()
}
