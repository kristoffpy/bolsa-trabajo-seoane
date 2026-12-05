(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var STORAGE_KEY = 'bolsa-tobe-static-v2';
  var ROLE_KEY = 'bolsa-tobe-role-v1';
  var DAY = 86400000;
  var CONSENT_VERSION = '1.0-Ley29733-2026';

  var INSTITUTION = {
    name: 'IESTP “Manuel Seoane Corrales”',
    short: 'IESTP MSC',
    code: 'IESTP-MSC'
  };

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
    { id: 'empresa', label: 'Empresa empleadora', short: 'Empresa', userId: 'usr-empresa', view: 'registro' },
    { id: 'estudiante', label: 'Estudiante / Egresado', short: 'Estudiante', userId: 'usr-estudiante', view: 'efsrt' },
    { id: 'servicio', label: 'Servicio de Empleabilidad', short: 'Servicio', userId: 'usr-servicio', view: 'revision' }
  ];

  var TABS = {
    empresa: ['registro', 'panel'],
    estudiante: ['efsrt', 'perfil', 'vacantes', 'notificaciones', 'encuesta'],
    servicio: ['revision', 'difusion', 'tablero', 'conecta']
  };

  var TAB_LABELS = {
    registro: 'Registrar vacante',
    panel: 'Pasos 6 y 7 · Panel de empresa',
    efsrt: 'Evento · Cierre EFSRT',
    perfil: 'Paso 5 · Perfil único',
    vacantes: 'Paso 5 · Vacantes publicadas',
    notificaciones: 'Pasos 4 y 8 · Notificaciones',
    encuesta: 'Paso 8 · Encuesta en línea',
    revision: 'Paso 3 · Revisión por excepción',
    difusion: 'Pasos 4 y 6 · Difusión',
    tablero: 'Paso 8 · Resultados de encuestas',
    conecta: 'Paso 8 · Conecta MINEDU'
  };

  var TURNOS = ['Mañana', 'Tarde', 'Noche', 'Completo'];
  var TIPOS = ['empleo', 'EFSRT'];
  var RUBROS = ['tecnología', 'electricidad', 'industria', 'automotriz', 'salud', 'química', 'administración'];
  var SITUACIONES = ['Buscando empleo', 'Empleado', 'Independiente', 'En prácticas / EFSRT', 'No ocupado'];

  var DISTRITOS_LIMA = [
    'Ancón', 'Ate', 'Barranco', 'Breña', 'Carabayllo', 'Chaclacayo', 'Chorrillos',
    'Cieneguilla', 'Comas', 'El Agustino', 'Independencia', 'Jesús María', 'La Molina',
    'La Victoria', 'Lima', 'Lince', 'Los Olivos', 'Lurigancho-Chosica', 'Lurín',
    'Magdalena del Mar', 'Miraflores', 'Pachacámac', 'Pucusana', 'Pueblo Libre',
    'Puente Piedra', 'Punta Hermosa', 'Punta Negra', 'Rímac', 'San Bartolo', 'San Borja',
    'San Isidro', 'San Juan de Lurigancho', 'San Juan de Miraflores', 'San Luis',
    'San Martín de Porres', 'San Miguel', 'Santa Anita', 'Santa María del Mar',
    'Santa Rosa', 'Santiago de Surco', 'Surquillo', 'Villa El Salvador',
    'Villa María del Triunfo'
  ];

  var CREDENTIALS = [
    { role: 'empresa', label: 'Empresa empleadora', user: 'empresa@seoane.pe', password: 'Empresa123*' },
    { role: 'estudiante', label: 'Estudiante / Egresado', user: 'egresado@seoane.pe', password: 'Egresado123*' },
    { role: 'servicio', label: 'Servicio de Empleabilidad', user: 'empleabilidad@seoane.pe', password: 'Empleabilidad123*' }
  ];

  var MATCH_WEIGHTS = { programa: 40, competencias: 30, experiencia: 15, ubicacion: 10, turno: 5 };

  var VALIDATION_RULES = {
    minCompanyFields: ['razonSocial', 'rubro', 'contactoNombre', 'email', 'telefono'],
    minVacancyFields: ['rubro', 'cargo', 'programa', 'competencias', 'condiciones', 'turno', 'distrito', 'fechaCierre'],
    suspiciousRucPrefixes: ['16', '17']
  };

  var SKILLS_BY_PROGRAM = {
    'desarrollo-sistemas': ['JavaScript', 'SQL', 'Git', 'soporte técnico', 'HTML/CSS'],
    'electricidad-industrial': ['instalaciones eléctricas', 'mantenimiento eléctrico', 'PLC', 'lectura de planos'],
    'mecanica-produccion': ['mantenimiento industrial', 'torno', 'lectura de planos', 'producción'],
    'mecatronica-automotriz': ['diagnóstico de motores', 'mecánica automotriz', 'electrónica', 'taller'],
    'enfermeria-tecnica': ['atención al paciente', 'signos vitales', 'curas', 'hospital'],
    'quimica-industrial': ['análisis de laboratorio', 'control de calidad', 'titulación', 'química'],
    'contabilidad': ['facturación electrónica', 'conciliaciones', 'impuestos', 'Excel avanzado']
  };

  var PEOPLE = [
    ['Ana', 'Quispe Huamán', 'desarrollo-sistemas'],
    ['Carlos', 'Ramírez Vargas', 'desarrollo-sistemas'],
    ['Milagros', 'García Paredes', 'desarrollo-sistemas'],
    ['Rosa', 'Torres Medina', 'enfermeria-tecnica'],
    ['Jorge', 'López Cáceres', 'enfermeria-tecnica'],
    ['Luis', 'Sánchez Flores', 'mecanica-produccion'],
    ['Fiorella', 'Mendoza Rojas', 'mecanica-produccion'],
    ['Diego', 'Vargas Chávez', 'mecanica-produccion'],
    ['Katherine', 'Castillo Bermúdez', 'mecatronica-automotriz'],
    ['José', 'Palomino Salas', 'mecatronica-automotriz'],
    ['Brenda', 'Ríos Gutiérrez', 'contabilidad'],
    ['Kevin', 'Cruz Alvarado', 'contabilidad'],
    ['Gabriela', 'Villanueva Espinoza', 'desarrollo-sistemas'],
    ['Andrés', 'Pacheco Díaz', 'electricidad-industrial']
  ];

  var COMPANY_DATA = [
    { id: 'emp-01', ruc: '20601234701', razonSocial: 'Soluciones Digitales Cono Este S.A.C.', rubro: 'tecnología', direccion: 'Av. Próceres de la Independencia 1890', distrito: 'San Juan de Lurigancho', contactoNombre: 'Rosa Villanueva', email: 'rrhh@solucionesdce.com', telefono: '921445566', status: 'verificada', reason: '' },
    { id: 'emp-02', ruc: '20501928306', razonSocial: 'Clínica San Juan de Lurigancho S.A.C.', rubro: 'salud', direccion: 'Av. Fernando Wiesse 2450', distrito: 'San Juan de Lurigancho', contactoNombre: 'Dr. Luis Paredes', email: 'recursos.humanos@clinicasjl.com', telefono: '944842053', status: 'verificada', reason: '' },
    { id: 'emp-03', ruc: '20406753400', razonSocial: 'Talleres Mecánicos Wiesse E.I.R.L.', rubro: 'automotriz', direccion: 'Jr. Cusco 430', distrito: 'San Juan de Lurigancho', contactoNombre: 'Mario Salazar', email: 'tallereswiesse@gmail.com', telefono: '998112233', status: 'verificada', reason: '' },
    { id: 'emp-04', ruc: '20603564406', razonSocial: 'Servicios Industriales Bayóvar S.A.C.', rubro: 'industria', direccion: 'Av. Bayóvar km 8, Lote 12', distrito: 'San Juan de Lurigancho', contactoNombre: 'Andrea Ríos', email: 'rrhh@serviciosbayovar.com', telefono: '987654321', status: 'verificada', reason: '' },
    { id: 'emp-05', ruc: '20607891207', razonSocial: 'Consultoría Eléctrica Andina S.A.C.', rubro: 'electricidad', direccion: 'Jr. Junín 210', distrito: 'San Juan de Lurigancho', contactoNombre: 'Pedro Flores', email: '', telefono: '', status: 'observada', reason: 'Faltan datos obligatorios de contacto; requiere revisión del Servicio de Empleabilidad.' },
    { id: 'emp-06', ruc: '20999999999', razonSocial: 'Importadora Química del Sur S.A.C.', rubro: 'química', direccion: 'Av. Separadora Industrial 1210', distrito: 'Ate', contactoNombre: 'Néstor Campos', email: 'contacto@iquimicasur.com', telefono: '955667788', status: 'observada', reason: 'El dígito verificador del RUC no es válido (módulo 11).' }
  ];

  var VACANCY_DATA = [
    { id: 'vac-01', companyId: 'emp-01', cargo: 'Desarrollador Junior de Sistemas', tipo: 'empleo', programa: 'desarrollo-sistemas', competencias: ['JavaScript', 'SQL', 'Git'], turno: 'Mañana', condiciones: 'Contrato a plazo fijo, modalidad híbrida', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,800', publishedDaysAgo: 22, closeDaysAhead: -4, estado: 'cerrada', publicada: false, verificado: true },
    { id: 'vac-02', companyId: 'emp-02', cargo: 'Técnico de Enfermería – Hospitalización', tipo: 'empleo', programa: 'enfermeria-tecnica', competencias: ['atención al paciente', 'signos vitales', 'curas'], turno: 'Noche', condiciones: 'Contrato indefinido, turno rotativo', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,450', publishedDaysAgo: 12, closeDaysAhead: 18, estado: 'publicada', publicada: true, verificado: true },
    { id: 'vac-03', companyId: 'emp-03', cargo: 'Diagnóstico Automotriz en Convenio EFSRT', tipo: 'EFSRT', programa: 'mecatronica-automotriz', competencias: ['diagnóstico de motores', 'electrónica'], turno: 'Mañana', condiciones: 'Prácticas de 480 horas con tutor asignado', distrito: 'San Juan de Lurigancho', salario: 'Beca de transporte', publishedDaysAgo: 9, closeDaysAhead: 25, estado: 'publicada', publicada: true, verificado: true },
    { id: 'vac-04', companyId: 'emp-04', cargo: 'Técnico de Mantenimiento Industrial', tipo: 'empleo', programa: 'mecanica-produccion', competencias: ['mantenimiento industrial', 'lectura de planos'], turno: 'Tarde', condiciones: 'Contrato temporal, movilidad incluida', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,600', publishedDaysAgo: 15, closeDaysAhead: 12, estado: 'publicada', publicada: true, verificado: true },
    { id: 'vac-05', companyId: 'emp-01', cargo: 'Analista de Laboratorio Químico', tipo: 'empleo', programa: 'quimica-industrial', competencias: ['análisis de laboratorio', 'control de calidad'], turno: 'Mañana', condiciones: 'Contrato indefinido', distrito: 'Ate', salario: 'S/ 2,900', publishedDaysAgo: 20, closeDaysAhead: 6, estado: 'publicada', publicada: true, verificado: true, diffusionCount: 1 },
    { id: 'vac-06', companyId: 'emp-05', cargo: 'Técnico Electricista de Mantenimiento', tipo: 'empleo', programa: 'electricidad-industrial', competencias: ['instalaciones eléctricas', 'PLC'], turno: 'Mañana', condiciones: 'Contrato a plazo fijo', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,500', publishedDaysAgo: 4, closeDaysAhead: 22, estado: 'en_revision', publicada: false, verificado: false },
    { id: 'vac-07', companyId: 'emp-06', cargo: 'Asistente de Control de Calidad', tipo: 'empleo', programa: 'quimica-industrial', competencias: ['control de calidad', 'titulación'], turno: 'Tarde', condiciones: 'Contrato a plazo fijo', distrito: 'Ate', salario: 'S/ 2,300', publishedDaysAgo: 2, closeDaysAhead: 26, estado: 'en_revision', publicada: false, verificado: false },
    { id: 'vac-08', companyId: 'emp-01', cargo: 'Soporte Técnico y Base de Datos', tipo: 'empleo', programa: 'desarrollo-sistemas', competencias: ['SQL', 'soporte técnico', 'Git'], turno: 'Tarde', condiciones: 'Contrato a plazo fijo, modalidad presencial', distrito: 'San Juan de Lurigancho', salario: 'S/ 2,200', publishedDaysAgo: 6, closeDaysAhead: 16, estado: 'publicada', publicada: true, verificado: true }
  ];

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

  function makeCompanies() {
    return COMPANY_DATA.map(function (item) {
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
        reason: item.reason,
        verification: {
          checkedAt: isoFromNow(-6),
          valid: item.status === 'verificada',
          reasons: item.reason ? [item.reason] : [],
          method: 'Módulo 11 SUNAT + reglas de integridad'
        },
        createdAt: isoFromNow(-45)
      };
    });
  }

  function makeVacancies() {
    return VACANCY_DATA.map(function (item) {
      var publishedAt = item.publicada ? isoFromNow(-item.publishedDaysAgo) : null;
      return {
        id: item.id,
        companyId: item.companyId,
        cargo: item.cargo,
        tipo: item.tipo,
        programa: item.programa,
        competencias: item.competencias.slice(),
        turno: item.turno,
        condiciones: item.condiciones,
        distrito: item.distrito,
        salario: item.salario,
        rubro: '',
        descripcion: 'Se requiere personal con formación técnica en el programa indicado.',
        fechaPublicacion: publishedAt,
        fechaCierre: isoFromNow(item.closeDaysAhead),
        estado: item.estado,
        publicada: item.publicada,
        verificado: item.verificado,
        diffusionCount: item.diffusionCount || 0,
        reabierta: false,
        createdAt: publishedAt || isoFromNow(-4)
      };
    });
  }

  function makeProfiles() {
    return PEOPLE.map(function (person, index) {
      var program = PROGRAMS.find(function (p) { return p.id === person[2]; });
      var skills = SKILLS_BY_PROGRAM[program.id].slice();
      return {
        id: 'per-' + String(index + 1).padStart(2, '0'),
        userId: index === 0 ? 'usr-estudiante' : null,
        nombres: person[0],
        apellidos: person[1],
        dni: String(70210000 + index * 137),
        email: 'estudiante' + (index + 1) + '@correo.com',
        telefono: '98' + String(1000000 + index * 12345).slice(0, 7),
        direccion: 'Jr. Las Palmeras ' + (120 + index * 7),
        distrito: index % 5 === 0 ? 'Ate' : 'San Juan de Lurigancho',
        programa: program.id,
        anioEgreso: 2019 + (index % 7),
        competencias: skills.slice(0, 3),
        experiencia: index % 3 === 0 ? [{ cargo: 'Prácticas de ' + program.name.split(' ')[0], empresa: 'Empresa de prácticas', descripcion: skills[0], rubro: program.rubro, fecha: isoFromNow(-(180 + index * 10)) }] : [],
        efsrt: [],
        situacionLaboral: index === 0 ? 'Buscando empleo' : (index % 4 === 0 ? 'Empleado' : (index % 4 === 1 ? 'Independiente' : 'Buscando empleo')),
        disponibilidad: index % 2 === 0 ? ['Mañana', 'Tarde'] : ['Noche'],
        consentimiento: {
          aceptado: index !== 12,
          fecha: index === 12 ? null : isoFromNow(-(90 + index)),
          version: CONSENT_VERSION
        },
        updatedAt: isoFromNow(-(2 + index)),
        activoEnBolsa: index !== 12,
        fuente: 'registro manual'
      };
    });
  }

  function makeApplications(vacancies, profiles, weights) {
    var applications = [];
    var counter = 1;
    vacancies.filter(function (vacancy) { return vacancy.publicada; }).forEach(function (vacancy) {
      var candidates = NS.Matching.rankProfiles(vacancy, profiles, weights);
      if (vacancy.id === 'vac-08') {
        candidates = candidates.filter(function (item) { return item.profile.id !== 'per-01'; });
      }
      candidates.slice(0, 5).forEach(function (item, index) {
        applications.push({
          id: 'app-' + String(counter++).padStart(3, '0'),
          vacancyId: vacancy.id,
          profileId: item.profile.id,
          profileNombre: item.profile.nombres + ' ' + item.profile.apellidos,
          fecha: addDays(vacancy.fechaPublicacion, index + 1),
          score: item.match.score,
          scoreDetail: item.match.detail,
          estado: index === 0 ? 'seleccionado' : (index === 1 ? 'revisada' : 'enviada'),
          fechaContratacion: null,
          ranking: index + 1
        });
      });
    });
    applications.unshift({
      id: 'app-' + String(counter++).padStart(3, '0'),
      vacancyId: 'vac-01',
      profileId: 'per-01',
      profileNombre: 'Ana Quispe Huamán',
      fecha: isoFromNow(-18),
      score: 94,
      scoreDetail: [],
      estado: 'contratado',
      fechaContratacion: isoFromNow(-5),
      ranking: 1
    });
    return applications;
  }

  function makeEfsrt(profiles, companies) {
    var rows = [
      { id: 'efi-01', profileId: 'per-01', empresaId: 'emp-01', fechaFin: isoFromNow(-40), horas: 400, resultado: 'aprobado', supervisor: 'Rosa Villanueva', cerrada: true, accion: 'alta' },
      { id: 'efi-02', profileId: 'per-08', empresaId: 'emp-03', fechaFin: isoFromNow(-25), horas: 480, resultado: 'aprobado', supervisor: 'Mario Salazar', cerrada: true, accion: 'actualización' },
      { id: 'efi-03', profileId: 'per-10', empresaId: 'emp-04', fechaFin: isoFromNow(18), horas: 240, resultado: 'en curso', supervisor: 'Andrea Ríos', cerrada: false, accion: '' }
    ];
    return rows.map(function (item) {
      var profile = profiles.find(function (p) { return p.id === item.profileId; });
      var company = companies.find(function (c) { return c.id === item.empresaId; });
      if (profile && item.cerrada) {
        profile.efsrt.push({ cargo: 'EFSRT', empresa: company.razonSocial, resultado: item.resultado, fecha: item.fechaFin, rubro: company.rubro, horas: item.horas });
        profile.activoEnBolsa = true;
        profile.fuente = 'sincronización EFSRT';
      }
      return {
        id: item.id,
        profileId: item.profileId,
        empresaId: item.empresaId,
        fechaInicio: isoFromNow(-120),
        fechaFin: item.fechaFin,
        horas: item.horas,
        resultado: item.resultado,
        supervisor: item.supervisor,
        cerrada: item.cerrada,
        cerradaAt: item.cerrada ? addDays(item.fechaFin, 1) : null,
        bolsaSync: item.cerrada ? { sincronizado: true, fecha: addDays(item.fechaFin, 1), accion: item.accion } : { sincronizado: false }
      };
    });
  }

  function makeSurveys(profiles) {
    return profiles.filter(function (profile) { return profile.consentimiento.aceptado; }).map(function (profile, index) {
      var pending = profile.id === 'per-01';
      return {
        id: 'sur-' + String(index + 1).padStart(3, '0'),
        profileId: profile.id,
        fechaEnvio: isoFromNow(-10),
        estado: pending ? 'pendiente' : 'respondida',
        respuesta: pending ? null : {
          situacionOcupacional: profile.situacionLaboral,
          puesto: index % 3 === 0 ? 'Técnico especialista' : 'Prácticas / primer empleo',
          pertinencia: 3 + (index % 3),
          comentarios: index % 2 === 0 ? 'La formación recibida fue pertinente para el puesto.' : 'Se requiere más práctica en herramientas digitales.',
          fecha: isoFromNow(-(6 + index % 4))
        }
      };
    });
  }

  function createSeedState() {
    var companies = makeCompanies();
    var vacancies = makeVacancies();
    var profiles = makeProfiles();
    var applications = makeApplications(vacancies, profiles, MATCH_WEIGHTS);
    var hired = applications.find(function (app) { return app.profileId === 'per-01' && app.estado === 'contratado'; });
    var hiredProfile = profiles.find(function (profile) { return profile.id === 'per-01'; });
    if (hired && hiredProfile) {
      hiredProfile.situacionLaboral = 'Empleado';
      hiredProfile.updatedAt = hired.fechaContratacion;
    }
    var efsrt = makeEfsrt(profiles, companies);
    var surveys = makeSurveys(profiles);
    var users = [
      { id: 'usr-empresa', username: 'empresa', role: 'empresa', nombre: 'Rosa Villanueva', profileId: null, companyId: 'emp-01' },
      { id: 'usr-estudiante', username: 'estudiante', role: 'estudiante', nombre: 'Ana Quispe Huamán', profileId: 'per-01', companyId: null },
      { id: 'usr-servicio', username: 'servicio', role: 'servicio', nombre: 'María Elena Salcedo', profileId: null, companyId: null }
    ];
    return {
      version: 2,
      createdAt: isoFromNow(-60),
      users: users,
      companies: companies,
      profiles: profiles,
      vacancies: vacancies,
      applications: applications,
      efsrt: efsrt,
      surveys: surveys,
      notifications: [
        { id: 'not-01', userId: 'usr-estudiante', titulo: 'Nueva vacante afín', mensaje: 'Se publicó “Soporte Técnico y Base de Datos” compatible con tu perfil.', fecha: isoFromNow(-6), leida: false, tipo: 'vacante' },
        { id: 'not-02', userId: 'usr-estudiante', titulo: 'Encuesta pendiente', mensaje: 'Registramos tu colocación. Responde la encuesta en línea del paso 8.', fecha: isoFromNow(-5), leida: false, tipo: 'encuesta' },
        { id: 'not-03', userId: 'usr-empresa', titulo: 'Ranking disponible', mensaje: 'El sistema entregó candidatos compatibles para tus vacantes publicadas.', fecha: isoFromNow(-8), leida: false, tipo: 'ranking' },
        { id: 'not-04', userId: 'usr-servicio', titulo: 'Validación por excepción', mensaje: 'Hay empresas y vacantes observadas pendientes de revisión.', fecha: isoFromNow(-2), leida: false, tipo: 'revision' }
      ]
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

  var memoryState = null;

  var Store = {
    init: function () {
      var raw = readRaw(STORAGE_KEY);
      if (raw) {
        try {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.version === 2 && Array.isArray(parsed.profiles) && Array.isArray(parsed.vacancies)) {
            memoryState = parsed;
            return memoryState;
          }
        } catch (error) {
          memoryState = null;
        }
      }
      memoryState = createSeedState();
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
      Store.save();
      return memoryState;
    },
    getRole: function () {
      var role = readRaw(ROLE_KEY);
      return TABS[role] ? role : 'estudiante';
    },
    setRole: function (role) {
      writeRaw(ROLE_KEY, role);
    },
    roleConfig: function (role) {
      return ROLES.find(function (item) { return item.id === (role || Store.getRole()); }) || ROLES[2];
    },
    user: function () {
      var config = Store.roleConfig();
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
    notify: function (target, titulo, mensaje, tipo) {
      var row = target || {};
      Store.state.notifications.unshift({
        id: uid('not'),
        userId: row.userId || null,
        profileId: row.profileId || null,
        companyId: row.companyId || null,
        titulo: titulo,
        mensaje: mensaje,
        tipo: tipo || 'sistema',
        fecha: isoNow(),
        leida: false
      });
    },
    recalculateRankings: function () {
      Store.state.vacancies.forEach(function (vacancy) {
        Store.state.applications
          .filter(function (app) { return app.vacancyId === vacancy.id; })
          .sort(function (a, b) { return b.score - a.score || a.profileNombre.localeCompare(b.profileNombre); })
          .forEach(function (app, index) { app.ranking = index + 1; });
      });
    },
    uid: uid,
    isoNow: isoNow,
    isoFromNow: isoFromNow,
    addDays: addDays,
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
    TIPOS: TIPOS,
    RUBROS: RUBROS,
    SITUACIONES: SITUACIONES,
    DISTRITOS_LIMA: DISTRITOS_LIMA,
    CREDENTIALS: CREDENTIALS,
    MATCH_WEIGHTS: MATCH_WEIGHTS,
    VALIDATION_RULES: VALIDATION_RULES,
    CONSENT_VERSION: CONSENT_VERSION,
    STORAGE_KEY: STORAGE_KEY
  };
  NS.Store = Store;
  NS.createSeedState = createSeedState;
})(window);
