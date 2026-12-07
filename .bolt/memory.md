# Project memory

## Product intent & audience

- Proyecto Vite + React; aún no se ha inferido un propósito de producto concreto (no se han explorado los archivos de la app).
- El usuario trabaja en español; mantener las respuestas y la comunicación en español.

## Brand personality & voice

- Sin señales de marca aún; no inferir.

## Visual design & UX direction

- Sin señales visuales inferidas todavía; no se han revisado estilos ni componentes.

## Decisions, constraints & rationale

- El proyecto usa Bun como gestor de dependencias (`bun.lock`, `bunfig.toml`); el entorno solo tiene npm disponible.
- `npm install` falló con un error interno conocido de npm (`Cannot read properties of null (reading 'edgesOut')`) al resolver dependencias de pares; se resolvió reintentando con el modo de compatibilidad de npm (instalación de 514 dependencias OK, sin modificar archivos del proyecto).
- Comando de inicio: `npm run dev` (ejecuta `vite dev`); build de producción verificado sin errores.
- Restricción del usuario: no modificar código, no rediseñar ni eliminar funcionalidad; si hay errores que impiden arrancar, explicarlos antes de corregir.
- Preferencia del usuario: revisar configuración (`package.json`) y determinar cómo ejecutar la Preview antes de tocar cualquier archivo.

## Open questions & assumptions

- Supuesto: la Preview arranca correctamente con `vite dev` una vez instaladas las dependencias (el build compila, pero aún no se ha confirmado el dev server en ejecución).
- Pendiente: explorar el código para inferir propósito, audiencia, marca y dirección visual del producto.
- Riesgo recurrente: si se reinstalan dependencias, repetir el modo de compatibilidad de npm o verificar si Bun pasa a estar disponible.