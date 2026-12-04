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

El sistema contempla dos roles desde su diseño base. En el lanzamiento inicial solo operará el rol **Odontóloga**.

| Funcionalidad / Módulo | Odontóloga (Activo MVP) | Secretaria (Futuro) |
| :--- | :---: | :---: |
| Ver agenda completa (todas las profesionales) | Sí | Sí |
| Filtrar agenda por profesional | Sí | Sí |
| Crear, editar, reprogramar y cancelar turnos **propios** | Sí | N/A |
| Crear, editar, reprogramar y cancelar turnos de **otra doctora** | **No** | Sí |
| Crear y editar datos filiatorios de pacientes | Sí | Sí |
| Ver y editar Historia Clínica (Anamnesis) | Sí | **No** |
| Ver y editar Odontograma | Sí | **No** |
| Agregar evoluciones clínicas y subir RX | Sí | **No** |
| Editar/eliminar evoluciones clínicas **propias** | Sí | **No** |
| Editar/eliminar evoluciones de **otra doctora** | **No** | **No** |
| Ver cuenta corriente, cargar aranceles y registrar pagos | Sí | Sí (configurable) |

---

## 3. Requerimientos Globales (No Funcionales)

* **RG-01 — Carga progresiva (Fricción mínima):** Para registrar un paciente y asignarle un turno solo se exigirán **Apellido, Nombre y Teléfono/Celular**. El resto de la ficha (DNI, domicilio, obra social, historia clínica) se completa de forma opcional durante la consulta.
* **RG-02 — Seguridad y aislamiento de permisos:** Las restricciones por rol y propiedad de turnos/evoluciones deben aplicarse a nivel de base de datos/servidor, no solo ocultando botones en la interfaz.
* **RG-03 — Privacidad de archivos médicos:** Las radiografías (imágenes y PDFs) deben almacenarse en repositorios privados y servirse únicamente mediante URLs firmadas temporales a usuarios autenticados.
* **RG-04 — Optimización de almacenamiento:** Las imágenes subidas como RX deben validarse en tamaño (máx. 5 MB) y comprimirse antes de almacenarse para maximizar la cuota gratuita.
* **RG-05 — Disponibilidad:** El sistema debe exponer un endpoint de verificación de salud (`/api/health`) para mantener activa la conexión con la base de datos y monitorear disponibilidad.
* **RG-06 — Diseño responsivo:** Aunque el uso principal es en PC de escritorio en el consultorio, la agenda y la ficha del paciente deben ser consultables desde dispositivos móviles.

---

## 4. Requerimientos Funcionales

### Módulo 1: Autenticación y Usuarios
* **RF-01:** Inicio y cierre de sesión con correo electrónico y contraseña.
* **RF-02:** Identificación del perfil activo (nombre de la odontóloga y color identificatorio en la agenda).

### Módulo 2: Agenda y Turnos
* **RF-03:** Visualización de agenda en vista **Diaria** y **Semanal**.
* **RF-04:** Filtro rápido entre **"Todos los turnos"** y **"Mis turnos"**, diferenciando visualmente por color a qué doctora pertenece cada turno.
* **RF-05:** Creación de turnos únicamente para la odontóloga autenticada, asociando un paciente existente o creando uno rápido desde el mismo modal.
* **RF-06:** Duración predeterminada de **30 minutos** por turno, editable libremente por la odontóloga al crear o modificar el turno (ej. 15, 30, 45, 60 min).
* **RF-07:** Gestión de estados del turno: `Pendiente`, `Confirmado`, `Atendido`, `Ausente`, `Cancelado`.
* **RF-08:** Reprogramación (cambio de fecha/hora) y cancelación permitida exclusivamente sobre turnos propios.

### Módulo 3: Pacientes e Historia Clínica (Compartida)
* **RF-09:** Buscador instantáneo de pacientes por apellido, nombre o DNI.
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
* **RF-20:** Cálculo automático en tiempo real del **Saldo del paciente** (`Total Cargos - Total Pagos`), indicando claramente si tiene deuda pendiente o está al día.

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
```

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