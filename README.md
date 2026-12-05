# Bolsa de Trabajo — IESTP “Manuel Seoane Corrales”

Aplicación web 100 % estática del proceso TO-BE definido para la Bolsa de Trabajo. No usa backend, Node.js, dependencias, módulos ES, `fetch` ni servicios externos; funciona abriendo `index.html` o desplegando la carpeta en Vercel / GitHub Pages.

## Inicio

1. Abre `index.html` en un navegador moderno.
2. En la pantalla inicial elige uno de los tres perfiles: **Empresa empleadora**, **Estudiante / Egresado** o **Servicio de Empleabilidad**.
3. Ingresa las credenciales del perfil elegido para entrar a su vista.
4. Usa **Cerrar sesión** en la barra superior para volver a la pantalla de perfiles.

Credenciales de prueba:

| Perfil | Usuario / correo | Contraseña |
|---|---|---|
| Empresa empleadora | `empresa@seoane.pe` | `Empresa123*` |
| Estudiante / Egresado | `egresado@seoane.pe` | `Egresado123*` |
| Servicio de Empleabilidad | `empleabilidad@seoane.pe` | `Empleabilidad123*` |

El estado se guarda en `localStorage` con la clave `bolsa-tobe-static-v2`; el rol activo usa `bolsa-tobe-role-v1`.

## Actores y pasos implementados

### Empresa empleadora

- **Registrar vacante:** formulario web para registrar vacantes o plazas EFSRT con RUC, rubro, perfil y condiciones. La validación automática del RUC y de los datos asigna el estado **Publicada** o **En revisión por Servicio de Empleabilidad**.
- **Panel de empresa:** dos sub-paneles. **Postulaciones recibidas** lista a los postulantes con su compatibilidad y abre el detalle con toda su información para **Contratar** o **Rechazar**, notificando automáticamente al postulante. **Ranking de candidatos** muestra un dashboard minimalista con el nombre y porcentaje de compatibilidad por vacante. Si al rechazar no queda ninguna contratación, la vacante se reabre automáticamente.

### Estudiante / Egresado

- **Evento EFSRT:** registro del cierre de prácticas, con alta o actualización automática en la bolsa.
- **Paso 5:** perfil único en línea y listado de vacantes publicadas para postular con ese perfil.
- **Pasos 4 y 8:** notificaciones de vacantes afines y encuesta automática posterior a la colocación.

### Servicio de Empleabilidad

- **Paso 3:** panel de revisión por excepción con empresas y vacantes observadas. Aprueba para publicar o rechaza para notificar y finalizar el flujo.
- **Pasos 4 y 6:** difusión de vacantes publicadas y ampliación cuando no hay candidatos compatibles.
- **Paso 8:** tablero con resultados de encuestas en línea y generación/exportación del reporte **Conecta MINEDU**.

## Estructura

```text
bolsa-trabajo-tobe/
├─ index.html
├─ css/styles.css
├─ js/
│  ├─ data.js       Semilla, catálogos, localStorage y datos de prueba
│  ├─ matching.js   Validación de RUC y algoritmo de matching
│  ├─ reports.js    Consolidado y exportación CSV Conecta MINEDU
│  └─ app.js        Vistas, navegación y acciones por actor
├─ SEOANE-LOGO-JoseLuis.jpg
└─ README.md
```

## Matching

El puntaje va de 0 a 100 y usa pesos fijos:

| Factor | Puntos |
|---|---:|
| Programa de estudios, requisito obligatorio | 40 |
| Competencias técnicas declaradas | 30 |
| Experiencia o EFSRT vinculada al rubro | 15 |
| Ubicación y cercanía | 10 |
| Disponibilidad de turno | 5 |

## Conecta MINEDU

El CSV se genera con BOM UTF-8, delimitador coma, CRLF, cabeceras de Conecta MINEDU y neutralización de fórmulas.
