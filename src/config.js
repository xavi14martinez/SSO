const REQUIRED = [
  'sessionSecret',
  'appBaseUrl',
  'issuerUrl',
  'clientId',
  'clientSecret',
  'redirectUri',
  'tlsCertPath',
  'tlsKeyPath',
]

export function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT || 3000),
    appBaseUrl: env.APP_BASE_URL || 'https://sso-portal-web:3000',
    sessionSecret: env.SESSION_SECRET,
    issuerUrl: env.OIDC_ISSUER_URL,
    clientId: env.OIDC_CLIENT_ID,
    clientSecret: env.OIDC_CLIENT_SECRET,
    redirectUri: env.OIDC_REDIRECT_URI,
    cookieSecure: env.COOKIE_SECURE === 'true',
    tlsCertPath: env.TLS_CERT_PATH,
    tlsKeyPath: env.TLS_KEY_PATH,
  }
}

export function assertRuntimeConfig(config) {
  const missing = REQUIRED.filter((key) => !config[key])
  if (missing.length > 0) {
    throw new Error(`Falta configuración: ${missing.join(', ')}`)
  }
}
