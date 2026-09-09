# Reglas del Proyecto (Workspace Rules)

## Verificación Obligatoria de Compilación y Linter

Siempre seguir las indicaciones de los documentos situados en: C:\Users\maria\OneDrive\Documentos\GitHub\seminario\docs

> **MANDATORIO PARA EL AGENTE:**
>
> 1. Cada vez que el agente realice cambios en archivos de código (`.ts`, `.tsx`, `.css`, etc.), DEBE ejecutar y validar siempre el comando de compilación:
>    ```bash
>    npm run build
>    ```
>    o en su defecto `npx tsc --noEmit`.
> 2. No se declarará ninguna tarea como completada ni se responderá al usuario como finalizada hasta haber comprobado empíricamente que la compilación de TypeScript y el bundle de Vite pasen con **0 errores**.
> 3. Si se detectan errores durante `npm run build`, el agente debe corregirlos inmediatamente antes de concluir su turno.
