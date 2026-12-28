# Portal SSO

Portal interno de demostración para el TFM. El navegador solo presenta las vistas. Express mantiene la sesión, valida los tokens de Keycloak y aplica los permisos. Hay dos perfiles ficticios: `user` y `admin`.

La alta disponibilidad no forma parte de este entorno. En la memoria queda como análisis.

## Alcance académico y seguridad

Este repositorio forma parte de un proyecto académico y está diseñado exclusivamente para reproducir un entorno local de demostración de autenticación SSO.

Se incluyen deliberadamente certificados, claves privadas y credenciales de prueba para que cualquier persona pueda clonar el repositorio y reproducir el laboratorio sin tener que generar previamente su propia infraestructura criptográfica.

Estos elementos:

- Son exclusivos de este laboratorio académico.
- No deben utilizarse en producción.
- No deben reutilizarse en otros proyectos.
- No representan credenciales de servicios reales.
- No deben instalarse en equipos ni redes de terceros.

La CA incluida es una autoridad certificadora de laboratorio. Su clave privada permite emitir nuevos certificados para este entorno.

La confianza en esta CA debe limitarse a las máquinas utilizadas para reproducir la práctica. Al terminar, se recomienda retirar su certificado del almacén de autoridades de confianza del sistema.

## Resolución de nombres (`/etc/hosts`)

El proyecto asume que **sistemas** ha configurado el fichero de hosts de la máquina donde corres el portal y el navegador. Sin estas entradas, **no funcionará**: los certificados y las URLs del realm apuntan a estos nombres, no a `localhost`.

Tiene que existir exactamente:

```text
127.0.0.1 sso-portal-web sso-portal-login
```

- `sso-portal-web` → portal Express en el host (`https://sso-portal-web:3000`).
- `sso-portal-login` → proxy Apache/Keycloak en Docker (`https://sso-portal-login:8443`).

Tanto el navegador como Node (backend OIDC hacia Keycloak) deben resolver esos nombres a `127.0.0.1`. El repositorio no incluye atajos para sustituir `/etc/hosts`.

## Arranque

Hace falta Docker y Node.js 20 o superior.

1. Copia la configuración y revisa que `.env` define `TLS_CERT_PATH` y `TLS_KEY_PATH` (obligatorios: sin ellos el portal no arranca; en `.env.example` apuntan a `certs/web.crt` y `certs/web.key`).
2. Confía en la CA de laboratorio en el **navegador** (y en el sistema si hace falta):
   - **macOS:**  
     `sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain certs/ca.crt`
   - **Linux:** importa `certs/ca.crt` en el almacén de confianza de tu distribución (p. ej. `update-ca-certificates` o el gestor de certificados del escritorio).
3. Instala dependencias y levanta Docker **esperando** a que los servicios estén listos; Keycloak tarda unos segundos en publicar OIDC. Si `npm start` se ejecuta antes, la discovery falla y el proceso termina.
4. Con Docker en marcha, arranca el portal en el host.

```bash
cp .env.example .env
npm install
docker compose up --wait
npm start
```

`npm start` usa `NODE_EXTRA_CA_CERTS=certs/ca.crt` para que Express confíe en el certificado del login al hablar con el proxy. El navegador sigue necesitando confiar en `certs/ca.crt` por separado.

Keycloak no se publica en el host. Apache termina TLS en `https://sso-portal-login:8443` y reenvía a Keycloak por HTTPS dentro de Compose (`https://keycloak:8443`). El portal queda en `https://sso-portal-web:3000`. La consola de Keycloak usa `admin` / `admin` (`https://sso-portal-login:8443`). Esa cuenta no entra en el portal. El secreto del cliente y las contraseñas siguientes solo sirven para desarrollo.

| Usuario | Contraseña | Perfil |
| --- | --- | --- |
| `belenArellano` | `belenArellano` | `user`: avisos del equipo |
| `davidValentin` | `davidValentin` | `user`: avisos del equipo |
| `miguelGuerrero` | `miguelGuerrero` | `admin`: avisos y directorio |
| `xaviMartinez` | `xaviMartinez` | `admin`: avisos y directorio |

El secreto `dev-only-portal-secret` está en `.env` porque lo usa el backend, y también en `keycloak/realm-sso-portal.json` porque Keycloak importa el realm desde ese fichero. Si se cambia uno, hay que cambiar el otro.

La aplicación se ejecuta en el host, no dentro de Compose. Así el navegador y Express usan el mismo emisor: `https://sso-portal-login:8443/realms/sso-portal`.

Si cambias URLs en `keycloak/realm-sso-portal.json` y Keycloak ya había importado el realm, el dato viejo queda en el volumen. Para forzar la reimportación:

```bash
docker compose down -v
docker compose up --wait
```

## Qué comprobar

- Sin sesión, `/app` redirige a `/login` y desde ahí a Keycloak. `/api/avisos` responde 401.
- `belenArellano` y `davidValentin` ven los avisos y un enlace a la zona de administración. `/api/admin/usuarios` y `/admin` responden 403.
- `miguelGuerrero` y `xaviMartinez` ven los avisos y el directorio. El enlace a la zona de administración no se muestra, porque esa información ya está en la página.
- Cerrar sesión termina la sesión del portal y la de Keycloak.
- Con Keycloak parado (`docker compose stop`), Identificarse muestra el aviso de proveedor no disponible y no se crea sesión.

Comprobación del emisor (stack Docker y `npm start` en marcha, con `/etc/hosts` correcto):

```bash
curl -s --cacert certs/ca.crt \
  https://sso-portal-login:8443/realms/sso-portal/.well-known/openid-configuration \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["issuer"])'
```

Debe imprimir `https://sso-portal-login:8443/realms/sso-portal`.

```bash
npm test
```

Las pruebas no levantan Keycloak. Cubren el acceso sin sesión, los dos perfiles, el cierre de sesión, un `state` que no coincide y un access token inválido, de otro cliente o caducado.

## HTTPS

Los certificados **van incluidos en el repositorio**; no hay scripts de generación ni pasos para crearlos tras el clon. Solo hay que confiar en `ca.crt` en el navegador (apartado de arranque).

En `certs/`, solo para este entorno local:

| Fichero | Uso |
| --- | --- |
| `ca.crt` | CA de laboratorio (confianza del navegador y `NODE_EXTRA_CA_CERTS`) |
| `ca.key` | Clave privada de la CA de laboratorio, necesaria para reproducir y emitir certificados del entorno académico. |
| `web.crt`, `web.key` | TLS del portal Express (`TLS_CERT_PATH` / `TLS_KEY_PATH`) |
| `login.crt`, `login.key` | TLS de Apache y Keycloak (SAN: `sso-portal-login`, `keycloak`) |

Apache publica solo `127.0.0.1:8443`. Keycloak arranca con `start-dev`, escucha HTTPS en la red de Compose y tiene `--proxy-headers=xforwarded` y `--hostname=https://sso-portal-login:8443`. El proxy envía `X-Forwarded-Proto`, `X-Forwarded-Port` y `X-Forwarded-Host` para que el emisor de los tokens sea la dirección HTTPS pública.

La cookie de sesión es `HttpOnly`, `SameSite=Lax` y `Secure` (`COOKIE_SECURE=true` en `.env`). Una CA de laboratorio no sustituye a una autoridad pública: el navegador solo confía en ella después de importarla.

## Flujo

1. `/login` guarda `state`, `nonce` y el verificador PKCE en la sesión y redirige a Keycloak.
2. `/callback` comprueba el `state`, canjea el código con el secreto del cliente y el verificador, y valida el ID token y la firma del access token.
3. La cookie guarda la identidad y los roles. El ID token se conserva solo en el servidor para el cierre de sesión. El navegador no recibe los tokens.
4. Cada operación protegida vuelve a comprobar la sesión y el rol en Express.

