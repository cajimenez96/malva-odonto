# Planificación Scrum / Kanban — Malva Odontología

## Estructura del Tablero (Linear / Kanban)

* **Estados:** `Backlog` → `Todo` → `In Progress` → `In Review (Pruebas)` → `Done`
* **Etiquetas sugeridas:** `setup`, `ui`, `db`, `auth`, `agenda`, `pacientes`, `odontograma`, `rx`, `cuenta-corriente`, `infra`, `admin`, `perfil`, `branding`
* **Prioridades:** `Urgent` (bloqueante), `High` (core MVP), `Medium` (flujo secundario), `Low` (pulido)

---

## Épica 0: Setup, Infraestructura y Base de Datos

### `MAL-01` — Inicialización del proyecto Next.js y estructura base
* **HU:** Como **desarrollador**, quiero **inicializar el repositorio con Next.js (`@latest`), TypeScript, Tailwind CSS y la estructura feature-based**, para **tener una base ordenada y lista para escalar**.
* **Criterios de aceptación:**
  * Proyecto creado con App Router, TypeScript estricto y ESLint/Prettier configurados.
  * Dependencias instaladas: `@tanstack/react-query`, `zustand`, `react-hook-form`, `zod`, `@hookform/resolvers`, `lucide-react`, `date-fns`.
  * Carpetas creadas: `src/features/*`, `src/lib/*`, `src/types/*`, `src/components/ui`.
  * Providers globales (`QueryClientProvider`) montados en `src/app/layout.tsx`.
* **Pruebas manuales:**
  * **Happy Path:** Ejecutar `npm run dev` y `npm run build`; la app levanta en `localhost:3000` sin errores de compilación ni warnings de hidratación.
  * **Wrong Path:** Introducir un error de tipado intencional y correr `npm run build`; verificar que TypeScript bloquee el build.

### `MAL-02` — Configuración de Supabase, esquema SQL y políticas RLS
* **HU:** Como **desarrollador**, quiero **crear el proyecto en Supabase, ejecutar las migraciones del esquema SQL y aplicar las políticas RLS**, para **persistir los datos con seguridad a nivel de fila desde el día 1**.
* **Criterios de aceptación:**
  * Tablas creadas: `profiles`, `patients`, `appointments`, `odontograms`, `clinical_evolutions`, `patient_files`, `account_movements` y vista `patient_balances`.
  * RLS habilitado en todas las tablas con la función `get_my_role()` y las políticas definidas en `Architecture.md`.
  * Registro público (`/signup`) deshabilitado en Supabase Auth; 2 cuentas de prueba (`odontologa`) creadas manualmente con sus `profiles`.
  * Tipos generados en `src/types/database.types.ts` y clientes `@supabase/ssr` (`client.ts`, `server.ts`, `middleware.ts`) configurados.
* **Pruebas manuales:**
  * **Happy Path:** Consultar `profiles` autenticado como Doctora A; devuelve las 2 doctoras activas.
  * **Wrong Path:** Intentar consultar `patients` o `appointments` con la clave `anon` sin sesión activa; Supabase debe devolver array vacío o error de permisos.

### `MAL-03` — Configuración de ImageKit y endpoint `/api/health`
* **HU:** Como **desarrollador**, quiero **configurar el SDK de ImageKit en servidor y crear el endpoint `GET /api/health`**, para **manejar archivos privados de RX y evitar la pausa de Supabase por inactividad**.
* **Criterios de aceptación:**
  * Variables de entorno configuradas (`IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`, `IMAGEKIT_URL_ENDPOINT`).
  * `src/lib/imagekit.ts` instanciado solo en entorno servidor.
  * `GET /api/health` ejecuta una consulta mínima a Supabase y responde `200 OK` con `{ status: "ok", timestamp }`.
* **Pruebas manuales:**
  * **Happy Path:** Llamar a `GET /api/health` desde navegador o Postman; retorna HTTP `200` y JSON válido.
  * **Wrong Path:** Corromper temporalmente la URL de Supabase en `.env.local` y llamar a `/api/health`; debe responder HTTP `500` con `{ status: "error" }`.

---

## Épica 1: Design System (shadcn/ui), Estilos y Autenticación

### `MAL-04` — Instalación de shadcn/ui y paleta de estilos Malva
* **HU:** Como **odontóloga**, quiero **una interfaz limpia, legible y con la identidad visual de Malva**, para **trabajar muchas horas en consultorio sin fatiga visual**.
* **Criterios de aceptación:**
  * `shadcn/ui` inicializado en el proyecto.
  * Variables CSS en `globals.css` ajustadas a la identidad clínica de Malva (tonos verde salvia/malva suaves, alto contraste en textos, estados semánticos claros para alertas médicas y deuda).
  * Componentes base instalados y estilizados: `button`, `input`, `label`, `card`, `dialog`, `sheet`, `select`, `textarea`, `checkbox`, `badge`, `tabs`, `table`, `sonner` (toasts), `calendar`, `popover`, `skeleton`, `dropdown-menu`, `alert`.
* **Pruebas manuales:**
  * **Happy Path:** Renderizar una vista de prueba con botones, inputs, modales y toasts; verificar consistencia visual en desktop (1366px+) y mobile (375px).
  * **Wrong Path:** Probar navegación con teclado (`Tab` y `Esc`) en `Dialog` y `Select`; los focos deben ser visibles y el modal debe cerrarse con `Esc`.

### `MAL-05` — Login, Middleware de protección de rutas y Layout principal
* **HU:** Como **odontóloga**, quiero **iniciar y cerrar sesión de forma segura y navegar por un menú lateral simple**, para **acceder rápidamente a la agenda y a los pacientes**.
* **Criterios de aceptación:**
  * Pantalla `/login` con formulario validado con Zod (email + contraseña).
  * `middleware.ts` protege todas las rutas `/(dashboard)/*` y `/api/*` (excepto `/api/health`).
  * Layout `/(dashboard)/layout.tsx` con Sidebar responsive (links: `Agenda`, `Pacientes`), indicador de doctora logueada (nombre + color) y botón `Cerrar sesión`.
* **Pruebas manuales:**
  * **Happy Path:** Iniciar sesión con credenciales válidas → redirige a `/agenda`, muestra el nombre de la doctora en el header y permite cerrar sesión volviendo a `/login`.
  * **Wrong Path:**
    * Ingresar contraseña incorrecta → muestra mensaje de error claro sin recargar la página.
    * Intentar entrar a `/pacientes` sin sesión → redirige automáticamente a `/login`.

---

## Épica 2: Pacientes e Historia Clínica Compartida

### `MAL-06` — Listado, buscador instantáneo y alta rápida de pacientes
* **HU:** Como **odontóloga**, quiero **buscar pacientes por nombre, apellido o DNI y dar de alta nuevos con datos mínimos**, para **no perder tiempo cargando formularios largos al dar un turno**.
* **Criterios de aceptación:**
  * Ruta `/pacientes` con buscador con debounce (300ms) que filtra por `last_name`, `first_name` o `dni`.
  * Modal "Nuevo Paciente" que exige solo **Apellido, Nombre y Teléfono** (resto opcional: DNI, obra social, fecha de nacimiento).
  * Lista muestra nombre completo, teléfono, obra social (si tiene) y saldo actual (verde al día / rojo si debe).
* **Pruebas manuales:**
  * **Happy Path:** Crear paciente solo con Apellido, Nombre y Teléfono → se guarda, aparece toast de éxito y figura inmediatamente en el listado (caché de React Query invalidada).
  * **Wrong Path:**
    * Intentar guardar sin teléfono → Zod bloquea el envío y marca el campo en rojo.
    * Cargar un DNI ya existente → muestra error legible ("Ya existe un paciente con este DNI") en lugar de un error genérico de base de datos.

### `MAL-07` — Ficha filiatoria completa y cabecera con alertas clínicas
* **HU:** Como **odontóloga**, quiero **ver y editar los datos completos del paciente junto con sus alertas médicas destacadas**, para **tener contexto inmediato antes de atenderlo**.
* **Criterios de aceptación:**
  * Ruta `/pacientes/[id]` con cabecera fija: Nombre, edad calculada automáticamente desde `birth_date`, teléfono, obra social (informativa), saldo actual y **badges rojos/ámbar** con las alertas médicas (`medical_alerts`).
  * Estructura de 4 pestañas (`Tabs`): `Historia Clínica`, `Odontograma`, `Evoluciones y RX`, `Cuenta Corriente`.
  * Formulario editable de datos filiatorios (domicilio, localidad, DNI, obra social, N° afiliado, teléfono alternativo).
* **Pruebas manuales:**
  * **Happy Path:** Editar domicilio y fecha de nacimiento → guarda cambios y la cabecera recalcula la edad automáticamente.
  * **Wrong Path:** Navegar a `/pacientes/id-inexistente` → muestra pantalla limpia de "Paciente no encontrado" con botón para volver al listado.

### `MAL-08` — Cuestionario de Historia Clínica (Anamnesis) y generación de alertas
* **HU:** Como **odontóloga**, quiero **completar y actualizar las preguntas de salud y afecciones del paciente**, para **reemplazar la ficha física y alertar a cualquier doctora sobre riesgos médicos**.
* **Criterios de aceptación:**
  * Formulario mapeado al JSON `anamnesis` con las 8 preguntas principales y el checklist de 19 afecciones + campo "Otras" y "Observaciones generales" de la tarjeta física.
  * Al guardar, el sistema actualiza automáticamente el array `medical_alerts` con las condiciones críticas marcadas en "Sí" (ej. Alergias, Diabetes, Hipertensión, Embarazo, Aspirinas, Hemofilia, Afecciones cardíacas).
  * Campo "¿Cuál?" se habilita dinámicamente si marca "Sí" en toma medicación.
* **Pruebas manuales:**
  * **Happy Path:** Marcar "Sí" en Alergias y Diabetes, guardar → los badges `Alergias` y `Diabetes` aparecen inmediatamente en la cabecera del paciente.
  * **Wrong Path:** Desmarcar todas las alertas y guardar → el banner de alertas desaparece limpiamente sin dejar datos residuales.

---

## Épica 3: Agenda y Turnos

### `MAL-09` — Vista de Agenda (Diaria/Semanal) y filtro por profesional
* **HU:** Como **odontóloga**, quiero **ver los turnos en formato diario y semanal diferenciados por color y poder filtrar por "Todos" o "Mis turnos"**, para **organizar mi jornada y ver la ocupación del consultorio**.
* **Criterios de aceptación:**
  * Ruta `/agenda` con selector de vista `Día` / `Semana` y navegación de fechas (`Hoy`, anterior, siguiente).
  * Filtro `Todas las doctoras` / `Mis turnos` persistido en estado de Zustand.
  * Cada bloque de turno muestra hora, nombre del paciente, estado y el color identificatorio de la doctora asignada.
* **Pruebas manuales:**
  * **Happy Path:** Cambiar entre vista Día/Semana y alternar el filtro `Mis turnos`; la grilla actualiza instantáneamente mostrando solo los turnos de la doctora logueada.
  * **Wrong Path:** Navegar a un día sin turnos → la grilla se renderiza vacía sin errores de renderizado.

### `MAL-10` — Creación de turnos con duración editable y alta rápida integrada
* **HU:** Como **odontóloga**, quiero **crear turnos para mí misma con duración de 30 minutos por defecto (editable) y poder crear un paciente nuevo desde el mismo modal**, para **agendar sin salir de la agenda**.
* **Criterios de aceptación:**
  * Al hacer clic en un horario vacío o botón "Nuevo Turno", se abre el modal con fecha/hora precargadas y duración default en `30` minutos (editable: ej. 15, 30, 45, 60 o número libre).
  * Buscador de paciente existente + opción "+ Crear paciente rápido" inline dentro del modal.
  * El `doctor_id` se asigna automáticamente en servidor con la sesión activa (`auth.uid()`).
* **Pruebas manuales:**
  * **Happy Path:** Crear un turno de 45 minutos para un paciente nuevo creado desde el modal → se crea el paciente y el turno aparece ocupando 45 min en la agenda.
  * **Wrong Path:** Intentar ingresar duración `0` o negativa (`-15`) → validación Zod bloquea el guardado.

### `MAL-11` — Gestión de estados, reprogramación y bloqueo de edición cruzada
* **HU:** Como **odontóloga**, quiero **reprogramar, cambiar de estado o cancelar mis propios turnos, pero solo ver en modo lectura los turnos de mi colega**, para **evitar pisar o modificar por error la agenda de la otra doctora**.
* **Criterios de aceptación:**
  * Al abrir un turno propio: permite editar fecha, hora, duración, notas, cambiar estado (`Pendiente`, `Confirmado`, `Atendido`, `Ausente`, `Cancelado`) o eliminarlo, y tiene acceso directo "Ir a Ficha del Paciente".
  * Al abrir un turno de otra doctora: todos los controles de edición/borrado están ocultos o deshabilitados (solo lectura + link a ficha del paciente).
  * Validación respaldada por RLS en Supabase.
* **Pruebas manuales:**
  * **Happy Path:** Doctora A reprograma su turno de las 10:00 a las 11:30 y lo marca `Confirmado` → el bloque se mueve y actualiza su badge de estado.
  * **Wrong Path:** Doctora A intenta editar o borrar un turno de Doctora B (incluso enviando una petición directa al Server Action/API) → el servidor/RLS rechaza la operación y devuelve error de permisos.

---

## Épica 4: Odontograma, Evoluciones Clínicas y Radiografías (RX)

### `MAL-12` — Componente nativo `<Tooth/>` y `<Odontogram/>` interactivo
* **HU:** Como **odontóloga**, quiero **marcar caries, restauraciones, extracciones, conductos y coronas sobre un odontograma geométrico de 5 caras**, para **visualizar el estado bucal del paciente igual que en la ficha de papel**.
* **Criterios de aceptación:**
  * Componente `<Tooth/>` SVG nativo con 5 polígonos clickeables (arriba, abajo, izq, der, centro) y capa de estado global (`X` extracción, círculo corona, línea conducto, ausente).
  * `<Odontogram/>` con los 4 cuadrantes adultos (`18–11`, `21–28`, `48–41`, `31–38`) y toggle opcional para dentición temporaria (`55–85`).
  * Barra de herramientas en Zustand para elegir la acción activa (ej. "Pintar Caries - Rojo", "Restauración - Azul", "Extracción", "Borrar") y botón "Guardar cambios" que persiste el JSONB en `odontograms`.
* **Pruebas manuales:**
  * **Happy Path:** Seleccionar herramienta "Caries", cliquear cara oclusal de pieza `16`, cambiar a "Extracción" y cliquear pieza `46`, guardar y recargar la página → el odontograma recupera exactamente esas marcas.
  * **Wrong Path:** Hacer cambios y salir de la pestaña sin guardar (o volver a cliquear con herramienta "Borrar") → verificar que el estado en DB solo cambie al confirmar el guardado y que "Borrar" limpie la cara/pieza sin romper el JSON.

### `MAL-13` — Registro y listado cronológico de Evoluciones Clínicas
* **HU:** Como **odontóloga**, quiero **registrar cada atención en el historial del paciente y ver lo que hizo mi colega**, para **mantener la continuidad clínica sin perder trazabilidad**.
* **Criterios de aceptación:**
  * Listado ordenado por fecha descendente mostrando: fecha, doctora que atendió, pieza, ubicación/lesión, tratamiento, notas RX y observaciones.
  * Formulario "Nueva Evolución" con opción de ingresar un **Arancel ($)** que, si se completa, crea automáticamente un movimiento `cargo` en la cuenta corriente del paciente.
  * Botones de Editar/Eliminar visibles solo en las evoluciones creadas por la doctora autenticada.
* **Pruebas manuales:**
  * **Happy Path:** Doctora A registra "Exodoncia pieza 46" con arancel `$55.000` → aparece en el historial clínico y se genera automáticamente el cargo de `$55.000` en Cuenta Corriente.
  * **Wrong Path:**
    * Intentar guardar una evolución sin descripción de tratamiento → Zod bloquea el envío.
    * Doctora B intenta editar la evolución de Doctora A → acción bloqueada tanto en UI como por RLS.

### `MAL-14` — Subida privada, compresión y visualización de RX (ImageKit)
* **HU:** Como **odontóloga**, quiero **subir fotos o PDFs de radiografías y verlos de forma privada dentro de la ficha**, para **centralizar los estudios sin ocupar el espacio de la base de datos**.
* **Criterios de aceptación:**
  * Endpoints `GET /api/files/auth` y `GET /api/files/signed-url` protegidos por sesión y rol `odontologa`.
  * Compresión automática en cliente para imágenes (máx. 1600px) y validación dura de tamaño máximo **5 MB** y tipos permitidos (`JPG`, `PNG`, `WebP`, `PDF`).
  * Galería de archivos en la ficha del paciente con visor modal (imagen/PDF) usando URL firmada temporal (15 min) y opción de eliminar (borra en ImageKit + registro en `patient_files`).
* **Pruebas manuales:**
  * **Happy Path:** Subir una foto de 3 MB y un PDF de 1 MB → se suben como archivos privados, aparecen en la galería, abren correctamente en el visor y al eliminar desaparecen de la galería y de ImageKit.
  * **Wrong Path:**
    * Intentar subir un archivo `.exe` o una imagen de 10 MB → el cliente rechaza el archivo antes de subirlo y muestra toast de error.
    * Copiar la URL del archivo sin firma (o esperar expiración) → ImageKit deniega el acceso (`401`/`403`).

---

## Épica 5: Cuenta Corriente y Puesta en Producción

### `MAL-15` — Cuenta corriente del paciente (Cargos, Pagos y Saldo)
* **HU:** Como **odontóloga**, quiero **ver los cargos y pagos de cada paciente por separado y registrar cobros en efectivo o transferencia**, para **saber con exactitud cuánto debe cada paciente**.
* **Criterios de aceptación:**
  * Tarjetas resumen en la pestaña Cuenta Corriente: `Total Cargos`, `Total Pagos` y `Saldo Actual` (consumiendo `patient_balances`).
  * Tabla cronológica de movimientos diferenciando visualmente `Cargo` (rojo/neutro) y `Pago` (verde + badge `Efectivo` / `Transferencia`).
  * Modales "Registrar Pago" y "Agregar Cargo Manual".
* **Pruebas manuales:**
  * **Happy Path:** Paciente con cargo de `$55.000` recibe un pago de `$30.000` en `Transferencia` → el saldo se actualiza automáticamente a `$25.000` (deuda) y figura el pago con fecha, medio y doctora que cobró.
  * **Wrong Path:**
    * Intentar registrar un pago de `$0` o negativo → bloqueado por Zod y por constraint `CHECK (amount > 0)` en DB.
    * Intentar registrar un pago sin seleccionar medio (`Efectivo`/`Transferencia`) → bloqueado por formulario y constraint SQL.

### `MAL-16` — Deploy en Vercel, Cron de salud y pruebas end-to-end
* **HU:** Como **desarrollador**, quiero **desplegar la aplicación en Vercel, configurar el cron de `/api/health` y validar el flujo completo en producción**, para **entregar el sistema estable a las doctoras**.
* **Criterios de aceptación:**
  * Variables de entorno cargadas en Vercel (Production).
  * Cron externo configurado cada 3 días apuntando a `https://<dominio>/api/health`.
  * Cuentas reales de las 2 odontólogas creadas en Supabase con contraseñas iniciales entregadas de forma segura.
* **Nota:** el deploy de esta historia lo realiza **manualmente el usuario** (no forma parte del trabajo delegado a los agentes).
* **Pruebas manuales:**
  * **Happy Path:** Recorrer el flujo completo en producción: Login Doctora A → Alta paciente → Agendar turno → Completar anamnesis → Marcar odontograma → Cargar evolución con arancel + subir RX → Registrar pago parcial → Login Doctora B y verificar que ve todo el historial pero no puede editar el turno ni la evolución de Doctora A.
  * **Wrong Path:** Simular pérdida momentánea de conexión al intentar guardar un turno → la app muestra mensaje de error sin colgarse ni perder los datos escritos en el formulario.

---

## Épica 6: Mejoras v2

Mejoras posteriores al MVP: marca, rol Administrador, perfil propio, horario de atención y flujo de turno atendido. `MAL-16` (deploy) sigue siendo manual, a cargo del usuario.

### `MAL-17` — Marca y semántica de colores
* **HU:** Como **odontóloga**, quiero **ver el logotipo e isotipo de Malva en la aplicación y que los colores indiquen estados sin ambigüedad**, para **reconocer la marca y no confundir un acento decorativo con un aviso**.
* **Criterios de aceptación:**
  * Logotipo en `/login`; isotipo junto a "Malva" en el sidebar, en el encabezado móvil y como favicon (ícono pequeño generado desde `src/assets`).
  * Dorado de la marca usado solo como acento (logo, detalles decorativos, botones y badges secundarios), nunca como estado.
  * Estado `Atendido` en gris pizarra neutro; indicadores de "Cambios sin guardar" (texto del odontograma y punto de la pestaña) en ámbar de advertencia.
  * Naranja `#FB923C` eliminado de usos semánticos. `DESIGN.md` actualizado.
* **Pruebas manuales:**
  * **Happy Path:** Abrir `/login` y ver el logotipo; en el dashboard ver el isotipo en sidebar/encabezado móvil y en la pestaña del navegador; marcar un turno como `Atendido` y ver el chip en gris pizarra; editar el odontograma sin guardar y ver el aviso en ámbar.
  * **Wrong Path:** Revisar la agenda con turnos `Ausente` (ámbar) y `Atendido` (pizarra) lado a lado; no deben confundirse. Verificar en 375px que el isotipo no se deforma ni se recorta.

### `MAL-18` — Rol Administrador y gestión de usuarios
* **HU:** Como **administrador**, quiero **crear y gestionar las cuentas de odontólogas y secretarias**, para **controlar quién accede al sistema sin tener acceso a datos clínicos**.
* **Criterios de aceptación:**
  * Nuevo rol `administrador` separado en el enum `user_role`; solo él crea usuarios (odontóloga o secretaria), edita sus datos y rol, y los activa/desactiva.
  * La creación usa la Admin API de Supabase desde un Server Action con `SUPABASE_SERVICE_ROLE_KEY` (módulo `server-only`, nunca `NEXT_PUBLIC`), verificando antes que el llamador sea `administrador`.
  * El Administrador no accede a agenda, pacientes ni cuentas (RLS); odontólogas y secretarias no acceden a `/usuarios`.
  * Un usuario no puede cambiar su propio `role` ni `is_active` (trigger en `profiles`).
  * Reglas de pagos sin cambios: cada doctora cobra solo en su cuenta; la secretaria cobra a nombre de cualquier doctora.
* **Pruebas manuales:**
  * **Happy Path:** Administrador crea una odontóloga con correo y contraseña inicial → aparece activa en el listado y puede iniciar sesión; la desactiva → ya no puede ingresar.
  * **Wrong Path:**
    * Doctora o secretaria intenta abrir `/usuarios` o invocar el Server Action de alta → rechazado con error de permisos.
    * Administrador abre `/agenda` o `/pacientes` o consulta `patients` directamente → sin acceso (redirección o resultado vacío por RLS).
    * Crear usuario con un correo ya registrado → error legible, sin cuenta duplicada.
    * Doctora intenta actualizar su propio `role` por una petición directa → el trigger lo rechaza.

### `MAL-19` — Perfil propio
* **HU:** Como **usuario (doctora, secretaria o administrador)**, quiero **editar mi nombre, apellido, contacto, foto y horario de trabajo**, para **mantener mis datos al día sin depender de otra persona**.
* **Criterios de aceptación:**
  * Ruta de perfil accesible desde el menú de usuario con nombre, apellido, teléfono/contacto, foto y horario semanal (franjas por día).
  * El correo se muestra como solo lectura (es el usuario de acceso).
  * Foto: solo imágenes, máx. 2 MB, comprimida, subida a ImageKit en `/malva/avatars/{profile_id}/` (pública, no es dato clínico).
  * Horario: validación `inicio < fin` y sin franjas duplicadas por día.
* **Pruebas manuales:**
  * **Happy Path:** Cambiar apellido y teléfono, subir una foto de 1 MB y definir lunes a viernes 09:00–13:00 → el menú muestra el nuevo nombre y foto, y la agenda sombrea el horario.
  * **Wrong Path:**
    * Intentar subir una imagen de 5 MB o un PDF como foto → rechazado antes de subir.
    * Cargar una franja con fin anterior al inicio → bloqueada por Zod y por `CHECK`.
    * Intentar editar el correo → el campo no es editable.

### `MAL-20` — Horario de atención en la agenda
* **HU:** Como **odontóloga**, quiero **ver sombreadas las horas fuera de mi horario y poder cargar igual un turno de urgencia con una advertencia previa**, para **respetar mi horario sin impedir atender urgencias**.
* **Criterios de aceptación:**
  * Las franjas fuera del horario semanal de cada doctora se muestran sombreadas en la agenda (día y semana).
  * Guardar un turno fuera del horario muestra la confirmación "Este turno está fuera del horario de atención de Dra. X. ¿Querés guardarlo igual?"; al aceptar, se guarda; al cancelar, no.
  * La advertencia no bloquea el guardado ni se aplica a turnos dentro del horario.
* **Pruebas manuales:**
  * **Happy Path:** Con horario 09:00–13:00, crear un turno a las 10:00 → se guarda sin advertencia; crear uno a las 18:00 → aparece la advertencia y, al confirmar, se guarda.
  * **Wrong Path:**
    * Crear un turno fuera de horario y cancelar la advertencia → no se crea el turno y el formulario conserva los datos.
    * Doctora sin horario cargado → no se sombrea nada y no aparecen advertencias.

### `MAL-21` — Flujo de turno atendido y registro de atención
* **HU:** Como **odontóloga**, quiero **registrar lo realizado y su arancel en el momento de marcar un turno como Atendido**, para **no cargar la evolución y el cargo por separado**.
* **Criterios de aceptación:**
  * Al cambiar un turno propio a `Atendido` se abre "Registrar atención" (se puede omitir): concepto (obligatorio), descripción (opcional), pieza (opcional) y monto (opcional).
  * Al confirmar se crea evolución + cargo (si hay monto) de forma atómica con la RPC existente, vinculada al turno (`clinical_evolutions.appointment_id`); una evolución por turno como máximo.
  * El cargo manual de la cuenta corriente admite una descripción opcional.
  * En el listado de pacientes toda la fila es clickeable y muestra un chevron ">" (sin ícono de lupa).
* **Pruebas manuales:**
  * **Happy Path:** Marcar un turno como `Atendido`, completar concepto "Exodoncia", descripción y monto → se crean la evolución y el cargo en la cuenta de la doctora, y el turno queda vinculado.
  * **Wrong Path:**
    * Confirmar "Registrar atención" sin concepto → Zod bloquea el envío.
    * Omitir el diálogo → el turno queda `Atendido` sin evolución ni cargo.
    * Forzar un monto `0` o negativo → la transacción se revierte y no queda evolución huérfana.

---

## Épica 7: Panel de inicio

Pantalla de entrada `/inicio` según el rol (RF-28 a RF-31). Sin tablas nuevas: todo se calcula desde turnos, cuentas y horarios, bajo las mismas políticas RLS. El Administrador no tiene panel.

### `MAL-22` — Panel de la odontóloga: Mi día y Turnos sin cerrar
* **HU:** Como **odontóloga**, quiero **ver al entrar mis turnos de hoy y los turnos viejos sin cerrar**, para **atender el día sin buscar en la agenda y no dejar cargos sin registrar**.
* **Criterios de aceptación:**
  * Ruta `/inicio`, primera opción del menú ("Inicio") y pantalla de entrada de la odontóloga después del login y desde `/`.
  * Mi día: próximo turno destacado y lista de los turnos propios de hoy (hora, paciente, estado), excluyendo cancelados; marcar `Atendido` abre "Registrar atención" (flujo de MAL-21).
  * Turnos sin cerrar: turnos propios de días anteriores en `Pendiente` o `Confirmado`, del más viejo al más nuevo, con acciones para cerrarlos (`Atendido`, `Ausente`, `Cancelado`).
  * Estados vacíos claros ("No tenés turnos hoy", "No hay turnos sin cerrar").
* **Pruebas manuales:**
  * **Happy Path:** Con 2 turnos hoy y 1 turno de ayer `Confirmado` → Mi día muestra los 2 y el próximo destacado; el de ayer aparece en Turnos sin cerrar; marcarlo `Atendido` y registrar la atención lo quita de la lista.
  * **Wrong Path:**
    * Turnos de la otra doctora → no aparecen en el panel.
    * Turno de hoy cancelado → no aparece en Mi día.

### `MAL-23` — Panel de la odontóloga: Mi caja y Mi mes
* **HU:** Como **odontóloga**, quiero **ver lo cobrado, lo adeudado y la evolución del mes**, para **conocer el estado de mi consultorio sin revisar paciente por paciente**.
* **Criterios de aceptación:**
  * Mi caja: pagos de su cuenta de hoy, semana y mes, separados en efectivo y transferencia; deuda total de sus pacientes y los 5 que más deben (con link al paciente).
  * Mi mes: turnos atendidos, porcentaje de ausencias (`Ausente` / (`Atendido` + `Ausente`)), pacientes nuevos (primer turno con ella en el mes) y ocupación (minutos con turno no cancelado sobre minutos de su horario de atención en el mes; sin horario cargado se muestra "Sin horario cargado").
* **Pruebas manuales:**
  * **Happy Path:** Registrar un pago en efectivo de $10.000 hoy → Mi caja suma $10.000 en hoy, semana y mes, en efectivo.
  * **Wrong Path:** Un pago en la cuenta de la otra doctora → no suma en Mi caja.

### `MAL-24` — Panel de la secretaria
* **HU:** Como **secretaria**, quiero **ver la operación del día de todas las doctoras**, para **coordinar turnos, confirmaciones y cobros**.
* **Criterios de aceptación:**
  * `/inicio` es también la pantalla de entrada de la secretaria.
  * Turnos de hoy de todas las doctoras, agrupados por doctora; turnos de mañana en `Pendiente` con el teléfono del paciente; pagos que ella registró hoy (total y detalle); pacientes con deuda (saldo por doctora).
* **Pruebas manuales:**
  * **Happy Path:** Un turno de mañana `Pendiente` → aparece con el teléfono; al confirmarlo desaparece de la lista.
  * **Wrong Path:** Un pago registrado por una doctora → no aparece en "Pagos que registré hoy".

---

## Épica 8: Mejoras v3

Restablecimiento de acceso por el Administrador, corrección de errores en la cuenta corriente, endurecimiento de producción y seguimiento de pacientes (RF-32 a RF-37, RG-07 y RG-08).

### `MAL-25` — Restablecer contraseña por el Administrador y cambio obligatorio
* **HU:** Como **Administrador**, quiero **restablecer la contraseña de una odontóloga o secretaria**, y como **usuario**, quiero **elegir mi propia contraseña al entrar con una temporal**, para **que nadie quede sin acceso y solo el usuario conozca su contraseña final**.
* **Criterios de aceptación:**
  * Sin recuperación por correo electrónico.
  * `/usuarios`: acción "Restablecer contraseña" que asigna una contraseña temporal (con opción de verla) y marca la cuenta como "debe cambiar la contraseña".
  * Las cuentas nuevas creadas por el Administrador también quedan marcadas como "debe cambiar la contraseña".
  * Al ingresar con la cuenta marcada, toda ruta redirige a una pantalla "Elegí tu nueva contraseña" (nueva + confirmación, con opción de verla); la nueva debe ser distinta de la temporal. Al guardar se quita la marca y entra según su rol.
  * La marca y el restablecimiento se validan en el servidor: solo el Administrador puede restablecer, y el usuario no puede quitarse la marca sin cambiar la contraseña.
  * Un usuario desactivado no puede entrar aunque se le restablezca la contraseña.
* **Pruebas manuales:**
  * **Happy Path:** El Administrador restablece la contraseña de la Dra. A → ella entra con la temporal → se le pide una nueva → la guarda → entra a `/inicio`; la próxima vez entra con la nueva sin que se le pida cambiarla.
  * **Wrong Path:**
    * Con la marca activa, navegar a `/agenda` → redirige a la pantalla de cambio.
    * Nueva contraseña igual a la temporal o confirmación distinta → no permite guardar.
    * Una secretaria intenta restablecer la contraseña de otro usuario → rechazado en el servidor.

### `MAL-26` — Anulación de movimientos de la cuenta corriente
* **HU:** Como **odontóloga**, quiero **anular un cargo o pago de mi cuenta cargado por error**, para **corregir el saldo sin perder el registro de lo que pasó**.
* **Criterios de aceptación:**
  * Acción "Anular" en cada movimiento no anulado; pide un motivo obligatorio.
  * Se guarda quién anuló, cuándo y el motivo; el movimiento original no se modifica en monto ni se borra.
  * El historial lo muestra como "Anulado" con el motivo; el saldo del paciente y los totales del panel de inicio lo excluyen.
  * Solo las odontólogas anulan, y únicamente movimientos de su propia cuenta; la secretaria y el Administrador no ven la acción. Validado en la base de datos.
  * Un movimiento anulado no se puede anular de nuevo.
* **Pruebas manuales:**
  * **Happy Path:** Pago de $10.000 cargado por error → anular con motivo "monto equivocado" → el saldo vuelve al valor anterior y el pago figura como anulado.
  * **Wrong Path:**
    * Anular sin motivo → no permite guardar.
    * Una odontóloga intenta anular un movimiento de la cuenta de otra doctora → rechazado.
    * Una secretaria intenta anular un movimiento → rechazado en el servidor.

### `MAL-27` — Encabezados de seguridad y monitoreo de errores
* **HU:** Como **responsable del sistema**, quiero **que la app esté protegida contra ataques comunes y me avise de los errores**, para **cuidar los datos clínicos y enterarme de un problema antes que los usuarios**.
* **Criterios de aceptación:**
  * Encabezados de RG-07 en todas las rutas, sin romper Supabase, ImageKit (subida y visualización de RX y avatares) ni las fuentes.
  * ~~Monitoreo de errores~~: pospuesto (2026-12-07), fuera de este ticket.
* **Pruebas manuales:**
  * **Happy Path:** Recorrer login, agenda, ficha, subida de RX y perfil → todo funciona y la consola no muestra bloqueos de CSP.
  * **Wrong Path:** Una página de la app embebida en un `<iframe>` de otro sitio → el navegador la bloquea.

### `MAL-28` — Recordatorio de turno por WhatsApp
* **HU:** Como **secretaria u odontóloga**, quiero **enviar el recordatorio de un turno por WhatsApp con un clic**, para **reducir las ausencias**.
* **Criterios de aceptación:**
  * Botón "Recordar por WhatsApp" en el detalle del turno de la agenda y en "Turnos de mañana sin confirmar" del panel de la secretaria.
  * Abre `https://wa.me/<número>?text=<mensaje>` con el teléfono normalizado a formato internacional de Argentina (`54` + 9 + número sin 0 ni 15) y el mensaje: paciente, doctora, día y hora.
  * Teléfono vacío o inválido → el botón no aparece o avisa que falta el número.
  * No requiere API de WhatsApp ni costo; el envío automático queda fuera de alcance.
* **Pruebas manuales:**
  * **Happy Path:** Turno de mañana 10:00 con la Dra. A → el botón abre WhatsApp con el número del paciente y el mensaje con los datos correctos.
  * **Wrong Path:** Teléfono "0381 15-521-8630" → se normaliza a `5493815218630`.

### `MAL-29` — Recordatorio de controles
* **HU:** Como **secretaria u odontóloga**, quiero **ver los pacientes que hace 6 meses o más no vienen**, para **invitarlos a un control**.
* **Criterios de aceptación:**
  * Tarjeta "Controles pendientes" en el panel de inicio (`/inicio`) de la odontóloga y de la secretaria: lista de pacientes con última atención (`Atendido`) hace 6 meses o más y sin turno futuro, ordenada del que hace más tiempo no viene.
  * Muestra paciente, teléfono, fecha de la última visita y doctora; botón "Recordar por WhatsApp" con mensaje de invitación a control (reutiliza MAL-28).
  * La odontóloga ve solo pacientes cuya última atención fue con ella; la secretaria ve todos.
  * Pacientes sin ninguna atención no aparecen.
* **Pruebas manuales:**
  * **Happy Path:** Paciente atendido hace 7 meses sin turno futuro → aparece; al darle un turno futuro → desaparece.
  * **Wrong Path:** Paciente atendido hace 3 meses → no aparece.

### `MAL-30` — Corregir un movimiento de la cuenta corriente
* **HU:** Como **odontóloga**, quiero **corregir un cargo o pago cargado con un error**, para **que el saldo quede bien sin perder el registro de lo que se cargó antes**.
* **Criterios de aceptación:**
  * Botón "Corregir" junto a "Anular", solo para la odontóloga en movimientos no anulados de su propia cuenta.
  * Abre el formulario del mismo tipo (cargo o pago) precargado con los datos del movimiento.
  * Al guardar, en una sola operación: el original queda anulado con motivo "Corregido" y se crea el movimiento corregido (mismo paciente, cuenta, tipo y evolución asociada; registrado por quien corrige).
  * Si algo falla, no se anula ni se crea nada.
* **Pruebas manuales:**
  * **Happy Path:** Cargo de $10.000 corregido a $12.000 → el original aparece "Anulado · Motivo: Corregido", el nuevo de $12.000 vigente y el saldo sube $2.000.
  * **Wrong Path:** La secretaria u otra odontóloga no ven "Corregir"; un movimiento ya anulado no se puede corregir.

