# Delicias De Lo Errazuriz — Backend (Spring Boot)

API REST con autenticación JWT para la tienda de pizzas. El frontend (Next.js) está en la carpeta `delicias-tienda`.

> La explicación técnica detallada (modelo de datos, lógica de negocio, Swagger, seguridad JWT, integración) está en
> [`DOCUMENTACION.md`](DOCUMENTACION.md). Este archivo es la guía práctica: cómo arrancarlo, probarlo y presentarlo.

## Índice
1. [Requisitos](#1-requisitos)
2. [Arrancar el backend](#2-arrancar-el-backend)
3. [Probar con Swagger](#3-probar-con-swagger-incluye-authorize)
4. [Conectar y probar el frontend](#4-conectar-y-probar-el-frontend)
5. [Dónde está el menú y cómo agregar una pizza](#5-dónde-está-el-menú-y-cómo-agregar-una-pizza)
6. [Endpoints y permisos](#6-endpoints-y-permisos)
7. [Guion para la presentación](#7-guion-para-la-presentación)
8. [Estructura del código](#8-estructura-del-código)
9. [Solución de problemas](#9-solución-de-problemas)

---

## 1. Requisitos
- **Java 17 o superior** (comprobar con `java -version`).
- **Maven 3.9+** (comprobar con `mvn -v`). En Windows, la variable `JAVA_HOME` debe apuntar a la carpeta del JDK, sin `\bin` al final.
- **Opcional, XAMPP:** solo si quieres usar MySQL y ver las tablas en phpMyAdmin.

## 2. Arrancar el backend

Abre una terminal **dentro de la carpeta `delicias-backend`**.

**Primera vez (o si hubo errores de compilación):**
```powershell
mvn clean package -DskipTests
```
Debe terminar con `BUILD SUCCESS`.

### Opción A: sin XAMPP (base H2, la más simple)
```powershell
mvn spring-boot:run
```
Los datos se guardan en un archivo local (`data/deliciasdb`). No necesita instalar nada.

### Opción B: con XAMPP (MySQL)
1. Abre el **XAMPP Control Panel** y pulsa **Start** en **MySQL**.
2. Ejecuta:
   ```powershell
   mvn spring-boot:run "-Dspring-boot.run.profiles=mysql" "-Dspring-boot.run.arguments=--spring.datasource.password="
   ```
   XAMPP usa el usuario `root` **sin contraseña**; por eso se pasa la contraseña vacía. Si tu MySQL usa otro puerto, agrega `--DB_PORT=3307` a los argumentos.
3. La base de datos `delicias` y sus tablas se crean solas. Se ven en http://localhost/phpmyadmin.

### Cómo saber que arrancó bien
En la consola aparece `Menú inicial cargado: 7 pizzas` (solo la primera vez) y `Started DeliciasBackendApplication`.
La terminal queda ocupada mostrando los logs: **no la cierres** mientras uses el sistema. Para apagarlo, presiona **Ctrl + C**.

> **Puerto:** el backend usa el **8080** por defecto. Si en los logs ves otro (por ejemplo `Tomcat started on port 8081`),
> usa ese puerto en todas las direcciones de este documento y en el `.env.local` del frontend.

### Usuario administrador inicial
Al arrancar se crea: **`admin@delicias.cl` / `Admin123!`**. Cámbialo con las variables de entorno `ADMIN_EMAIL` y `ADMIN_PASSWORD`
antes del primer arranque. En producción define también `JWT_SECRET` (mínimo 32 caracteres aleatorios).

### Direcciones útiles
| Qué | Dirección |
|---|---|
| Swagger UI | http://localhost:8080/swagger-ui.html |
| Especificación OpenAPI (JSON) | http://localhost:8080/v3/api-docs |
| Estado del backend y de la BD | http://localhost:8080/api/estado |
| Consola H2 (solo opción A) | http://localhost:8080/h2-console — URL JDBC `jdbc:h2:file:./data/deliciasdb`, usuario `sa`, contraseña vacía |

## 3. Probar con Swagger (incluye Authorize)

Abre http://localhost:8080/swagger-ui.html. Para cada endpoint: haz clic, pulsa **Try it out**, rellena y pulsa **Execute**.
El resultado aparece en **Responses** con el código de estado.

### 3.1 Sin sesión
- `GET /api/estado` → **200** con `"baseDeDatos": "UP"` (comprueba la conexión a la base de datos).
- `GET /api/pizzas` → **200** con las 7 pizzas (el menú es público).
- `POST /api/pizzas` → **401** (escribir exige sesión).

### 3.2 Iniciar sesión y usar Authorize
1. `POST /api/auth/login` con:
   ```json
   {"email": "admin@delicias.cl", "password": "Admin123!"}
   ```
   Responde **200** con un `accessToken` (dura 15 min) y un `refreshToken` (dura 7 días). Copia el `accessToken` (el texto largo, sin comillas).
2. Pulsa el botón **Authorize** (arriba a la derecha, con un candado). Pega el token **sin escribir "Bearer"**, pulsa **Authorize** y **Close**.
3. Ya puedes usar los endpoints protegidos. Si pasan más de 15 minutos y vuelve el 401, repite el login.

### 3.3 CRUD de pizzas (como administrador)
| Operación | Endpoint | Resultado esperado |
|---|---|---|
| Crear | `POST /api/pizzas` (cuerpo de ejemplo ya relleno) | **201** |
| Leer | `GET /api/pizzas` y `GET /api/pizzas/{id}` | **200** |
| Actualizar | `PUT /api/pizzas/{id}` | **200** |
| Eliminar | `DELETE /api/pizzas/{id}` | **204**; luego `GET` de ese id da **404** |

### 3.4 Roles: administrador contra cliente
1. `POST /api/auth/register` con `{"nombre":"Ana","email":"ana@correo.cl","password":"Pizza1234"}` → **201** (queda con rol `CLIENTE`).
2. **Authorize → Logout**, y pega el `accessToken` de Ana.
3. `POST /api/pizzas` ahora responde **403** (tiene sesión, pero su rol no alcanza).
4. `GET /api/auth/me` → **200** con los datos de Ana.

### 3.5 Pedidos y reglas de negocio
Con el token de Ana (el correo del pedido debe ser el de su cuenta):
```json
{
  "cliente": {
    "nombre": "Ana", "apellidos": "Pérez", "telefono": "+56912345678",
    "email": "ana@correo.cl", "direccion": "Av. Apoquindo 4500"
  },
  "items": [{ "pizzaId": 1, "cantidad": 2 }]
}
```
- `POST /api/pedidos` → **201**, `"estado": "PENDIENTE"`, `"total": 17980` (el servidor calcula el total).
- `GET /api/pedidos/mis-pedidos` → solo los pedidos de Ana.
- Con el token del **administrador**:
  - `PATCH /api/pedidos/{id}/estado` con `{"estado":"ENTREGADO"}` → **409** (no se puede saltar de PENDIENTE a ENTREGADO).
  - El mismo endpoint con `{"estado":"EN_PREPARACION"}` → **200**.
  - `DELETE /api/pizzas/1` → **409** (la pizza ya tiene pedidos; se recomienda marcarla `disponible: false`).
- `POST /api/pizzas` con `"precio": 0` → **400** con el detalle del campo inválido.

### 3.6 Renovación y cierre de sesión
- `POST /api/auth/refresh` con `{"refreshToken": "<el refreshToken>"}` → **200** con un par nuevo de tokens.
- Repetir con el mismo refresh token ya usado → **401** (cada uno sirve una sola vez; si se reutiliza, se cierran todas las sesiones del usuario).
- `POST /api/auth/logout` con el refresh token → **204**; después ya no se puede renovar con él.

### 3.7 Tests automáticos
```powershell
mvn test
```
Verifican el CRUD, las reglas de negocio, los roles, los tokens falsos, expirados o firmados con otra clave, la rotación del refresh token y el bloqueo de cuenta.
`BUILD SUCCESS` es buena evidencia para la presentación.

## 4. Conectar y probar el frontend

### 4.1 Preparar el frontend
Copia los archivos de la carpeta `frontend-cambios` sobre tu proyecto `delicias-tienda`, respetando las rutas (ver `LEEME.txt`):

- **Nuevos:** `lib/api.ts`, `lib/session.ts`, `app/login/page.tsx`, `app/mis-pedidos/page.tsx`, `test/auth.test.ts`, `.env.local.example`
- **Modificados:** `app/layout.tsx`, `app/page.tsx`, `app/menu/page.tsx`, `app/comprar/page.tsx`, `test/menu.test.tsx`

Luego, en la raíz de `delicias-tienda`, copia `.env.local.example` como `.env.local`:
```
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```
Cambia el `8080` si tu backend usa otro puerto. Ya no hace falta `json-server`.

### 4.2 Arrancar (dos terminales a la vez)
```powershell
# Terminal 1: backend (debe seguir corriendo)
cd delicias-backend
mvn spring-boot:run

# Terminal 2: frontend
cd delicias-tienda
npm install        # solo la primera vez
npm run dev
```
Abre http://localhost:3000. Si cambias `.env.local`, detén `npm run dev` con Ctrl + C y vuélvelo a arrancar.

### 4.3 Qué comprobar
1. **Menú desde la API:** Inicio y Menú muestran las pizzas que vienen de la base de datos. Con F12 → **Network** se ve `GET .../api/pizzas` con estado 200.
2. **Prueba de conexión real:** apaga el backend (Ctrl + C) y recarga el menú. Debe aparecer un mensaje rojo "No se pudo conectar con el servidor". Vuelve a encenderlo y recarga: las pizzas regresan.
3. **Checkout protegido:** agrega una pizza al carrito y pulsa **Proceder al Pago**. Sin sesión, te lleva a `/login`.
4. **Registro y compra:** regístrate (contraseña de mínimo 8 caracteres, con letra y número). Vuelve al checkout, donde el correo aparece fijo (el servidor exige que coincida con tu cuenta). Pulsa **Confirmar y Pagar**: aparece el número de pedido.
5. **Token en la petición:** en Network, la petición `pedidos` lleva la cabecera `Authorization: Bearer ...`. La de `pizzas` no (el menú es público).
6. **Mis pedidos:** la página muestra el pedido recién hecho.
7. **Ver el mismo pedido en el backend:** en Swagger, con el token de administrador, `GET /api/pedidos` lo lista. En phpMyAdmin (o en la consola H2), la tabla `pedidos` lo muestra con el mismo total.
8. **Salir:** el botón **Salir** cierra la sesión; `/mis-pedidos` vuelve a pedir iniciar sesión.

> **Authorize de Swagger y el frontend son sesiones independientes.** Swagger guarda su token solo en su pestaña, y el frontend guarda el suyo en el navegador
> (F12 → Application → Local Storage → clave `delicias_sesion`). Lo que comparten es el backend, que aplica las mismas reglas a ambos.

## 5. Dónde está el menú y cómo agregar una pizza

### 5.1 Dónde está almacenado
El menú vive en la **base de datos**, en la tabla `pizzas`. El archivo `db.json` ya no se usa.

| Parte | Archivo (`src/main/java/cl/delicias/backend/`) | Qué hace |
|---|---|---|
| Tabla | `model/Pizza.java` | Define la tabla `pizzas` (nombre, descripción, precio, imagen, disponible) |
| Carga inicial | `config/DataInitializer.java` | Contiene las 7 pizzas originales; las inserta la primera vez, **solo si la tabla está vacía** |
| Consultas | `repository/PizzaRepository.java` | Lee y busca en la tabla |
| Reglas | `service/PizzaService.java` | Validaciones (por ejemplo, nombres no repetidos) |
| Endpoints | `controller/PizzaController.java` | Publica `GET /api/pizzas` y el resto del CRUD |

Recorrido: tabla `pizzas` → Repository → Service → Controller → `GET /api/pizzas` → `lib/api.ts` del frontend → páginas Inicio y Menú.

Editar `DataInitializer.java` **no** cambia un menú que ya tiene datos. Para modificarlo usa Swagger o edita la tabla directamente.

### 5.2 Agregar una pizza con su imagen
La imagen **no se sube como archivo**: se guarda como texto con su URL en el campo `img`.

1. En Swagger, inicia sesión como administrador y pulsa **Authorize** (sección 3.2).
2. `POST /api/pizzas` con:
   ```json
   {
     "nombre": "Mexicana",
     "precio": 9290,
     "desc": "Carne molida, jalapeños, choclo y salsa picante.",
     "img": "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=500&q=80",
     "disponible": true
   }
   ```
3. Debe responder **201**. Recarga el menú del frontend: la pizza aparece sin tocar el código.

Campos obligatorios: `nombre` (no puede repetirse) y `precio` (mayor a 0). Si se omite `disponible`, queda `true`.

**Qué poner en `img`:**
- **Una URL de internet:** debe ser el enlace directo a la imagen (si la pegas en el navegador, se abre la foto sola).
- **Una imagen tuya:** cópiala a la carpeta `public/` del frontend, por ejemplo `public/pizzas/mexicana.jpg`, y en `img` escribe `/pizzas/mexicana.jpg`.

**Modificar o quitar:**
- Cambiar precio o imagen: `PUT /api/pizzas/{id}` con el cuerpo completo.
- Retirarla del menú sin borrarla: `PUT` con `"disponible": false`.
- Eliminarla: `DELETE /api/pizzas/{id}` (si tiene pedidos responde 409; usa `disponible: false`).

El backend no recibe archivos de imagen. Subir fotos desde el computador requeriría un endpoint adicional.

## 6. Endpoints y permisos
Acceso: 🌐 público · 🔑 cualquier usuario con sesión · 🛡️ solo ADMIN

| Acceso | Método | Ruta | Descripción |
|---|---|---|---|
| 🌐 | POST | `/api/auth/register` | Crear cuenta (rol CLIENTE) |
| 🌐 | POST | `/api/auth/login` | Iniciar sesión → accessToken + refreshToken |
| 🌐 | POST | `/api/auth/refresh` | Renovar tokens (rota el refreshToken) |
| 🌐 | POST | `/api/auth/logout` | Revocar el refreshToken |
| 🔑 | GET | `/api/auth/me` | Usuario actual |
| 🌐 | GET | `/api/pizzas?buscar=&soloDisponibles=` | Listar / buscar menú |
| 🌐 | GET | `/api/pizzas/{id}` | Obtener pizza |
| 🛡️ | POST / PUT / DELETE | `/api/pizzas`, `/api/pizzas/{id}` | Crear / actualizar / eliminar pizza (409 si tiene pedidos) |
| 🛡️ | GET / POST | `/api/clientes` | Listar / crear clientes |
| 🛡️ | GET / PUT / DELETE | `/api/clientes/{id}` | Obtener / actualizar / eliminar |
| 🔑 | POST | `/api/pedidos` | Crear pedido (checkout); queda a nombre del usuario |
| 🔑 | GET | `/api/pedidos/mis-pedidos` | Mis pedidos |
| 🔑 | GET | `/api/pedidos/{id}` | Obtener pedido (cliente: solo los suyos; si es de otro, 404) |
| 🛡️ | GET | `/api/pedidos?estado=&clienteId=` | Listar todos los pedidos |
| 🛡️ | PUT | `/api/pedidos/{id}` | Modificar pedido (solo PENDIENTE) |
| 🛡️ | PATCH | `/api/pedidos/{id}/estado` | Cambiar estado |
| 🛡️ | DELETE | `/api/pedidos/{id}` | Eliminar pedido (PENDIENTE o CANCELADO) |
| 🛡️ | GET | `/api/usuarios` | Listar usuarios |
| 🛡️ | PATCH | `/api/usuarios/{id}/rol` | Cambiar rol |
| 🛡️ | PATCH | `/api/usuarios/{id}/activo` | Activar o desactivar cuenta |
| 🌐 | GET | `/api/estado` | Verifica la conexión a la BD |

Códigos: **401** = no hay sesión válida (falta el token, es falso o expiró) · **403** = hay sesión pero el rol no alcanza ·
**409** = viola una regla de negocio · **400** = datos inválidos · **404** = no existe.

## 7. Guion para la presentación
Duración aproximada: 10 a 12 minutos. **Ensáyalo completo una vez antes.**

**Antes de la clase**
1. Si usas XAMPP, inicia MySQL.
2. `mvn clean package` debe terminar en `BUILD SUCCESS`.
3. Arranca el backend y el frontend (secciones 2 y 4.2).
4. Deja abiertas pestañas con: Swagger, el frontend y phpMyAdmin (o la consola H2).
5. Opcional: ejecuta `mvn test` y deja la terminal a la vista.

**Parte 1, backend y base de datos**
- `GET /api/estado` → muestra `"baseDeDatos": "UP"`.
- Muestra las tablas: `pizzas`, `clientes`, `pedidos`, `detalle_pedido`, `usuarios`, `refresh_tokens`, y explica las relaciones.
- Ejemplo de lógica de negocio: el servidor calcula el total y un pedido no puede saltar de PENDIENTE a ENTREGADO.

**Parte 2, API REST en Swagger**
- `GET /api/pizzas` y la lista de endpoints agrupados por recurso. El CRUD se muestra en la parte 3, porque escribir exige ser administrador.

**Parte 3, autenticación JWT y roles**
1. `POST /api/pizzas` sin token → **401**.
2. Login como administrador → muestra los dos tokens → **Authorize**.
3. CRUD: crear (201), actualizar (200), eliminar (204), refrescando la tabla `pizzas` después de cada operación.
4. Registrar a Ana, **Authorize** con su token y repetir `POST /api/pizzas` → **403**.
5. Renovación: `POST /api/auth/refresh` entrega un par nuevo; reutilizar el mismo refresh token → **401**.

**Parte 4, integración con el frontend**
1. Muestra el menú y, en F12 → Network, la petición `pizzas` con estado 200.
2. Apaga el backend, recarga (mensaje rojo) y vuelve a encenderlo.
3. Carrito → pagar → login → compra → número de pedido.
4. Muestra la cabecera `Authorization` en la petición `pedidos` y la página **Mis pedidos**.
5. Muestra el mismo pedido en la tabla `pedidos`.

**Parte 5, evidencia automatizada:** `mvn test` en `BUILD SUCCESS`.

**Dónde está cada cosa en el código**
| Requisito | Dónde está |
|---|---|
| Modelo de datos | `model/` |
| Lógica de negocio | `service/` (especialmente `PedidoService`) |
| Endpoints REST | `controller/` |
| Swagger | `config/OpenApiConfig.java` y las anotaciones `@Operation` de los controladores |
| JWT y roles | `config/JwtConfig.java`, `config/SecurityConfig.java`, `service/TokenService.java`, `service/AuthService.java` |
| Conexión frontend–backend | `lib/api.ts` y `lib/session.ts` en el frontend |

Las respuestas escritas a los puntos a, b y c de cada requisito están en [`DOCUMENTACION.md`](DOCUMENTACION.md).

## 8. Estructura del código
```
src/main/java/cl/delicias/backend/
├── model/        Entidades JPA: Pizza, Cliente, Pedido, DetallePedido, Usuario, RefreshToken, enums
├── repository/   Acceso a la base de datos (Spring Data)
├── service/      Lógica de negocio: Pizza, Cliente, Pedido, Auth, Token, Usuario
├── controller/   Endpoints REST: Pizza, Cliente, Pedido, Auth, Usuario, Estado
├── dto/          Contratos de entrada y salida de la API
├── security/     Utilidad para leer el usuario del JWT
├── exception/    Errores de negocio y manejador global (formato JSON uniforme)
└── config/       Seguridad (JWT), CORS, Swagger/OpenAPI, datos iniciales
src/main/resources/   application.properties (H2) y application-mysql.properties (MySQL)
src/test/             Tests de integración (CRUD, pedidos, seguridad)
```

## 9. Solución de problemas
| Síntoma | Causa y solución |
|---|---|
| `mvn` no se reconoce | Maven no está instalado o no está en el `PATH`. Instálalo, agrega su carpeta `bin` al `PATH` y reabre la terminal. |
| `JAVA_HOME environment variable is not defined correctly` | Crea la variable `JAVA_HOME` con la carpeta del JDK (sin `\bin`) y reabre la terminal. |
| `class path resource [...CorsConfig.class] cannot be opened` | La carpeta `target` quedó incompleta. Ejecuta `mvn clean package -DskipTests`. |
| `BUILD FAILURE` al compilar | Copia las líneas `[ERROR]` y revisa el primer error: casi siempre es el origen del resto. |
| `Communications link failure` o `Connection refused` (MySQL) | MySQL no está iniciado en XAMPP, o usa otro puerto (`--DB_PORT=3307`). |
| `Access denied for user 'root'` | Falta pasar la contraseña vacía: `--spring.datasource.password=` |
| Swagger no carga | Revisa que el backend esté corriendo y el puerto correcto en la dirección. |
| 401 con un token que antes funcionaba | El access token dura 15 minutos. Vuelve a hacer login. Revisa también que no pegaste "Bearer" ni comillas en Authorize. |
| 403 en un endpoint | Estás autenticado, pero con rol CLIENTE. Entra como administrador. |
| El frontend dice "No se pudo conectar con el servidor" | El backend está apagado o `.env.local` apunta a otro puerto. Reinicia `npm run dev` tras cambiarlo. |
| Error de CORS en la consola del navegador | El frontend corre en un puerto distinto al 3000. Agrégalo en `app.cors.allowed-origins` de `application.properties` y reinicia el backend. |
| El checkout no pide iniciar sesión | Faltan los archivos nuevos del frontend (`app/comprar/page.tsx`, `lib/api.ts`). |
| El menú del frontend sale vacío | Abre `http://localhost:8080/api/pizzas` directamente: si ahí se ven las pizzas, el problema está en el frontend. |

## Limitaciones conocidas
- En producción hace falta **HTTPS**, definir `JWT_SECRET` y cambiar la contraseña del administrador inicial.
- El frontend guarda los tokens en `localStorage`; es una decisión con riesgos, explicada en `DOCUMENTACION.md`.
- Un cambio de rol o la desactivación de una cuenta rigen para los access tokens ya emitidos hasta 15 minutos después.
- El carrito sigue en `localStorage` (diseño original); solo el pedido confirmado se guarda en el backend.
