# Portal SSO

Portal interno de demostración para el TFM. El navegador solo presenta las vistas. Express mantiene la sesión, valida los tokens de Keycloak y aplica los permisos. Hay dos perfiles ficticios: `user` y `admin`.

La alta disponibilidad no forma parte de este entorno. En la memoria queda como análisis.

## Arranque

Hace falta Docker y Node.js 20 o superior.

```bash
cp .env.example .env
sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain certs/ca.crt
docker compose up
npm install
npm start
```

El navegador tiene que confiar en `certs/ca.crt`. Sin ese paso, tanto el portal como Keycloak muestran un aviso de certificado. `npm start` arranca Express con `NODE_EXTRA_CA_CERTS=certs/ca.crt` para que el backend acepte el mismo certificado al hablar con el proxy.

Keycloak no se publica en el host. Apache termina TLS en `https://localhost:8443` y reenvía a Keycloak por HTTP dentro de Compose. El portal queda en `https://localhost:3000`. La consola de Keycloak usa `admin` / `admin` (`https://localhost:8443`). Esa cuenta no entra en el portal. El secreto del cliente y las contraseñas siguientes solo sirven para desarrollo.

| Usuario | Contraseña | Perfil |
| --- | --- | --- |
| `belenArellano` | `belenArellano` | `user`: avisos del equipo |
| `davidValentin` | `davidValentin` | `user`: avisos del equipo |
| `miguelGuerrero` | `miguelGuerrero` | `admin`: avisos y directorio |
| `xaviMartinez` | `xaviMartinez` | `admin`: avisos y directorio |

El secreto `dev-only-portal-secret` está en `.env` porque lo usa el backend, y también en `keycloak/realm-sso-portal.json` porque Keycloak importa el realm desde ese fichero. Si se cambia uno, hay que cambiar el otro.

La aplicación se ejecuta en el host, no dentro de Compose. Así el navegador y Express usan el mismo emisor: `https://localhost:8443/realms/sso-portal`. Si el realm ya se había importado con las direcciones HTTP, hay que recrear el contenedor de Keycloak para que vuelva a leer el fichero.

## Qué comprobar

- Sin sesión, `/app` redirige a `/login` y desde ahí a Keycloak. `/api/avisos` responde 401.
- `belenArellano` y `davidValentin` ven los avisos y un enlace a la zona de administración. `/api/admin/usuarios` y `/admin` responden 403.
- `miguelGuerrero` y `xaviMartinez` ven los avisos y el directorio. El enlace a la zona de administración no se muestra, porque esa información ya está en la página.
- Cerrar sesión termina la sesión del portal y la de Keycloak.
- Con Keycloak parado (`docker compose stop`), Identificarse muestra el aviso de proveedor no disponible y no se crea sesión.

```bash
npm test
```

Las pruebas no levantan Keycloak. Cubren el acceso sin sesión, los dos perfiles, el cierre de sesión, un `state` que no coincide y un access token inválido, de otro cliente o caducado.

## HTTPS

`certs/` incluye la CA de pruebas, el certificado de `localhost` y las claves privadas. Solo sirven para este entorno local. Apache y Express usan ese certificado.

Apache publica solo `127.0.0.1:8443`. Keycloak arranca con `start-dev`, escucha HTTP en la red de Compose y tiene `--proxy-headers=xforwarded` y `--hostname=https://localhost:8443`. El proxy envía `X-Forwarded-Proto`, `X-Forwarded-Port` y `X-Forwarded-Host` para que el emisor de los tokens sea la dirección HTTPS.

La cookie de sesión es `HttpOnly`, `SameSite=Lax` y `Secure`. Una CA de laboratorio no sustituye a una autoridad pública: el navegador solo confía en ella después de importarla.

## Flujo

1. `/login` guarda `state`, `nonce` y el verificador PKCE en la sesión y redirige a Keycloak.
2. `/callback` comprueba el `state`, canjea el código con el secreto del cliente y el verificador, y valida el ID token y la firma del access token.
3. La cookie guarda la identidad y los roles. El ID token se conserva solo en el servidor para el cierre de sesión. El navegador no recibe los tokens.
4. Cada operación protegida vuelve a comprobar la sesión y el rol en Express.
