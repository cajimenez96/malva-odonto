# Documento de Producto — Malva Odontología

## 1. Definición y Alcance del Sistema

**Malva Odontología** es una aplicación web de gestión clínica diseñada para reemplazar el fichaje en papel de un consultorio odontológico privado. Su objetivo es centralizar la agenda de turnos, la historia clínica compartida (anamnesis, evoluciones, odontograma y radiografías) y la cuenta corriente de cada paciente con la menor fricción operativa posible.

### Fuera de alcance (MVP)
* Facturación electrónica (ARCA/AFIP) y emisión de comprobantes fiscales.
* Integración o liquidación con obras sociales (el dato se guarda solo como texto informativo).
* Pasarelas de pago online (Mercado Pago, tarjetas).
* Reportes financieros, cierre de caja diaria o liquidación de honorarios.
* Firma digital o manuscrita del paciente/profesional.

---

## 2. Roles y Matriz de Permisos

El sistema contempla tres roles: **Odontóloga**, **Secretaria** y **Administrador**. El Administrador es un rol separado, pensado para la persona que gestiona el sistema, y no cumple funciones clínicas ni administrativas del consultorio.

| Funcionalidad / Módulo | Odontóloga | Secretaria | Administrador |
| :--- | :---: | :---: | :---: |
| Ver agenda completa (todas las profesionales) | Sí | Sí | **No** |
| Filtrar agenda por profesional | Sí | Sí | **No** |
| Crear, editar, reprogramar y cancelar turnos **propios** | Sí | N/A | **No** |
| Crear, editar, reprogramar y cancelar turnos de **otra doctora** | **No** | Sí | **No** |
| Crear y editar datos filiatorios de pacientes | Sí | Sí | **No** |
| Ver y editar Historia Clínica (Anamnesis) | Sí | **No** | **No** |
| Ver y editar Odontograma | Sí | **No** | **No** |
| Agregar evoluciones clínicas y subir RX | Sí | **No** | **No** |
| Editar/eliminar evoluciones clínicas **propias** | Sí | **No** | **No** |
| Editar/eliminar evoluciones de **otra doctora** | **No** | **No** | **No** |
| Ver cuentas corrientes de los pacientes | Sí | Sí | **No** |
| Cargar aranceles (cargos) | Solo en **su** cuenta | **No** | **No** |
| Registrar pagos | Solo en **su** cuenta | Sí, **a nombre de cualquier doctora** | **No** |
| Modificar o eliminar movimientos de cuenta corriente | **No** (inmutables) | **No** (inmutables) | **No** |
| Crear usuarios (odontólogas y secretarias) | **No** | **No** | Sí |
| Editar datos y rol de usuarios, activar/desactivar cuentas | **No** | **No** | Sí |
| Editar el **perfil propio** (nombre, apellido, contacto, foto, horario) | Sí | Sí | Sí |

**Reglas de cuenta corriente (ya implementadas):**
* **Cuenta por doctora:** cada paciente tiene una cuenta corriente separada con cada odontóloga. Cada doctora carga cargos y cobra pagos únicamente en su propia cuenta.
* **Pagos de la secretaria:** la secretaria puede registrar pagos a nombre de cualquier odontóloga, pero **no puede agregar cargos**.
* **Inmutabilidad:** los movimientos no se editan ni se eliminan desde la aplicación; una corrección se realiza con un movimiento nuevo.

**Administrador — sin acceso a datos clínicos (decisión de diseño):** el Administrador no puede ver agenda, pacientes, historia clínica, evoluciones, radiografías ni cuentas corrientes. Esta separación protege la privacidad de los pacientes: quien gestiona los accesos al sistema no necesita ni debe ver información clínica. Solo accede a la gestión de usuarios y a su propio perfil.

---

## 3. Requerimientos Globales (No Funcionales)

* **RG-01 — Carga progresiva (Fricción mínima):** Para registrar un paciente y asignarle un turno solo se exigirán **Apellido, Nombre y Teléfono/Celular**. El resto de la ficha (DNI, domicilio, obra social, historia clínica) se completa de forma opcional durante la consulta.
* **RG-02 — Seguridad y aislamiento de permisos:** Las restricciones por rol y propiedad de turnos/evoluciones deben aplicarse a nivel de base de datos/servidor, no solo ocultando botones en la interfaz.
* **RG-03 — Privacidad de archivos médicos:** Las radiografías (imágenes y PDFs) deben almacenarse en repositorios privados y servirse únicamente mediante URLs firmadas temporales a usuarios autenticados.
* **RG-04 — Optimización de almacenamiento:** Las imágenes subidas como RX deben validarse en tamaño (máx. 5 MB) y comprimirse antes de almacenarse para maximizar la cuota gratuita.
* **RG-05 — Disponibilidad:** El sistema debe exponer un endpoint de verificación de salud (`/api/health`) para mantener activa la conexión con la base de datos y monitorear disponibilidad.
* **RG-06 — Diseño responsivo:** Aunque el uso principal es en PC de escritorio en el consultorio, la agenda y la ficha del paciente deben ser consultables desde dispositivos móviles.
* **RG-07 — Encabezados de seguridad:** Todas las respuestas incluyen encabezados de seguridad (Content-Security-Policy, X-Frame-Options/frame-ancestors, X-Content-Type-Options, Referrer-Policy, Permissions-Policy y HSTS).
* **RG-08 — Monitoreo de errores:** *Pospuesto* (decisión del 2026-12-07): por ahora no se integra un servicio de monitoreo.

---

## 4. Requerimientos Funcionales

### Módulo 1: Autenticación y Usuarios
* **RF-01:** Inicio y cierre de sesión con correo electrónico y contraseña.
* **RF-02:** Identificación del perfil activo (nombre de la odontóloga y color identificatorio en la agenda).
* **RF-21 — Marca visual:** La aplicación utiliza el **logotipo** en la pantalla de inicio de sesión y el **isotipo** junto al nombre "Malva" en el encabezado del menú lateral, en el encabezado móvil y como favicon. El dorado de la marca se usa solo como acento decorativo y nunca para indicar estados (ver `DESIGN.md`).

### Módulo 2: Agenda y Turnos
* **RF-03:** Visualización de agenda en vista **Diaria** y **Semanal**.
* **RF-04:** Filtro rápido entre **"Todos los turnos"** y **"Mis turnos"**, diferenciando visualmente por color a qué doctora pertenece cada turno.
* **RF-05:** Creación de turnos únicamente para la odontóloga autenticada, asociando un paciente existente o creando uno rápido desde el mismo modal.
* **RF-06:** Duración predeterminada de **30 minutos** por turno, editable libremente por la odontóloga al crear o modificar el turno (ej. 15, 30, 45, 60 min).
* **RF-07:** Gestión de estados del turno: `Pendiente`, `Confirmado`, `Atendido`, `Ausente`, `Cancelado`.
* **RF-08:** Reprogramación (cambio de fecha/hora) y cancelación permitida exclusivamente sobre turnos propios.
* **RF-24 — Horario de atención en la agenda:** Las franjas fuera del horario semanal de la doctora se muestran sombreadas. Cargar un turno fuera de ese horario **está permitido** (por ejemplo, urgencias), pero antes de guardar se muestra una confirmación: "Este turno está fuera del horario de atención de Dra. X. ¿Querés guardarlo igual?".
* **RF-25 — Registrar atención al marcar Atendido:** Al cambiar un turno a `Atendido` se abre el diálogo **"Registrar atención"**, que puede omitirse. Campos: *concepto* (obligatorio), *descripción* (opcional), *pieza* (opcional) y *monto* (opcional). Al confirmar se crea la evolución clínica y, si hay monto, el cargo en la cuenta corriente, ambos de forma atómica y vinculados al turno.

### Módulo 3: Pacientes e Historia Clínica (Compartida)
* **RF-09:** Buscador instantáneo de pacientes por apellido, nombre o DNI.
* **RF-27 — Fila de paciente clickeable:** En el listado de pacientes, toda la fila es clickeable y lleva a la ficha; se indica con un chevron (">") al final de la fila.
* **RF-10:** Ficha filiatoria con los campos de la tarjeta actual: Apellido, Nombre, Fecha de Nacimiento (cálculo automático de edad), DNI, Obra Social (texto libre), N° de Afiliado, Domicilio, Localidad, Teléfono y Celular.
* **RF-11:** Cuestionario de Historia Clínica (Anamnesis) estructurado según la ficha actual:
  * Preguntas abiertas/cerradas: atención médica habitual, enfermedad grave/operación, medicación actual (Sí/No + ¿Cuál?), toma aspirinas frecuentemente, embarazo, problemas graves en tratamientos previos, fuma.
  * Checklist de afecciones (Sí/No): Fiebre reumática, afecciones cardíacas, presión arterial alta, infecciones reiteradas, alergias, asma, diabetes, SIDA, hepatitis, artritis, úlcera, problemas renales, tuberculosis, enf. venéreas, hemofilia, tumores, epilepsia, sinusitis, hemorragia, otras (texto).
  * Campo de observaciones generales.
* **RF-12:** **Alertas clínicas visuales:** Si el paciente tiene marcado "Sí" en condiciones de riesgo (ej. alergias, diabetes, hipertensión, embarazo, anticoagulantes/aspirinas, hemofilia), mostrar un banner o etiquetas destacadas en la cabecera de su ficha para que cualquier doctora lo vea de inmediato.

### Módulo 4: Evolución Clínica, Odontograma y RX
* **RF-13:** Odontograma interactivo compartido por paciente, permitiendo marcar estados por pieza y/o cara dental, guardando la fecha de última actualización.
* **RF-14:** Registro cronológico de evoluciones clínicas. Cada entrada guarda: Fecha, Odontóloga (automático), Pieza dental (opcional), Ubicación/Lesión (opcional), Tratamiento/Descripción, Conductometría/RX (texto) y Observaciones.
* **RF-15:** Adjuntar archivos (imágenes JPG/PNG/WebP o PDF) de radiografías asociados a una evolución o a la galería del paciente, con vista previa y descarga segura.
* **RF-16:** Solo la odontóloga que creó una evolución puede editarla o eliminarla; la otra odontóloga tiene acceso de lectura completo.

### Módulo 5: Cuenta Corriente del Paciente
* **RF-17:** Separación clara entre **Cargos (Debe)** y **Pagos (Haber)** en el historial financiero del paciente, evitando mezclarlos en una sola línea rígida.
* **RF-18:** Posibilidad de cargar un arancel directamente al registrar una evolución clínica (generando automáticamente el cargo en cuenta corriente) o cargar un concepto manual.
* **RF-19:** Registro de pagos manuales indicando: Fecha, Monto, Medio de pago (`Efectivo` o `Transferencia`), Odontóloga que recibe y Observación opcional.
* **RF-20:** Cálculo automático en tiempo real del **Saldo del paciente** (`Total Cargos - Total Pagos`), calculado por doctora (cuenta corriente separada con cada odontóloga), indicando claramente si tiene deuda pendiente o está al día.
* **RF-26 — Descripción en cargo manual:** El cargo manual admite una **descripción** opcional además del concepto, para dejar registro de lo realizado.

### Módulo 6: Administración y Perfil
* **RF-22 — Gestión de usuarios por el Administrador:** Solo el Administrador puede crear cuentas de odontóloga y secretaria (correo, contraseña inicial, nombre, apellido y rol), editar sus datos y rol, y activarlas o desactivarlas. Ni las doctoras ni las secretarias pueden crear usuarios.
* **RF-23 — Perfil propio:** Cada usuario puede editar su nombre, apellido, teléfono/contacto, foto de perfil y **horario de trabajo semanal**. El **correo electrónico no es editable**, porque es el usuario de acceso.

### Módulo 7: Panel de inicio
Pantalla de entrada (`/inicio`) después de iniciar sesión, con contenido según el rol. El **Administrador no tiene panel**: solo gestiona usuarios y sigue entrando a `/usuarios`.
* **RF-28 — Mi día (odontóloga):** Próximo turno destacado y lista de los turnos de hoy de la doctora (hora, paciente, estado), con acceso rápido a marcar `Atendido` y abrir "Registrar atención".
* **RF-29 — Turnos sin cerrar (odontóloga):** Turnos propios de días anteriores que siguen en `Pendiente` o `Confirmado`, para cerrarlos (`Atendido`, `Ausente` o `Cancelado`) y no dejar evoluciones ni cargos sin registrar.
* **RF-30 — Mi caja y Mi mes (odontóloga):** Cobrado en su cuenta hoy, en la semana y en el mes (separado en efectivo y transferencia), deuda total de sus pacientes y los 5 que más deben; y del mes: turnos atendidos, porcentaje de ausencias, pacientes nuevos y ocupación (horas con turno sobre horas de atención).
* **RF-31 — Panel de la secretaria:** Turnos de hoy de todas las doctoras, turnos de mañana sin confirmar con el teléfono del paciente, pagos que registró hoy y pacientes con deuda.

### Módulo 8: Mejoras v3 (acceso, cuentas, seguridad y seguimiento de pacientes)
* **RF-32 — Restablecer contraseña por el Administrador:** No hay recuperación por correo. Si una odontóloga o secretaria olvida su contraseña, el Administrador la restablece desde `/usuarios` asignándole una **contraseña temporal** que le comunica personalmente.
* **RF-33 — Cambio obligatorio de contraseña temporal:** Al ingresar con una contraseña temporal (la inicial de una cuenta nueva o una restablecida), el sistema exige elegir una contraseña nueva antes de usar cualquier otra pantalla.
* **RF-34 — Anular un movimiento de la cuenta corriente:** Un cargo o pago cargado por error se **anula**, nunca se edita ni se borra. Solo la **odontóloga** puede anular, y únicamente movimientos de su propia cuenta. La anulación exige un motivo y registra quién la hizo y cuándo. El movimiento queda visible en el historial como "Anulado" (con el motivo) y deja de contar en el saldo y en los totales del panel.
* **RF-35 — Recordatorio de turno por WhatsApp:** En los turnos (agenda y panel de inicio), un botón "Recordar por WhatsApp" abre WhatsApp con el número del paciente y un mensaje ya armado (paciente, doctora, día y hora del turno). El envío lo hace la persona desde su WhatsApp; la app no envía mensajes sola.
* **RF-36 — Recordatorio de controles:** En el panel de inicio (`/inicio`) de la odontóloga y de la secretaria, la tarjeta "Controles pendientes" lista pacientes cuya última atención (`Atendido`) fue hace **6 meses o más** y que no tienen un turno futuro, con la fecha de la última visita, la doctora y el botón "Recordar por WhatsApp" con un mensaje para agendar un control. La odontóloga ve sus pacientes; la secretaria ve los de todas las doctoras.
* **RF-37 — Corregir un movimiento de la cuenta corriente:** Un movimiento no se edita en el lugar. "Corregir" anula el original con motivo "Corregido" y registra, en la misma operación, un movimiento nuevo del mismo tipo con los datos corregidos (fecha, monto, medio de pago, concepto/observación). Solo la **odontóloga**, en su propia cuenta, y solo sobre movimientos no anulados. El historial muestra ambos: el original como "Anulado" y el corregido como vigente.

---

## 5. Flujos de Actividad (Casos de Uso Principales)

### CU-01: Agendar y Gestionar Turno
```mermaid
flowchart TD
    A[Odontóloga abre Agenda] --> B{¿Paciente existe?}
    B -- Sí --> C[Busca y selecciona paciente]
    B -- No --> D[Alta rápida: Nombre, Apellido, Teléfono]
    D --> C
    C --> E[Selecciona fecha, hora y duración<br/>Default: 30 min]
    E --> F[Guarda turno asignado a sí misma]
    F --> G[Turno visible para todas las doctoras]
    G --> H{¿Acción posterior?}
    H -- Es su turno --> I[Puede reprogramar, cambiar estado o cancelar]
    H -- Es de otra doctora --> J[Solo lectura]
    I --> K{¿Marca como Atendido?}
    K -- Sí --> L[Se abre Registrar atención<br/>Concepto, descripción, pieza, monto]
    L --> M{¿Omite el registro?}
    M -- No --> N[Se crean evolución + cargo de forma atómica]
    M -- Sí --> O[Solo cambia el estado]
```

Si el turno se carga fuera del horario de atención de la doctora, antes de guardar se muestra una advertencia que puede confirmarse (RF-24).

### CU-02: Atención en Consultorio (Ficha, Odontograma y RX)
```mermaid
flowchart TD
    A[Abre turno o busca paciente] --> B[Visualiza cabecera + Alertas Médicas]
    B --> C{¿Primera vez o faltan datos?}
    C -- Sí --> D[Completa Historia Clínica / Anamnesis]
    C -- No --> E[Revisa historial y Odontograma]
    D --> E
    E --> F[Registra nueva Evolución Clínica]
    F --> G{¿Actualiza Odontograma?}
    G -- Sí --> H[Marca piezas/caras y guarda]
    G -- No --> I{¿Adjunta RX?}
    H --> I
    I -- Sí --> J[Sube imagen/PDF comprimido a storage privado]
    I -- No --> K{¿Tiene arancel?}
    J --> K
    K -- Sí --> L[Ingresa monto -> Genera Cargo en Cta. Cte.]
    K -- No --> M[Marca turno como Atendido]
    L --> M
```

### CU-03: Registro de Pago en Cuenta Corriente
```mermaid
flowchart TD
    A[Entra a Cuenta Corriente del Paciente] --> B[Ve listado de Cargos, Pagos y Saldo actual]
    B --> C[Clic en 'Registrar Pago']
    C --> D[Ingresa Monto, Fecha y Medio<br/>Efectivo / Transferencia]
    D --> E[Guarda movimiento]
    E --> F[Sistema recalcula Saldo automáticamente]
```

### CU-04: Alta de Usuario por el Administrador
```mermaid
flowchart TD
    A[Administrador abre Usuarios] --> B[Clic en 'Nuevo usuario']
    B --> C[Ingresa correo, contraseña inicial, nombre, apellido y rol<br/>Odontóloga / Secretaria]
    C --> D{¿Datos válidos y correo no registrado?}
    D -- No --> E[Muestra error legible y no crea la cuenta]
    D -- Sí --> F[Servidor crea cuenta y perfil]
    F --> G[Usuario aparece activo en el listado]
    G --> H[Administrador entrega la contraseña inicial de forma segura]
```

### CU-05: Edición de Perfil Propio
```mermaid
flowchart TD
    A[Usuario abre su Perfil desde el menú de usuario] --> B[Edita nombre, apellido y teléfono/contacto]
    B --> C[Opcional: sube foto de perfil]
    C --> D[Opcional: define horario semanal por día]
    D --> E[Guarda cambios]
    E --> F[El nombre y la foto se reflejan en el menú<br/>El horario se sombrea en la agenda]
```
El correo electrónico se muestra como dato de solo lectura.
