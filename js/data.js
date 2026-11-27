(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var STORAGE_KEY = 'bolsa-tobe-static-v1';
  var ROLE_KEY = 'bolsa-tobe-role-v1';
  var DAY = 86400000;

  var PROGRAMS = [
    { id: 'desarrollo-sistemas', code: 'DSI', name: 'Desarrollo de Sistemas de Información', rubro: 'tecnología', keywords: ['software', 'sistemas', 'programación', 'datos', 'soporte', 'informática'] },
    { id: 'electricidad-industrial', code: 'EIC', name: 'Electricidad Industrial', rubro: 'electricidad', keywords: ['electricidad', 'electrotecnia', 'mantenimiento eléctrico', 'instalaciones'] },
    { id: 'mecanica-produccion', code: 'MPI', name: 'Mecánica de Producción Industrial', rubro: 'industria', keywords: ['mecánica', 'producción', 'industrial', 'mantenimiento', 'fábrica'] },
    { id: 'mecatronica-automotriz', code: 'MAU', name: 'Mecatrónica Automotriz', rubro: 'automotriz', keywords: ['automotriz', 'vehículos', 'mecatrónica', 'taller', 'motores'] },
    { id: 'enfermeria-tecnica', code: 'ETE', name: 'Enfermería Técnica', rubro: 'salud', keywords: ['enfermería', 'salud', 'hospital', 'clínica', 'pacientes'] },
    { id: 'quimica-industrial', code: 'QIM', name: 'Química Industrial', rubro: 'química', keywords: ['química', 'laboratorio', 'análisis', 'producción', 'calidad'] },
    { id: 'contabilidad', code: 'CON', name: 'Contabilidad', rubro: 'administración', keywords: ['contabilidad', 'finanzas', 'tributario', 'administración', 'facturación'] }
  ];

  var ROLES = [
    { id: 'empresa', label: 'Empresa empleadora', short: 'Empresa', userId: 'usr-emp-1', view: 'misVacantes' },
    { id: 'egresado', label: 'Egresado / estudiante', short: 'Egresado', userId: 'usr-egresado-1', view: 'vacantes' },
    { id: 'admin', label: 'Servicio de Empleabilidad', short: 'Empleabilidad', userId: 'usr-admin', view: 'validacion' },
    { id: 'direccion_calidad', label: 'Dirección General y Calidad', short: 'Dirección y Calidad', userId: 'usr-direccion', view: 'tablero' }
  ];

  var TABS = {
    empresa: ['inicio', 'vacantes', 'vacanteNueva', 'misVacantes', 'ranking', 'empresaPerfil', 'acceso', 'proceso', 'notificaciones'],
    egresado: ['inicio', 'vacantes', 'postulaciones', 'perfil', 'encuestas', 'acceso', 'proceso', 'notificaciones'],
    admin: ['inicio', 'validacion', 'vacantes', 'efsrt', 'encuestas', 'tablero', 'reportes', 'admin', 'bitacora', 'respaldos', 'acceso', 'proceso', 'notificaciones'],
    direccion_calidad: ['inicio', 'tablero', 'reportes', 'proceso', 'notificaciones']
  };

  var TAB_LABELS = {
    inicio: 'Inicio',
    vacantes: 'Vacantes',
    vacanteNueva: 'Publicar vacante',
    misVacantes: 'Mis vacantes',
    ranking: 'Ranking de candidatos',
    empresaPerfil: 'Mi empresa',
    postulaciones: 'Mis postulaciones',
    perfil: 'Mi perfil único',
    encuestas: 'Encuestas',
    validacion: 'Validación',
    efsrt: 'EFSRT',
    tablero: 'Tablero',
    reportes: 'Reporte Conecta',
    admin: 'Administración',
    bitacora: 'Bitácora',
    respaldos: 'Respaldos',
    acceso: 'Acceso y registro',
    proceso: 'Mapa TO-BE',
    notificaciones: 'Notificaciones'
  };

  var TURNOS = ['Mañana', 'Tarde', 'Noche', 'Completo'];
  var SITUACIONES = ['Empleado', 'Independiente', 'En prácticas / EFSRT', 'Buscando empleo', 'No ocupado', 'Otro'];
  var RUBROS = ['tecnología', 'electricidad', 'industria', 'automotriz', 'salud', 'química', 'administración'];
  var CONSENT_VERSION = '1.0-Ley29733-2026';

  var WEIGHTS = {
    programa: { max: 100, recommended: 40, label: 'Programa de estudios', detail: 'Requisito obligatorio para postular' },
    competencias: { max: 100, recommended: 30, label: 'Competencias técnicas', detail: 'Declaradas frente a las requeridas' },
    experiencia: { max: 100, recommended: 15, label: 'Experiencia / EFSRT', detail: 'Vinculada al rubro de la vacante' },
    ubicacion: { max: 100, recommended: 10, label: 'Ubicación y cercanía', detail: 'Mismo distrito o Lima Metropolitana' },
    turno: { max: 100, recommended: 5, label: 'Disponibilidad de turno', detail: 'Turno declarado por el egresado' }
  };

  var DEFAULT_WEIGHTS = { programa: 40, competencias: 30, experiencia: 15, ubicacion: 10, turno: 5 };

  var INDICATORS = [
    { id: 'colocacion', title: 'Tasa de colocación laboral', formula: '(Egresados contratados / Total egresados postulantes) * 100', asIs: 'Sin medición sistemática', target: '> 65%', period: 'Semestral', direction: 'min', threshold: 65, description: 'Colocaciones efectivas registradas desde las postulaciones enviadas a las empresas.' },
    { id: 'tiempo', title: 'Tiempo medio de intermediación', formula: 'Sumatoria de días hábiles de publicación a contratación / Total de ofertas', asIs: 'Hasta 15 días hábiles', target: '< 7 días hábiles', period: 'Mensual', direction: 'max', threshold: 7, description: 'Días hábiles entre la publicación de la vacante y el registro de contratación.' },
    { id: 'respuesta', title: 'Índice de respuesta de egresados', formula: '(Egresados que respondieron / convocados) * 100', asIs: 'Bajo, sin línea base', target: '> 80%', period: 'Semestral', direction: 'min', threshold: 80, description: 'Encuestas de seguimiento ocupacional respondidas frente a las convocatorias enviadas.' },
    { id: 'errores', title: 'Errores en el reporte a Conecta', formula: '(Registros con error / Total de registros) * 100', asIs: '> 40%', target: '< 5%', period: 'Por reporte', direction: 'max', threshold: 5, description: 'Registros observados por DNI, consentimiento o datos incompletos en el consolidado.' },
    { id: 'perfiles', title: 'Egresados con perfil actualizado', formula: '(Perfiles actualizados últimos 12 meses / Total de perfiles) * 100', asIs: 'No existe perfil único', target: '> 70%', period: 'Semestral', direction: 'min', threshold: 70, description: 'Perfiles únicos con actualización verificable en los últimos doce meses.' }
  ];

  var PRINCIPLES = [
    { title: 'Estandarización de la información', detail: 'Formularios estructurados para empresa, vacante, perfil único, EFSRT y encuestas.' },
    { title: 'Automatización de tareas repetitivas', detail: 'Validación de RUC, publicación y notificación, matching y envío de candidatos, encuestas y exportación a Conecta.' },
    { title: 'Integración EFSRT – bolsa de trabajo', detail: 'El cierre de EFSRT da de alta o actualiza automáticamente al estudiante o egresado.' },
    { title: 'Trazabilidad', detail: 'Historial de cada postulación, envío, ranking, cierre EFSRT, encuesta y colocación.' },
    { title: 'Protección de datos personales', detail: 'Consentimiento informado explícito conforme a la Ley N.º 29733 y acceso por roles.' }
  ];

  var PROCESS_LANES = [
    { id: 'empresa', title: '1. Empresa empleadora', activities: [
      { id: 'A1', label: 'Registro de empresa y validación automática del RUC', module: 'M1' },
      { id: 'A2', label: 'Publicación de vacante en formulario estructurado', module: 'M2' },
      { id: 'A3', label: 'Recepción del ranking y evaluación de candidatos', module: 'M4' },
      { id: 'A4', label: 'Registro del resultado: contratación o reapertura', module: 'M2' }
    ] },
    { id: 'sistema', title: '2. Sistema web de intermediación', activities: [
      { id: 'A5', label: 'Validación automática, publicación y notificación a perfiles afines', module: 'M1/M2' },
      { id: 'A6', label: 'Matching, ranking y envío directo de candidatos', module: 'M4' },
      { id: 'A7', label: 'Cierre de EFSRT y alta o actualización automática en bolsa', module: 'M5' },
      { id: 'A8', label: 'Encuesta, consolidado y exportación a Conecta MINEDU', module: 'M6/M7' }
    ] },
    { id: 'servicio', title: '3. Servicio de Empleabilidad', activities: [
      { id: 'S1', label: 'Supervisión por excepción: revisar solo casos dudosos', module: 'M1/M2' },
      { id: 'S2', label: 'Gestión de ponderaciones del algoritmo de matching', module: 'M4/M8' },
      { id: 'S3', label: 'Monitoreo de indicadores y calidad del reporte', module: 'M7' }
    ] },
    { id: 'egresado', title: '4. Egresados y EFSRT', activities: [
      { id: 'E1', label: 'Perfil único autoactualizable y consentimiento informado', module: 'M3' },
      { id: 'E2', label: 'Postulación en línea con perfil único', module: 'M4' },
      { id: 'E3', label: 'Respuesta a encuestas de seguimiento ocupacional', module: 'M6' }
    ] }
  ];

  var GATES = [
    { id: 'verificada', question: '¿Verificada?', detail: 'RUC y datos completos → publicación; si es dudosa → bandeja del Servicio.' },
    { id: 'aprueba', question: '¿Aprueba?', detail: 'El Servicio aprueba o rechaza con observaciones; el rechazo cierra el flujo.' },
    { id: 'match', question: '¿Hay match?', detail: 'Con candidatos compatibles se envía el ranking; sin match se amplía la difusión.' },
    { id: 'contratado', question: '¿Fue contratado?', detail: 'Sí → cierre de vacante y colocación; no → reapertura de la vacante.' }
  ];

  var AUDIT_ACTIONS = {
    LOGIN: 'acceso.login',
    ROLE_SWITCH: 'acceso.cambio_rol',
    COMPANY_CREATE: 'empresa.registro',
    COMPANY_VERIFY: 'empresa.verificacion',
    COMPANY_REJECT: 'empresa.rechazo',
    VACANCY_CREATE: 'vacante.registro',
    VACANCY_PUBLISH: 'vacante.publicacion',
    VACANCY_REVIEW: 'vacante.revision',
    VACANCY_REJECT: 'vacante.rechazo',
    VACANCY_REOPEN: 'vacante.reapertura',
    VACANCY_DIFFUSION: 'vacante.difusion',
    MATCH_SEND: 'postulacion.envio',
    MATCH_SELECT: 'postulacion.seleccion',
    HIRE: 'colocacion.contratacion',
    NO_HIRE: 'colocacion.sin_contratacion',
    PROFILE_UPDATE: 'perfil.actualizacion',
    CONSENT: 'perfil.consentimiento',
    EFSRT_CLOSE: 'efsrt.cierre',
    EFSRT_SYNC: 'efsrt.sincronizacion_bolsa',
    SURVEY_SEND: 'encuesta.envio',
    SURVEY_REMIND: 'encuesta.recordatorio',
    SURVEY_ANSWER: 'encuesta.respuesta',
    REPORT_EXPORT: 'conecta.exportacion',
    WEIGHTS_UPDATE: 'matching.ponderaciones',
    BACKUP_CREATE: 'respaldo.creacion',
    BACKUP_RESTORE: 'respaldo.restauracion_simulada',
    RESET: 'demo.restauracion'
  };

  var INSTITUTION = {
    name: 'IESTP “Manuel Seoane Corrales”',
    short: 'IESTP MSC',
    location: 'Av. Fernando Wiesse Cdra. 44, San Juan de Lurigancho, Lima',
    email: 'mesadepartes@seoane.edu.pe',
    code: 'IESTP-MSC'
  };

  var VALIDATION_RULES = {
    minCompanyFields: ['razonSocial', 'rubro', 'direccion', 'distrito', 'contactoNombre', 'email', 'telefono'],
    suspiciousRucPrefixes: ['16', '17'],
    overdueDaysForDoubt: 45
  };

  function uid(prefix) {
    var random = global.crypto && global.crypto.randomUUID
      ? global.crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12);
    return prefix + '-' + random;
  }

  function isoNow() {
    return new Date().toISOString();
  }

  function isoFromNow(days) {
    return new Date(Date.now() + days * DAY).toISOString();
  }

  function addDays(iso, days) {
    return new Date(new Date(iso).getTime() + days * DAY).toISOString();
  }

  function addBusinessDays(iso, count) {
    var date = new Date(iso);
    var added = 0;
    while (added < count) {
      date.setDate(date.getDate() + 1);
      var day = date.getDay();
      if (day !== 0 && day !== 6) added += 1;
    }
    return date.toISOString();
  }

  function dateOnly(value) {
    return value ? String(value).slice(0, 10) : '';
  }

  function formatDate(value) {
    if (!value) return '—';
    var date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatDateTime(value) {
    if (!value) return '—';
    var date = new Date(value);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleString('es-PE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    global.setTimeout(function () { URL.revokeObjectURL(url); }, 800);
  }

  function makeEvent(accion, detalle, fecha, usuario) {
    return { id: uid('evt'), fecha: fecha || isoNow(), accion: accion, detalle: detalle, usuario: usuario || 'sistema' };
  }

  var COMPANY_DATA = [
    { id: 'emp-01', ruc: '20601234701', razonSocial: 'Servicios Industriales Bayóvar S.A.C.', rubro: 'industria', direccion: 'Av. Bayóvar km 8, Lote 12', distrito: 'San Juan de Lurigancho', contactoNombre: 'Rosa Villanueva', email: 'rrhh@serviciosbayovar.com', telefono: '987654321', status: 'verificada', reason: '' },
    { id: 'emp-02', ruc: '20501928306', razonSocial: 'Clínica San Juan de Lurigancho S.A.C.', rubro: 'salud', direccion: 'Av. Fernando Wiesse 2450', distrito: 'San Juan de Lurigancho', contactoNombre: 'Dr. Luis Paredes', email: 'recursos.humanos@clinicasjl.com', telefono: '944842053', status: 'verificada', reason: '' },
    { id: 'emp-03', ruc: '20406753400', razonSocial: 'Talleres Mecánicos Wiesse E.I.R.L.', rubro: 'automotriz', direccion: 'Jr. Cusco 430', distrito: 'San Juan de Lurigancho', contactoNombre: 'Mario Salazar', email: 'tallereswiesse@gmail.com', telefono: '998112233', status: 'verificada', reason: '' },
    { id: 'emp-04', ruc: '20603564406', razonSocial: 'Soluciones Digitales Cono Este S.A.C.', rubro: 'tecnología', direccion: 'Av. Próceres de la Independencia 1890', distrito: 'San Juan de Lurigancho', contactoNombre: 'Andrea Ríos', email: 'postulaciones@solucionesdce.com', telefono: '921445566', status: 'verificada', reason: '' },
    { id: 'emp-05', ruc: '20503095701', razonSocial: 'Distribuidora Comercial Lima S.A.C.', rubro: 'administración', direccion: 'Av. Zarumilla 780', distrito: 'Ate', contactoNombre: 'Carlos Mendoza', email: 'rrhh@distribuidoralima.com', telefono: '976223344', status: 'verificada', reason: '' },
    { id: 'emp-06', ruc: '20607891207', razonSocial: 'Consultoría Eléctrica Andina S.A.C.', rubro: 'electricidad', direccion: 'Jr. Junín 210', distrito: 'San Juan de Lurigancho', contactoNombre: 'Pedro Flores', email: '', telefono: '', status: 'dudosa', reason: 'Faltan datos obligatorios de contacto; requiere validación del Servicio de Empleabilidad.' },
    { id: 'emp-07', ruc: '20999999999', razonSocial: 'Importadora Química del Sur S.A.C.', rubro: 'química', direccion: 'Av. Separadora Industrial 1210', distrito: 'Ate', contactoNombre: 'Néstor Campos', email: 'contacto@iquimicasur.com', telefono: '955667788', status: 'dudosa', reason: 'El dígito verificador del RUC no es válido (módulo 11).' }
  ];

  var VACANCY_DATA = [
    { id: 'vac-01', companyId: 'emp-04', cargo: 'Desarrollador Junior de Sistemas', tipo: 'empleo', programa: 'desarrollo-sistemas', competencias: ['JavaScript', 'SQL', 'Git'], turno: 'Mañana', condiciones: 'Contrato a plazo fijo, modalidad híbrida', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,800', publishedDaysAgo: 26, closeDaysAhead: 14, estado: 'cerrada', publicada: true },
    { id: 'vac-02', companyId: 'emp-02', cargo: 'Técnico de Enfermería – Área de Hospitalización', tipo: 'empleo', programa: 'enfermeria-tecnica', competencias: ['atención al paciente', 'signos vitales', 'curas'], turno: 'Noche', condiciones: 'Contrato indefinido, turno rotativo', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,450', publishedDaysAgo: 18, closeDaysAhead: 20, estado: 'publicada', publicada: true },
    { id: 'vac-03', companyId: 'emp-01', cargo: 'Técnico de Mantenimiento Industrial', tipo: 'empleo', programa: 'mecanica-produccion', competencias: ['mantenimiento industrial', 'lectura de planos'], turno: 'Tarde', condiciones: 'Contrato temporal, movilidad incluida', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,600', publishedDaysAgo: 12, closeDaysAhead: 18, estado: 'publicada', publicada: true },
    { id: 'vac-04', companyId: 'emp-03', cargo: 'Prácticas EFSRT en Diagnóstico Automotriz', tipo: 'EFSRT', programa: 'mecatronica-automotriz', competencias: ['diagnóstico de motores', 'electrónica'], turno: 'Mañana', condiciones: 'Prácticas de 480 horas, convenio EFSRT', distrito: 'San Juan de Lurigancho', salario: 'Beca de transporte', publishedDaysAgo: 9, closeDaysAhead: 25, estado: 'publicada', publicada: true },
    { id: 'vac-05', companyId: 'emp-05', cargo: 'Asistente de Contabilidad y Facturación', tipo: 'empleo', programa: 'contabilidad', competencias: ['facturación electrónica', 'conciliaciones', 'Excel avanzado'], turno: 'Mañana', condiciones: 'Contrato a plazo fijo', distrito: 'Ate', salario: 'S/ 2,200', publishedDaysAgo: 16, closeDaysAhead: 10, estado: 'cerrada', publicada: true },
    { id: 'vac-06', companyId: 'emp-04', cargo: 'Soporte Técnico y Base de Datos (EFSRT)', tipo: 'EFSRT', programa: 'desarrollo-sistemas', competencias: ['SQL', 'soporte técnico'], turno: 'Tarde', condiciones: 'Prácticas de 400 horas con tutor asignado', distrito: 'San Juan de Lurigancho', salario: 'Beca de transporte', publishedDaysAgo: 30, closeDaysAhead: -2, estado: 'cerrada', publicada: true },
    { id: 'vac-07', companyId: 'emp-06', cargo: 'Técnico Electricista de Mantenimiento', tipo: 'empleo', programa: 'electricidad-industrial', competencias: ['instalaciones eléctricas', 'PLC'], turno: 'Mañana', condiciones: 'Contrato a plazo fijo', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,500', publishedDaysAgo: 5, closeDaysAhead: 20, estado: 'pendiente', publicada: false },
    { id: 'vac-08', companyId: 'emp-07', cargo: 'Analista de Laboratorio Químico', tipo: 'empleo', programa: 'quimica-industrial', competencias: ['análisis de laboratorio', 'control de calidad'], turno: 'Mañana', condiciones: 'Contrato indefinido', distrito: 'Ate', salario: 'S/ 2,900', publishedDaysAgo: 3, closeDaysAhead: 22, estado: 'pendiente', publicada: false },
    { id: 'vac-09', companyId: 'emp-01', cargo: 'Operario de Producción – Planta Bayóvar', tipo: 'empleo', programa: 'mecanica-produccion', competencias: ['producción', 'torno'], turno: 'Noche', condiciones: 'Contrato temporal', distrito: 'San Juan de Lurigancho', salario: 'S/ 1,900', publishedDaysAgo: 60, closeDaysAhead: -35, estado: 'cerrada', publicada: true, diffusionCount: 2 }
  ];

  var PEOPLE = [
    ['Ana', 'Quispe Huamán'],
    ['Carlos', 'Ramírez Vargas'],
    ['Rosa', 'Torres Medina'],
    ['Jorge', 'López Cáceres'],
    ['Milagros', 'García Paredes'],
    ['Luis', 'Sánchez Flores'],
    ['Fiorella', 'Mendoza Rojas'],
    ['Diego', 'Vargas Chávez'],
    ['Katherine', 'Castillo Bermúdez'],
    ['José', 'Palomino Salas'],
    ['Brenda', 'Ríos Gutiérrez'],
    ['Kevin', 'Cruz Alvarado'],
    ['Gabriela', 'Villanueva Espinoza'],
    ['Miguel', 'Huerta Loayza'],
    ['Lizbeth', 'Chávez Rojas'],
    ['Andrés', 'Pacheco Díaz'],
    ['Sharon', 'Campos Valencia'],
    ['Ronaldo', 'Navarro Gil'],
    ['Daniela', 'Aliaga Córdova'],
    ['Edison', 'Bustamante León'],
    ['Camila', 'Flores Mendoza'],
    ['Jhonatan', 'Guerra Sandoval'],
    ['Lucía', 'Solís Herrera'],
    ['Pablo', 'Tapia Vargas']
  ];

  var SKILLS_BY_PROGRAM = {
    'desarrollo-sistemas': ['JavaScript', 'SQL', 'Python', 'soporte técnico', 'Git', 'HTML/CSS'],
    'electricidad-industrial': ['instalaciones eléctricas', 'mantenimiento eléctrico', 'PLC', 'lectura de planos'],
    'mecanica-produccion': ['mantenimiento industrial', 'torno', 'lectura de planos', 'producción'],
    'mecatronica-automotriz': ['diagnóstico de motores', 'mecánica automotriz', 'electrónica', 'taller'],
    'enfermeria-tecnica': ['atención al paciente', 'signos vitales', 'curas', 'hospital'],
    'quimica-industrial': ['análisis de laboratorio', 'control de calidad', 'titulación', 'química'],
    'contabilidad': ['facturación electrónica', 'conciliaciones', 'impuestos', 'Excel avanzado']
  };

  function makeCompanies() {
    return COMPANY_DATA.map(function (item, index) {
      return {
        id: item.id,
        ruc: item.ruc,
        razonSocial: item.razonSocial,
        rubro: item.rubro,
        direccion: item.direccion,
        distrito: item.distrito,
        contactoNombre: item.contactoNombre,
        email: item.email,
        telefono: item.telefono,
        status: item.status,
        verification: {
          checkedAt: isoFromNow(-(30 - index)),
          valid: item.status === 'verificada',
          reasons: item.reason ? [item.reason] : [],
          method: 'Módulo 11 SUNAT + reglas de integridad'
        },
        createdAt: isoFromNow(-(40 + index)),
        observaciones: item.reason,
        history: [makeEvent(AUDIT_ACTIONS.COMPANY_CREATE, 'Alta de empresa con validación automática de RUC', isoFromNow(-(40 + index)))]
      };
    });
  }

  function makeVacancies() {
    return VACANCY_DATA.map(function (item) {
      var program = PROGRAMS.find(function (p) { return p.id === item.programa; });
      var publishedAt = item.publicada ? isoFromNow(-item.publishedDaysAgo) : null;
      var createdAt = publishedAt || isoFromNow(-3);
      var history = [makeEvent(AUDIT_ACTIONS.VACANCY_CREATE, 'Vacante creada en formulario estructurado', createdAt)];
      if (item.publicada) history.push(makeEvent(AUDIT_ACTIONS.VACANCY_PUBLISH, 'Publicación automática y notificación a perfiles afines', publishedAt));
      return {
        id: item.id,
        companyId: item.companyId,
        cargo: item.cargo,
        tipo: item.tipo,
        programa: item.programa,
        competencias: item.competencias.slice(),
        turno: item.turno,
        condiciones: item.condiciones,
        descripcion: 'Se requiere personal con formación técnica en ' + (program ? program.name : 'el programa correspondiente') + '.',
        distrito: item.distrito,
        salario: item.salario,
        fechaPublicacion: publishedAt,
        fechaCierre: isoFromNow(item.closeDaysAhead),
        estado: item.estado,
        publicada: item.publicada,
        verificado: item.publicada,
        diffusionCount: item.diffusionCount || 0,
        reabierta: false,
        createdAt: createdAt,
        history: history
      };
    });
  }

  function makeProfiles() {
    return PEOPLE.map(function (person, index) {
      var program = PROGRAMS[index % PROGRAMS.length];
      var skills = SKILLS_BY_PROGRAM[program.id].slice();
      var noConsent = index === PEOPLE.length - 1;
      var oldUpdate = index === 8 || index === 17;
      var experiencia = index % 3 === 0
        ? [{ cargo: 'Técnico ' + program.name.split(' ')[0], empresa: 'Empresa de prácticas', descripcion: skills[0], rubro: program.rubro, fecha: isoFromNow(-(200 + index * 10)) }]
        : [];
      return {
        id: 'per-' + String(index + 1).padStart(2, '0'),
        userId: index < 3 ? 'usr-egresado-' + (index + 1) : null,
        nombres: person[0],
        apellidos: person[1],
        dni: String(70210000 + index * 137),
        email: 'egresado' + (index + 1) + '@correo.com',
        telefono: '98' + String(1000000 + index * 12345).slice(0, 7),
        direccion: 'Jr. Las Palmeras ' + (120 + index * 7),
        distrito: index % 5 === 0 ? 'Ate' : 'San Juan de Lurigancho',
        programa: program.id,
        anioEgreso: 2019 + (index % 7),
        competencias: skills.slice(0, 2 + (index % 3)),
        experiencia: experiencia,
        efsrt: [],
        situacionLaboral: index % 4 === 0 ? 'Empleado' : (index % 4 === 1 ? 'Buscando empleo' : (index % 4 === 2 ? 'Independiente' : 'En prácticas / EFSRT')),
        disponibilidad: index % 4 === 0 ? ['Mañana', 'Tarde'] : (index % 4 === 1 ? ['Noche'] : ['Mañana']),
        consentimiento: noConsent
          ? { aceptado: false, fecha: null, version: CONSENT_VERSION }
          : { aceptado: true, fecha: isoFromNow(-(300 - index * 5)), version: CONSENT_VERSION },
        updatedAt: isoFromNow(-(oldUpdate ? 420 + index : 2 + index)),
        activoEnBolsa: true,
        fuente: 'registro manual',
        history: [makeEvent('perfil.creacion', 'Alta en perfil único de egresado', isoFromNow(-(400 - index)))]
      };
    });
  }

  function makeApplications(vacancies, profiles, weights) {
    var applications = [];
    var counter = 1;
    vacancies.filter(function (v) { return v.publicada; }).forEach(function (vacancy) {
      var candidates = profiles
        .filter(function (p) { return p.consentimiento.aceptado && p.activoEnBolsa !== false; })
        .map(function (p) { return { profile: p, match: NS.Matching.calculateMatch(p, vacancy, weights) }; })
        .filter(function (item) { return item.match.eligible; })
        .sort(function (a, b) { return b.match.score - a.match.score || a.profile.nombres.localeCompare(b.profile.nombres); })
        .slice(0, 7);
      candidates.forEach(function (candidate, index) {
        var status = index === 0 && ['vac-01', 'vac-05', 'vac-06'].indexOf(vacancy.id) >= 0
          ? 'contratado'
          : (index === 0 ? 'seleccionado' : (index === 1 ? 'revisada' : 'enviada'));
        var applicationDate = addDays(vacancy.fechaPublicacion, index + 1);
        var hireDate = status === 'contratado' ? addBusinessDays(vacancy.fechaPublicacion, 4 + index) : null;
        var history = [makeEvent('postulacion.creacion', 'Postulación con perfil único · puntaje ' + candidate.match.score + '/100', applicationDate)];
        if (status === 'contratado') history.push(makeEvent(AUDIT_ACTIONS.HIRE, 'Empresa registró contratación', hireDate));
        applications.push({
          id: 'app-' + String(counter++).padStart(3, '0'),
          vacancyId: vacancy.id,
          profileId: candidate.profile.id,
          profileNombre: candidate.profile.nombres + ' ' + candidate.profile.apellidos,
          fecha: applicationDate,
          score: candidate.match.score,
          scoreDetail: candidate.match.detail,
          estado: status,
          fechaContratacion: hireDate,
          ranking: index + 1,
          history: history
        });
      });
    });
    return applications;
  }

  function makeEfsrt(profiles, companies) {
    var rows = [
      { id: 'efi-01', profileId: 'per-04', empresaId: 'emp-03', fechaInicio: isoFromNow(-150), fechaFin: isoFromNow(-35), resultado: 'aprobado', horas: 480, supervisor: 'Mario Salazar', cerrada: true, bolsaSync: { sincronizado: true, accion: 'actualización' } },
      { id: 'efi-02', profileId: 'per-08', empresaId: 'emp-04', fechaInicio: isoFromNow(-120), fechaFin: isoFromNow(-20), resultado: 'aprobado', horas: 400, supervisor: 'Andrea Ríos', cerrada: true, bolsaSync: { sincronizado: true, accion: 'alta' } },
      { id: 'efi-03', profileId: 'per-21', empresaId: 'emp-05', fechaInicio: isoFromNow(-80), fechaFin: isoFromNow(20), resultado: 'en curso', horas: 240, supervisor: 'Carlos Mendoza', cerrada: false, bolsaSync: { sincronizado: false } }
    ];
    return rows.map(function (item) {
      var profile = profiles.find(function (p) { return p.id === item.profileId; });
      var company = companies.find(function (c) { return c.id === item.empresaId; });
      var closedAt = item.cerrada ? addDays(item.fechaFin, 1) : null;
      if (profile) {
        profile.efsrt.push({ cargo: 'EFSRT', empresa: company ? company.razonSocial : '', resultado: item.resultado, fecha: item.fechaFin, rubro: company ? company.rubro : '', horas: item.horas });
        profile.fuente = 'sincronización EFSRT';
        profile.activoEnBolsa = true;
        profile.updatedAt = closedAt || profile.updatedAt;
        profile.history.push(makeEvent(AUDIT_ACTIONS.EFSRT_SYNC, 'Cierre de EFSRT sincronizado con perfil único', closedAt));
      }
      return {
        id: item.id,
        profileId: item.profileId,
        empresaId: item.empresaId,
        fechaInicio: item.fechaInicio,
        fechaFin: item.fechaFin,
        resultado: item.resultado,
        horas: item.horas,
        supervisor: item.supervisor,
        cerrada: item.cerrada,
        cerradaAt: closedAt,
        bolsaSync: item.cerrada
          ? { sincronizado: true, fecha: closedAt, accion: item.bolsaSync.accion }
          : { sincronizado: false }
      };
    });
  }

  function makeSurveys(profiles) {
    return profiles.filter(function (p) { return p.consentimiento.aceptado; }).map(function (profile, index) {
      var pending = index > 19;
      return {
        id: 'sur-' + String(index + 1).padStart(3, '0'),
        profileId: profile.id,
        tipo: 'seguimiento ocupacional',
        fechaEnvio: isoFromNow(-22),
        fechaRecordatorio: isoFromNow(-9),
        estado: pending ? 'pendiente' : 'respondida',
        respuesta: pending ? null : {
          situacionOcupacional: profile.situacionLaboral,
          puesto: index % 3 === 0 ? 'Técnico especialista' : 'Prácticas / primer empleo',
          pertinencia: 3 + (index % 3),
          comentarios: index % 2 === 0 ? 'La formación recibida fue pertinente para el puesto.' : 'Se requiere más práctica en herramientas digitales.',
          fecha: isoFromNow(-(18 - (index % 5)))
        }
      };
    });
  }

  function createSeedState() {
    var companies = makeCompanies();
    var vacancies = makeVacancies();
    var profiles = makeProfiles();
    var applications = makeApplications(vacancies, profiles, DEFAULT_WEIGHTS);
    applications.filter(function (item) { return item.estado === 'contratado'; }).forEach(function (item) {
      var profile = profiles.find(function (p) { return p.id === item.profileId; });
      if (profile) {
        profile.situacionLaboral = 'Empleado';
        profile.updatedAt = item.fechaContratacion;
      }
    });
    var efsrt = makeEfsrt(profiles, companies);
    var surveys = makeSurveys(profiles);
    var users = [
      { id: 'usr-admin', username: 'empleabilidad', role: 'admin', nombre: 'María Elena Salcedo', profileId: null, companyId: null, activo: true },
      { id: 'usr-direccion', username: 'direccion', role: 'direccion_calidad', nombre: 'Dirección General y Calidad', profileId: null, companyId: null, activo: true }
    ];
    companies.slice(0, 6).forEach(function (company, index) {
      users.push({ id: 'usr-emp-' + (index + 1), username: 'empresa' + (index + 1), role: 'empresa', nombre: company.contactoNombre, profileId: null, companyId: company.id, activo: true });
    });
    profiles.slice(0, 3).forEach(function (profile, index) {
      profile.userId = 'usr-egresado-' + (index + 1);
      users.push({ id: profile.userId, username: 'egresado' + (index + 1), role: 'egresado', nombre: profile.nombres + ' ' + profile.apellidos, profileId: profile.id, companyId: null, activo: true });
    });
    return {
      version: 1,
      createdAt: isoFromNow(-60),
      users: users,
      companies: companies,
      profiles: profiles,
      vacancies: vacancies,
      applications: applications,
      efsrt: efsrt,
      surveys: surveys,
      notifications: [
        { id: 'not-01', userId: 'usr-egresado-1', titulo: 'Nueva vacante afín', mensaje: 'Se publicó “Desarrollador Junior de Sistemas” compatible con tu perfil.', fecha: isoFromNow(-26), leida: false, tipo: 'vacante' },
        { id: 'not-02', userId: 'usr-emp-4', titulo: 'Ranking disponible', mensaje: 'El sistema envió candidatos compatibles para tu vacante sin intermediación del Servicio.', fecha: isoFromNow(-25), leida: false, tipo: 'ranking' },
        { id: 'not-03', userId: 'usr-admin', titulo: 'Validación pendiente', mensaje: 'Hay empresas y vacantes en la bandeja de validación por excepción.', fecha: isoFromNow(-3), leida: false, tipo: 'validacion' },
        { id: 'not-04', userId: 'usr-egresado-2', titulo: 'Encuesta de seguimiento', mensaje: 'Tienes una encuesta ocupacional pendiente de respuesta.', fecha: isoFromNow(-9), leida: true, tipo: 'encuesta' }
      ],
      audit: [
        makeEvent(AUDIT_ACTIONS.LOGIN, 'Inicio de sesión del Servicio de Empleabilidad', isoFromNow(-2), 'usr-admin'),
        makeEvent(AUDIT_ACTIONS.COMPANY_VERIFY, 'Empresa verificada automáticamente por RUC', isoFromNow(-30), 'sistema'),
        makeEvent(AUDIT_ACTIONS.VACANCY_PUBLISH, 'Vacante publicada y notificada', isoFromNow(-26), 'sistema'),
        makeEvent(AUDIT_ACTIONS.MATCH_SEND, 'Ranking entregado directamente a la empresa', isoFromNow(-25), 'sistema'),
        makeEvent(AUDIT_ACTIONS.HIRE, 'Contratación registrada por la empresa', isoFromNow(-20), 'usr-emp-4'),
        makeEvent(AUDIT_ACTIONS.EFSRT_CLOSE, 'Cierre de EFSRT registrado', isoFromNow(-34), 'sistema'),
        makeEvent(AUDIT_ACTIONS.REPORT_EXPORT, 'Consolidado Conecta exportado', isoFromNow(-5), 'usr-admin')
      ],
      conectaReports: [],
      backups: [
        { id: 'bak-01', fecha: isoFromNow(-2), tipo: 'automático', registros: profiles.length, estado: 'completado', tamano: '182 KB' },
        { id: 'bak-02', fecha: isoFromNow(-9), tipo: 'manual', registros: profiles.length - 1, estado: 'completado', tamano: '176 KB' }
      ],
      settings: {
        weights: Object.assign({}, DEFAULT_WEIGHTS),
        reminderDays: 7,
        emailEnabled: true,
        autoPublishEnabled: true,
        backupFrequency: 'diario',
        consentVersion: CONSENT_VERSION
      }
    };
  }

  function readRaw(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeRaw(key, value) {
    try {
      global.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function seedReport(state) {
    if (!NS.Reports || !NS.Reports.buildConectaRows) return;
    var rows = NS.Reports.buildConectaRows(state);
    state.conectaReports.push({
      id: 'rep-01',
      fecha: isoFromNow(-5),
      filename: 'conecta_minedu_ieestp_msc.csv',
      registros: rows.length,
      errores: rows.filter(function (row) { return row.errores.length > 0; }).length,
      rows: rows,
      enviadoPor: 'usr-admin'
    });
  }

  var memoryState = null;

  var Store = {
    init: function () {
      var raw = readRaw(STORAGE_KEY);
      if (raw) {
        try {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.version === 1 && Array.isArray(parsed.profiles) && Array.isArray(parsed.vacancies)) {
            memoryState = parsed;
            return memoryState;
          }
        } catch (error) {
          memoryState = null;
        }
      }
      memoryState = createSeedState();
      seedReport(memoryState);
      Store.save();
      return memoryState;
    },
    get state() {
      if (!memoryState) return Store.init();
      return memoryState;
    },
    save: function () {
      if (!memoryState) return false;
      return writeRaw(STORAGE_KEY, JSON.stringify(memoryState));
    },
    reset: function () {
      memoryState = createSeedState();
      seedReport(memoryState);
      Store.save();
      return memoryState;
    },
    getRole: function () {
      return readRaw(ROLE_KEY) || 'egresado';
    },
    setRole: function (role) {
      writeRaw(ROLE_KEY, role);
    },
    roleConfig: function (role) {
      return ROLES.find(function (item) { return item.id === (role || Store.getRole()); }) || ROLES[2];
    },
    user: function () {
      var role = Store.getRole();
      var config = Store.roleConfig(role);
      return Store.state.users.find(function (item) { return item.id === config.userId; }) || null;
    },
    profile: function () {
      var user = Store.user();
      if (!user || !user.profileId) return null;
      return Store.state.profiles.find(function (item) { return item.id === user.profileId; }) || null;
    },
    company: function () {
      var user = Store.user();
      if (!user || !user.companyId) return null;
      return Store.state.companies.find(function (item) { return item.id === user.companyId; }) || null;
    },
    log: function (accion, detalle, context) {
      var ctx = context || {};
      var user = ctx.user || Store.user() || { id: 'anonimo', role: 'invitado', nombre: 'Usuario invitado' };
      Store.state.audit.unshift({
        id: uid('evt'),
        fecha: isoNow(),
        userId: user.id,
        role: ctx.role || user.role,
        usuario: user.nombre || user.username || user.id,
        accion: accion,
        detalle: detalle,
        entidad: ctx.entidad || null,
        entidadId: ctx.entidadId || null
      });
    },
    notify: function (target, titulo, mensaje, tipo) {
      Store.state.notifications.unshift({
        id: uid('not'),
        userId: target && target.userId ? target.userId : null,
        profileId: target && target.profileId ? target.profileId : null,
        titulo: titulo,
        mensaje: mensaje,
        tipo: tipo || 'sistema',
        fecha: isoNow(),
        leida: false
      });
    },
    recalculateRankings: function () {
      var state = Store.state;
      state.vacancies.forEach(function (vacancy) {
        var apps = state.applications
          .filter(function (app) { return app.vacancyId === vacancy.id; })
          .sort(function (a, b) { return b.score - a.score || a.profileNombre.localeCompare(b.profileNombre); });
        apps.forEach(function (app, index) { app.ranking = index + 1; });
      });
    },
    recalculateScores: function () {
      var state = Store.state;
      var weights = state.settings.weights;
      state.applications.forEach(function (app) {
        var profile = state.profiles.find(function (p) { return p.id === app.profileId; });
        var vacancy = state.vacancies.find(function (v) { return v.id === app.vacancyId; });
        if (!profile || !vacancy || !NS.Matching) return;
        var match = NS.Matching.calculateMatch(profile, vacancy, weights);
        app.score = match.score;
        app.scoreDetail = match.detail;
        app.history.push(makeEvent(AUDIT_ACTIONS.WEIGHTS_UPDATE, 'Puntaje recalculado con nuevas ponderaciones · ' + app.score + '/100'));
      });
      Store.recalculateRankings();
    },
    exportJson: function () {
      var state = Store.state;
      var filename = 'respaldo_bolsa_tobe_' + dateOnly(isoNow()) + '.json';
      download(filename, JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
      Store.log(AUDIT_ACTIONS.BACKUP_CREATE, 'Descarga de respaldo JSON de seguridad', { entidad: 'seguridad' });
      Store.save();
    },
    makeEvent: makeEvent,
    uid: uid,
    isoNow: isoNow,
    isoFromNow: isoFromNow,
    addDays: addDays,
    addBusinessDays: addBusinessDays,
    dateOnly: dateOnly,
    formatDate: formatDate,
    formatDateTime: formatDateTime,
    esc: esc,
    download: download
  };

  NS.constants = {
    INSTITUTION: INSTITUTION,
    PROGRAMS: PROGRAMS,
    ROLES: ROLES,
    TABS: TABS,
    TAB_LABELS: TAB_LABELS,
    TURNOS: TURNOS,
    SITUACIONES: SITUACIONES,
    RUBROS: RUBROS,
    WEIGHTS: WEIGHTS,
    DEFAULT_WEIGHTS: DEFAULT_WEIGHTS,
    INDICATORS: INDICATORS,
    PRINCIPLES: PRINCIPLES,
    PROCESS_LANES: PROCESS_LANES,
    GATES: GATES,
    AUDIT_ACTIONS: AUDIT_ACTIONS,
    VALIDATION_RULES: VALIDATION_RULES,
    CONSENT_VERSION: CONSENT_VERSION,
    STORAGE_KEY: STORAGE_KEY
  };
  NS.Store = Store;
  NS.createSeedState = createSeedState;
})(window);
