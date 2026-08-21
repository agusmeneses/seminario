# Guía de Supabase para el Proyecto PRISMA

Este documento detalla la configuración, arquitectura y comandos de Supabase CLI utilizados en el proyecto **PRISMA**, facilitando el desarrollo tanto local como en la nube para todo el equipo.

---

## 1. Credenciales y Parámetros del Proyecto

Estan en el .env, si no se tienen pedirlas

---

## 2. Requisitos Previos e Instalación

Para desarrollar localmente y ejecutar los comandos de Supabase CLI, cada miembro del equipo debe contar con lo siguiente:

1. **Docker Desktop:** Necesario si se desea ejecutar el entorno completo de Supabase de manera local.
   - **Descarga:** [Docker Desktop](https://www.docker.com/products/docker-desktop/)
   - **En Windows:** Asegurarse de habilitar el backend de **WSL 2** (Windows Subsystem for Linux) durante la instalación.
   - **Estado:** Docker Desktop debe estar iniciado y en ejecución (ícono de la ballena en verde) al utilizar comandos que inicien contenedores (`supabase start`).
2. **Node.js:** Versión 18 o superior recomendada ([nodejs.org](https://nodejs.org/)).
3. **Supabase CLI:** No requiere instalación global obligatoria; se puede ejecutar directamente mediante `npx supabase <comando>`.

---

## 3. Primeros Pasos y Vinculación con el Proyecto Remoto

### Paso 1: Autenticación en Supabase CLI
Ejecutar el login para autenticar la terminal con tu cuenta de Supabase:
```bash
npx supabase login
```
*(Se abrirá el navegador o te solicitará un Access Token generado desde tu cuenta en el Dashboard de Supabase).*

### Paso 2: Inicializar la Configuración Local (una sola vez por repositorio)
Si aún no existe la carpeta `supabase/`, inicializarla con:
```bash
npx supabase init
```

### Paso 3: Vincular con el Proyecto Remoto de PRISMA
Vincular el proyecto local con el proyecto en la nube usando el Project Ref:
```bash
npx supabase link --project-ref ozzsnkwulnjnoztnqelg
```
*(Te solicitará ingresar la contraseña de la base de datos de Supabase si es la primera vez que te conectas).*

---

## 4. Estructura de Carpetas del Proyecto Supabase

Una vez configurado, la estructura de archivos en el repositorio sigue este orden:

```plaintext
seminario/
├── supabase/
│   ├── config.toml         # Configuración general de Supabase CLI (puertos, auth, buckets, etc.)
│   ├── migrations/         # Archivos de migración SQL (control de versiones de tablas, funciones, RLS)
│   ├── functions/          # Supabase Edge Functions (TypeScript / Deno) para la Capa de Negocio
│   │   ├── _shared/        # Código reutilizable entre funciones (validaciones, clientes)
│   │   └── notificaciones/ # Ejemplo de Edge Function serverless
│   └── seed.sql            # Datos de prueba para el entorno local
├── src/
│   ├── lib/
│   │   └── supabase.ts     # Cliente Supabase configurado para el Frontend
│   └── types/
│       └── database.ts     # Tipos TypeScript generados o definidos para las tablas
├── .env                    # Variables de entorno locales
└── .env.example            # Plantilla de variables de entorno
```

---

## 5. Comandos Principales de Supabase CLI

### A. Sincronización de Base de Datos

#### Descargar la estructura de la base de datos remota (Pull)
Descarga el esquema más reciente creado en la nube hacia tus migraciones locales:
```bash
npx supabase db pull
```
- **Ventaja:** Si se crearon tablas desde la interfaz web de Supabase Studio, este comando las descarga en un archivo de migración local para que todo el equipo las tenga versionadas en Git.

#### Subir cambios locales a producción (Push)
Aplica las migraciones locales (`supabase/migrations/`) a la base de datos remota en la nube:
```bash
npx supabase db push
```

#### Generar Tipos de TypeScript automáticamente
Genera automáticamente las interfaces TypeScript para todas las tablas, vistas y funciones de la base de datos:
```bash
npx supabase gen types typescript --linked > src/types/database.types.ts
```

---

### B. Servidor Local y Base de Datos en Docker

#### Iniciar el entorno local completo
```bash
npx supabase start
```
- Levanta contenedores Docker con PostgreSQL, Auth (GoTrue), Storage, Realtime y un panel de administración local (Supabase Studio).
- **Studio Local URL:** `http://localhost:54323`
- **API URL Local:** `http://localhost:54321`

#### Detener el entorno local
```bash
npx supabase stop
```
- Apaga los contenedores Docker para liberar memoria RAM y recursos de la computadora.

#### Ver el estado de los servicios locales
```bash
npx supabase status
```

---

### C. Capa de Negocio: Supabase Edge Functions (Serverless)

En PRISMA, la lógica de negocio y procesos complejos se implementan mediante **Supabase Edge Functions** (ejecutadas con Deno/TypeScript en el borde de la red):

#### Crear una nueva función
```bash
npx supabase functions new <nombre-de-la-funcion>
```

#### Probar funciones localmente (con Hot-Reloading)
```bash
npx supabase functions serve
```
Para realizar pruebas sin requerir validación de JWT (ideal para llamadas desde Postman/cURL):
```bash
npx supabase functions serve --no-verify-jwt
```

#### Desplegar una función a la nube
```bash
npx supabase functions deploy <nombre-de-la-funcion>
```
Para desplegar todas las funciones:
```bash
npx supabase functions deploy
```

---

## 6. Variables de Entorno en el Frontend

Para que la aplicación en React / Vite se conecte con Supabase, el archivo `.env` debe contener:

```env
VITE_SUPABASE_URL=https://ozzsnkwulnjnoztnqelg.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_eVNl9L1T00Ng2X3Ry5-DfQ_csxb4ILX
```

En el código se inicializa el cliente con:
```typescript
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

---

## 7. Buenas Prácticas para el Desarrollo

1. **Row Level Security (RLS):** Toda tabla creada (`empresas`, `equipos`, `ordenes_reparacion`, etc.) debe tener RLS activado (`ALTER TABLE nombre_tabla ENABLE ROW LEVEL SECURITY;`) con sus correspondientes políticas (`CREATE POLICY ...`) según los roles de usuario.
2. **Migraciones:** No modificar la base de datos directamente en producción sin generar y probar el archivo SQL de migración correspondiente.
3. **Variables Secretas:** Nunca subir la `service_role` key ni credenciales maestras al repositorio ni exponerlas en variables con prefijo `VITE_`. La `anon_key` / `publishable_key` es la única que debe estar en el cliente.
