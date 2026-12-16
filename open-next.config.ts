import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache'

// O app não usa revalidação (nem revalidatePath, nem ISR): as páginas estáticas
// são geradas no build e servidas dos arquivos do próprio Worker, sem R2 nem KV.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
})
