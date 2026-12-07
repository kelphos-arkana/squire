# Project memory

## Product intent & audience

- **Squire**: app de gestión de personajes de D&D 5e (2014) construida con Vite + React; audiencia: jugadores que crean y administran fichas de personaje, incluido contenido homebrew.
- Componentes clave del producto: hoja de personaje editable, selector de personajes, catálogo SRD 2014, sistema Homebrew, gestión de clases/multiclase, razas, trasfondos, combate, magia, inventario, dados y fotos de personaje con almacenamiento propio.
- Flujo reciente: pantalla única de configuración inicial de personaje (nombre obligatorio, raza/subraza, clase/nivel 1–20, subclase según umbral de nivel, trasfondo) que escribe directamente en los campos existentes de la hoja; sin asistente de pasos ni cálculos automáticos (stats, HP, proficiencias, etc. quedan fuera del alcance).
- Contenido personalizado por categoría ("Custom…") se guarda solo en la ficha del personaje; nunca se añade al catálogo global SRD salvo que el usuario lo guarde explícitamente en Homebrew.

## Brand personality & voice

- Identidad visual propia de "Squire" (ver `Visual design`); tono de la app orientado a utilidad clara y simple para jugadores de rol.

## Visual design & UX direction

- Mantener la identidad visual existente de Squire; formularios de una sola pantalla, organizados y fáciles de navegar; evitar wizards multipaso, menús extra y configuración superflua.
- Las opciones "Custom…" deben ser claramente identificables dentro de cada categoría.
- La pantalla de creación incluye la foto opcional de personaje ya existente.

## Decisions, constraints & rationale

- Proyecto usa Bun (`bun.lock`, `bunfig.toml`) pero el entorno solo tiene npm; `npm install` falla con error interno conocido y se resuelve con el modo de compatibilidad de npm. Arranque: `npm run dev`; build verificado sin errores.
- Restricciones del usuario: no modificar código no relacionado, no rediseñar la hoja existente, no eliminar funcionalidad ni capacidad de edición manual; explicar errores antes de corregirlos.
- La subclase se ofrece solo si el nivel alcanza el umbral definido en el catálogo (p. ej. Warlock/Cleric desde nivel 1; resto niveles 2–3 según SRD); si la raza no tiene subrazas, el campo se omite.
- El nivel introducido pertenece a la clase elegida (no se pide nivel total de personaje separado).
- Existe un error de hidratación en el navegador previo a los cambios recientes; quedó fuera de alcance a la espera de confirmación del usuario.

## Open questions & assumptions

- Supuesto: los datos de creación inicial persisten tras refrescar (verificado vía tests; falta confirmación del usuario en runtime).
- Pendiente: investigar el error de hidratación si el usuario lo reporta.
- Verificar que los personajes existentes quedan intactos y funcionales tras la nueva pantalla.