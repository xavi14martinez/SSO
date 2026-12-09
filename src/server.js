import fs from 'node:fs'
import https from 'node:https'
import { createApp } from './app.js'
import { createOidcClient } from './auth/oidc.js'
import { assertRuntimeConfig, loadConfig } from './config.js'
import { loadEnvFile } from './env.js'

loadEnvFile()
const config = loadConfig()
assertRuntimeConfig(config)

const oidc = await createOidcClient(config)
const app = createApp({ config, oidc })

if (config.tlsCertPath && config.tlsKeyPath) {
  const tls = {
    cert: fs.readFileSync(config.tlsCertPath),
    key: fs.readFileSync(config.tlsKeyPath),
  }
  https.createServer(tls, app).listen(config.port, () => {
    console.log(`Portal en ${config.appBaseUrl}`)
  })
} else {
  app.listen(config.port, () => {
    console.log(`Portal en ${config.appBaseUrl}`)
  })
}
