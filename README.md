# Sistema Web de Intermediación Laboral y Seguimiento de Egresados — TO-BE

Implementación **100 % estática** del subproceso “Bolsa de trabajo” del Servicio de Empleabilidad del IESTP “Manuel Seoane Corrales”. No requiere Node.js, backend ni servidor local: abre `index.html` o despliega la carpeta tal cual en Vercel / GitHub Pages.

## Inicio

1. Abre `index.html` en un navegador moderno (Chrome, Brave, Edge, Firefox).
2. Usa el selector **Ver como** de la barra superior para cambiar de rol en un clic.
3. Los cambios se guardan en `localStorage`. Para volver al estado original, pulsa **Restaurar demo**.

No hay dependencias, rutas absolutas, módulos ES, `fetch` ni servicios externos; por eso funciona con escudos de privacidad activos y desde `file://`.

## Estructura

```text
bolsa-trabajo-tobe/
├─ index.html        Estructura semántica y carga de recursos con rutas relativas ./
├─ css/
│  └─ styles.css     Diseño modular, sobrio y responsive desde 360 px
├─ js/
│  ├─ data.js        Semilla IESTP, catálogos, localStorage y restauración demo
│  ├─ matching.js    Matching 0–100, validación de RUC y reglas puras
│  ├─ reports.js     5 indicadores TO-BE y exportación CSV Conecta MINEDU
│  └─ app.js         Vistas, navegación, acciones por rol, toasts y DOM
└─ README.md
```

## Perfiles de demostración

| Perfil | Uso principal |
|---|---|
| Empresa empleadora | Registro de empresa, publicación de vacantes, ranking directo y decisión de selección |
| Egresado / estudiante | Perfil único, consentimiento Ley N.º 29733, postulación en 1 clic y encuestas |
| Servicio de Empleabilidad | Validación por excepción, ponderaciones, cierre EFSRT, encuestas y reportes |
| Dirección General y Calidad | Tablero ejecutivo y exportación a Conecta MINEDU |

## Flujo TO-BE implementado

El mapa **Proceso** muestra los 4 carriles (empresa, egresado, Servicio y sistema web), las 8 actividades núcleo `A1`–`A8`, las 4 compuertas (`¿verificada?`, `¿aprueba?`, `¿hay match?`, `¿fue contratado?`) y el evento `C1` de cierre de EFSRT.

### M1 – Empresas

- Registro con RUC validado por módulo 11, prefijo y reglas de integridad.
- Si está verificada y completa, se publica directamente; si es dudosa, va a la bandeja del Servicio.
- El Servicio aprueba o rechaza con observaciones solo casos dudosos.

### M2 – Vacantes

- Formulario estructurado en dos pasos; estados `pendiente`, `publicada` y `cerrada`.
- Publicación automática y notificación a perfiles afines.
- Si no hay match, se amplía la difusión; si no hay contratación, se puede reabrir.

### M3 – Perfil único

- Datos personales, programa de los 7 del instituto, año de egreso, competencias, experiencia, EFSRT, situación laboral y consentimiento informado.

### M4 – Matching y ranking

Puntaje 0–100 con pesos configurables (deben sumar 100):

| Factor | Puntos |
|---|---:|
| Programa de estudios (obligatorio para postular) | 40 |
| Competencias técnicas declaradas | 30 |
| Experiencia o EFSRT en el rubro | 15 |
| Ubicación y cercanía | 10 |
| Disponibilidad de turno | 5 |

El ranking apoya la decisión; **la selección final es de la empresa**.

### M5 – EFSRT

El cierre de prácticas da de alta o actualiza automáticamente al egresado en la bolsa y deja traza en la bitácora.

### M6 – Seguimiento

Envío simulado de encuestas, recordatorios automáticos y actualización de la situación ocupacional y pertinencia del puesto.

### M7 – Indicadores y Conecta

Cálculo en tiempo real de los 5 indicadores con fórmula, AS-IS, meta TO-BE, periodicidad y base de cálculo:

1. Tasa de colocación laboral — meta `> 65%` (semestral).
2. Tiempo medio de intermediación — meta `< 7 días hábiles` (mensual).
3. Índice de respuesta de egresados — meta `> 80%` (semestral).
4. Errores en el reporte a Conecta — meta `< 5%` (por reporte).
5. Egresados con perfil actualizado — meta `> 70%` (semestral).

El CSV se descarga con BOM UTF-8, delimitador coma, CRLF, cabeceras de Conecta MINEDU y neutralización de fórmulas.

### M8 – Administración y seguridad

Bitácora trazable, ajuste de ponderaciones, parámetros operativos, respaldo/exportación JSON y restauración de datos demo.

## Persistencia

- Estado: clave `bolsa-tobe-static-v1` en `localStorage`.
- Rol activo: clave `bolsa-tobe-role-v1` en `localStorage`.
- Si el navegador bloquea el almacenamiento, la aplicación sigue funcionando en memoria durante la sesión.

La conexión con la base de datos relacional definitiva se realizará en una etapa posterior reemplazando únicamente la capa de acceso a datos de `js/data.js`.
