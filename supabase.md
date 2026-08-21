# Guía de Supabase CLI y Base de Datos (Protocolo para Agentes de IA)

Este documento detalla el protocolo paso a paso para que un **Agente de IA** configure, vincule y opere la infraestructura de **Supabase** en el proyecto **PRISMA**, solicitando la intervención del usuario únicamente cuando se requieran credenciales interactivas o acciones externas.

---

## Parámetros del Proyecto PRISMA

Estan en el .env

## Matriz de Responsabilidades (Agente vs. Usuario)

| Acción / Comando | Ejecutor | Motivo / Requisito |
| :--- | :--- | :--- |
| `npx supabase login` | 👤 **Usuario** | Requiere interacción en navegador web o copiado de token personal de Supabase. |
| Abrir Docker Desktop | 👤 **Usuario** | Requiere iniciar el ejecutable de Docker en el sistema operativo del usuario. |
| Ingreso de DB Password | 👤 **Usuario** | Clave privada de la base de datos de PostgreSQL solicitada durante `link`. |
| `npx supabase init` | 🤖 **Agente de IA** | Puede ejecutarse de forma 100% autónoma en terminal. |
| `npx supabase link` | 🤖 **Agente + Usuario** | El agente inicia el comando; si pide contraseña, la solicita al usuario. |
| `npx supabase db pull` | 🤖 **Agente de IA** | Descarga automática del esquema remoto a migraciones locales. |
| `npx supabase gen types` | 🤖 **Agente de IA** | Generación automática de interfaces TypeScript en `src/types/`. |
| `npx supabase functions serve/deploy` | 🤖 **Agente de IA** | Ejecución y despliegue autónomo de Edge Functions serverless. |

---

## Flujo Operativo Paso a Paso para el Agente

```
   [Paso 1: Login] ──(Pedir al usuario)──> [Paso 2: Init Local] ──(Agente)──>
   [Paso 3: Link Proyecto] ──(Agente/Usuario)──> [Paso 4: Pull Esquema] ──(Agente)──>
   [Paso 5: Generar Tipos TS] ──(Agente)──> [Paso 6: Entorno Docker / Edge Functions]
```

---

### Paso 1: Autenticación en Supabase CLI (Intervención de Usuario)

> **INSTRUCCIÓN PARA EL AGENTE:**  
> Como el agente no puede completar un login OAuth de navegador por sí mismo, debe solicitar al usuario que ejecute el comando en su propia terminal.

#### Mensaje que el agente debe dar al usuario:
> *"Por favor, ejecutá el siguiente comando en tu terminal para autenticar tu cuenta de Supabase:  
> `npx supabase login`  
> (Te abrirá el navegador para autorizar la CLI o te pedirá un Access Token de Supabase. Avisame cuando hayas completado el login)."*

---

### Paso 2: Inicializar la Configuración Local (Autónomo por el Agente)

> **INSTRUCCIÓN PARA EL AGENTE:**  
> Verificar si existe la carpeta `supabase/config.toml`. Si no existe, ejecutar:

```bash
npx supabase init
```

- **Verificación:** Debe crearse el directorio `supabase/` con `config.toml`.

---

### Paso 3: Vincular el Repositorio con el Proyecto Remoto

> **INSTRUCCIÓN PARA EL AGENTE:**  
> Ejecutar el comando de vinculación con el Project Ref de PRISMA:

```bash
npx supabase link --project-ref xxxxxxx
```

- **Si la terminal solicita contraseña de la base de datos (`Enter your database password`):**  
  El agente debe solicitar al usuario: *"Por favor, ingresá la contraseña de la base de datos de Supabase para completar el link".*
- **Verificación:** El archivo `.temp/project-ref` o la vinculación debe quedar confirmada.

---

### Paso 4: Sincronizar Esquema y Tablas Remotas (db pull)

> **INSTRUCCIÓN PARA EL AGENTE:**  
> Descargar la definición de tablas (`Empresa`, `Equipo`, `Ticket`, etc.) desde la nube a las migraciones locales:

```bash
npx supabase db pull
```

- **Verificación:** Debe crearse o actualizarse un archivo SQL dentro de `supabase/migrations/`.

---

### Paso 5: Generación Automática de Tipos TypeScript

> **INSTRUCCIÓN PARA EL AGENTE:**  
> Ejecutar la generación de tipos para sincronizar los modelos de TypeScript con las tablas reales de la base de datos:

```bash
npx supabase gen types typescript --linked > src/types/database.types.ts
```

- **Verificación:** Validar que el archivo `src/types/database.types.ts` exista y no contenga errores de sintaxis.

---

### Paso 6: Entorno Local con Docker (Opcional para Pruebas Offline)

Si se requiere levantar una réplica local completa de Supabase:

1. **Verificar Docker:** Comprobar si Docker daemon está respondiendo con `docker info`.
2. **Si Docker está apagado:** Solicitar al usuario: *"Por favor, abrí Docker Desktop en Windows y asegurate de que el icono esté en verde"*.
3. **Iniciar servicios locales:**
   ```bash
   npx supabase start
   ```
   - **Studio Local:** `http://localhost:54323`
   - **API Local:** `http://localhost:54321`
4. **Detener servicios al finalizar:**
   ```bash
   npx supabase stop
   ```

---

### Paso 7: Desarrollo y Despliegue de Edge Functions (Serverless)

Para la lógica de negocio de PRISMA (notificaciones, validaciones complejas de mantenimiento):

#### Crear una nueva función:
```bash
npx supabase functions new notificaciones
```

#### Probar localmente con Hot-Reloading:
```bash
npx supabase functions serve --no-verify-jwt
```

#### Desplegar la función a la nube de Supabase:
```bash
npx supabase functions deploy notificaciones
```

---

### Paso 8: Diagnóstico de Políticas de Seguridad (Row Level Security - RLS)

> **REGLA DE DIAGNÓSTICO PARA EL AGENTE:**  
> Si una consulta del frontend como `supabase.from('Empresa').select('*')` devuelve `HTTP 200` pero con `data: []` (0 registros) cuando existen datos en la tabla:
> 
> 1. La causa es que **RLS está activo** en PostgreSQL y no tiene una política `SELECT` para el rol público (`anon`).
> 2. El agente debe informar al usuario cómo crear la política adecuada en Supabase Studio (SQL Editor):
>    ```sql
>    CREATE POLICY "Permitir lectura a usuarios"
>        ON public."Empresa"
>        FOR SELECT
>        USING (true);
>    ```
