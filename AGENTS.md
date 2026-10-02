# Reglas del Proyecto (Workspace Rules)

## Proyecto

- **Qué es:** Plataforma integral (Prisma) para la gestión del mantenimiento en empresas y oficinas, control de inventario de equipos y seguimiento de órdenes de reparación (OR) y tickets.
- **Stack:** React, TypeScript, Vite, CSS Modules. Usa **Supabase** como backend y base de datos (mediante cliente nativo `@supabase/supabase-js`, no API REST genérica).
- **Idioma:** Código (variables, funciones, componentes) en **español**; los textos de UI también en **español**.
- **Librería de íconos:** `lucide-react`.

## Comandos

| Tarea | Comando |
|---|---|
| Desarrollo | `npm run dev` |
| Build (TypeScript + bundle) | `npm run build` |
| Solo typecheck | `npx tsc --noEmit` |
| *Nota:* | *Por el momento el proyecto no cuenta con suite de Tests ni Linter preconfigurado (`npm run lint`).* |

## Documentación del proyecto

Siempre seguir las indicaciones de los documentos situados en la carpeta `docs/` (relativa a la raíz del proyecto) **antes** de implementar funcionalidad.
Si el código contradice la documentación, no elijas uno por tu cuenta: avisá la discrepancia en tu respuesta.

## Estructura de carpetas

```text
src/
  components/   # Componentes reutilizables (globales)
  context/      # Contextos globales de React (ej. Autenticacion, Notificaciones)
  lib/          # Utilidades globales, cliente de Supabase y validaciones
  types/        # Tipos e interfaces de TypeScript compartidos
  utils/        # Constantes y diccionarios (ej. iconosEspecialidades)
  views/        # Vistas / Pantallas principales, agrupadas por módulo (Catalogos, Inventario, etc.)
```

## Convenciones (MANDATORIAS)

### 1. Estilos y CSS

- **Prohibido estilos inline:** Todo el estilizado va en CSS Modules (`Componente.module.css`), un archivo por componente. No usar estilos en línea (`style={{...}}`).
- **Sin Cross-Imports:** No importar el `.module.css` de un componente desde otra carpeta (ej. `Catalogos` no puede importar CSS de `Inventario`). Si dos módulos comparten estilos, extraer la vista a `src/components/`. 
- **Variables Globales:** Usar siempre las variables CSS globales (`var(--color-...)`, `var(--espacio-...)`) en lugar de valores fijos (`#FFF` o `15px`).
- **Cero `!important`:** Si parece necesario, hay un problema de especificidad o estructura. Arreglalo en el selector.

### 2. TypeScript y Tipado Seguro

- **Prohibido usar `as any`**. Todos los tipos deben resolverse correctamente extendiendo interfaces o modificando los tipos base (ej. union types).
- Tipar las props de cada componente explícitamente y asegurar que TypeScript valide los flujos.
- Preferir interfaces sobre types para entidades de negocio de Supabase (guardadas en `src/types/`).

### 3. Componentes y Arquitectura

- **Principio DRY:** Si una estructura de JSX o CSS se repite en más de una vista (ej. la estructura de Tabs), extraerla a `src/components/`.
- **Exportaciones:** Usar **Named Exports** para componentes (`export const MiComponente...`), no exportaciones por defecto.
- **Llamadas a la API:** Se realizan importando `supabaseCliente` desde `src/lib/supabaseCliente.ts`.

## Antes de dar una tarea por terminada

1. Ejecutar obligatoriamente `npm run build`. No se declarará la tarea como completada ni se responderá al usuario hasta haber comprobado empíricamente que pase con **0 errores**.
2. Limpieza: Antes de concluir tu turno, limpiar importaciones sin uso, variables declaradas pero no leídas, y código muerto.
3. Si `npm run build` tira errores, el agente debe corregirlos inmediatamente por su cuenta antes de pedir feedback.

## Límites

Preguntá antes de:
- Instalar dependencias nuevas.
- Modificar configuraciones críticas (`vite.config.ts`, `tsconfig.json`, base de datos en Supabase).
- Borrar o renombrar componentes que pertenezcan a otras HU.
