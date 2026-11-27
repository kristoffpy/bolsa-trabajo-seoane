(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var C = NS.constants || {};
  var normalize = function (value) {
    return NS.Matching && NS.Matching.normalize
      ? NS.Matching.normalize(value)
      : String(value === null || value === undefined ? '' : value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  };

  var HEADERS = [
    'codigo_modular', 'institucion', 'dni_egresado', 'apellido_paterno', 'apellido_materno',
    'nombres', 'programa_estudios', 'anio_egreso', 'situacion_ocupacional', 'puesto_actual',
    'empresa', 'cargo', 'fecha_contratacion', 'tipo_registro', 'consentimiento_ley_29733',
    'fecha_actualizacion_perfil'
  ];

  function conectaHeaders() {
    return HEADERS.slice();
  }

  function capitalize(text) {
    var value = String(text || '');
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
  }

  function splitNames(fullName) {
    var parts = normalize(fullName).split(/\s+/).filter(Boolean);
    return {
      nombres: parts.slice(0, Math.max(1, parts.length - 2)).map(capitalize).join(' '),
      apellido_paterno: capitalize(parts[parts.length - 2] || ''),
      apellido_materno: capitalize(parts[parts.length - 1] || '')
    };
  }

  function rowIssues(row) {
    var issues = [];
    if (!/^\d{8}$/.test(String(row.dni_egresado || ''))) issues.push('DNI inválido');
    if (!normalize(row.nombres)) issues.push('Nombres ausentes');
    if (!normalize(row.apellido_paterno)) issues.push('Apellido paterno ausente');
    if (!normalize(row.programa_estudios)) issues.push('Programa ausente');
    if (!normalize(row.situacion_ocupacional)) issues.push('Situación ocupacional ausente');
    if (String(row.consentimiento_ley_29733 || '').toUpperCase() !== 'SI') issues.push('Sin consentimiento Ley 29733');
    if (!normalize(row.fecha_actualizacion_perfil)) issues.push('Sin fecha de actualización');
    return issues;
  }

  function buildConectaRows(state) {
    var source = state || {};
    var profiles = source.profiles || [];
    var companies = source.companies || [];
    var vacancies = source.vacancies || [];
    var applications = source.applications || [];
    var programs = C.PROGRAMS || [];
    var institution = C.INSTITUTION || { name: '', code: '' };

    return profiles.map(function (profile) {
      var contracted = applications.find(function (app) {
        return app.profileId === profile.id && app.estado === 'contratado';
      });
      var vacancy = contracted ? vacancies.find(function (v) { return v.id === contracted.vacancyId; }) : null;
      var company = vacancy ? companies.find(function (c) { return c.id === vacancy.companyId; }) : null;
      var program = programs.find(function (p) { return p.id === profile.programa; });
      var names = splitNames(String(profile.nombres || '') + ' ' + String(profile.apellidos || ''));
      var row = {
        codigo_modular: institution.code,
        institucion: institution.name,
        dni_egresado: profile.dni || '',
        apellido_paterno: names.apellido_paterno,
        apellido_materno: names.apellido_materno,
        nombres: names.nombres,
        programa_estudios: program ? program.name : '',
        anio_egreso: profile.anioEgreso || '',
        situacion_ocupacional: profile.situacionLaboral || '',
        puesto_actual: contracted && vacancy ? vacancy.cargo : '',
        empresa: company ? company.razonSocial : '',
        cargo: vacancy ? vacancy.cargo : '',
        fecha_contratacion: contracted && contracted.fechaContratacion ? String(contracted.fechaContratacion).slice(0, 10) : '',
        tipo_registro: contracted ? 'colocacion' : 'perfil',
        consentimiento_ley_29733: profile.consentimiento && profile.consentimiento.aceptado ? 'SI' : 'NO',
        fecha_actualizacion_perfil: profile.updatedAt ? String(profile.updatedAt).slice(0, 10) : ''
      };
      row.errores = rowIssues(row);
      return row;
    });
  }

  function escapeCell(value) {
    var text = String(value === null || value === undefined ? '' : value);
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function toCsv(rows, headers) {
    var columns = headers || HEADERS;
    var lines = [columns.map(escapeCell).join(',')];
    (rows || []).forEach(function (row) {
      lines.push(columns.map(function (column) { return escapeCell(row[column]); }).join(','));
    });
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function businessDaysBetween(start, end) {
    if (!start || !end) return 0;
    var from = new Date(start);
    var last = new Date(end);
    if (isNaN(from.getTime()) || isNaN(last.getTime()) || last < from) return 0;
    var date = new Date(from);
    var days = 0;
    while (date < last) {
      date.setDate(date.getDate() + 1);
      var weekday = date.getDay();
      if (weekday !== 0 && weekday !== 6 && date <= last) days += 1;
    }
    return days;
  }

  function rate(numerator, denominator) {
    if (!denominator || denominator <= 0) return null;
    return Math.round((numerator / denominator) * 1000) / 10;
  }

  function statusFor(meta, value) {
    if (value === null || value === undefined) return 'sin-datos';
    var achieved = meta.direction === 'min' ? value > meta.threshold : value < meta.threshold;
    return achieved ? 'meta' : 'atencion';
  }

  function computeIndicators(state, now) {
    var source = state || {};
    var applications = source.applications || [];
    var vacancies = source.vacancies || [];
    var surveys = source.surveys || [];
    var profiles = source.profiles || [];
    var reports = source.conectaReports || [];
    var reference = now ? new Date(now) : new Date();
    var indicators = C.INDICATORS || [];

    var contracted = applications.filter(function (app) { return app.estado === 'contratado'; });
    var applicants = new Set(applications.map(function (app) { return app.profileId; })).size;
    var hiredProfiles = new Set(contracted.map(function (app) { return app.profileId; })).size;

    var contractsByVacancy = new Map();
    contracted.forEach(function (app) {
      var existing = contractsByVacancy.get(app.vacancyId);
      if (!existing || new Date(app.fechaContratacion) < new Date(existing)) {
        contractsByVacancy.set(app.vacancyId, app.fechaContratacion);
      }
    });
    var totalDays = 0;
    contractsByVacancy.forEach(function (hireDate, vacancyId) {
      var vacancy = vacancies.find(function (v) { return v.id === vacancyId; });
      if (vacancy && vacancy.fechaPublicacion) {
        totalDays += businessDaysBetween(vacancy.fechaPublicacion, hireDate);
      }
    });
    var publishedVacancies = vacancies.filter(function (v) {
      return v.estado === 'publicada' || v.estado === 'cerrada';
    }).length;

    var answered = surveys.filter(function (survey) { return survey.estado === 'respondida'; }).length;

    var latestReport = reports.length ? reports[reports.length - 1] : null;
    var rows = latestReport && latestReport.rows && latestReport.rows.length
      ? latestReport.rows
      : buildConectaRows(source);
    var errorRows = rows.filter(function (row) {
      return (row.errores && row.errores.length) || rowIssues(row).length;
    }).length;

    var cutoff = new Date(reference);
    cutoff.setMonth(cutoff.getMonth() - 12);
    var updated = profiles.filter(function (profile) {
      return profile.updatedAt && new Date(profile.updatedAt) >= cutoff;
    }).length;

    var values = {
      colocacion: {
        value: rate(hiredProfiles, applicants),
        numerator: hiredProfiles + ' contratados',
        denominator: applicants + ' postulantes únicos'
      },
      tiempo: {
        value: contractsByVacancy.size ? Math.round((totalDays / Math.max(1, publishedVacancies)) * 10) / 10 : null,
        numerator: totalDays + ' días hábiles',
        denominator: publishedVacancies + ' ofertas publicadas'
      },
      respuesta: {
        value: rate(answered, surveys.length),
        numerator: answered + ' respondidas',
        denominator: surveys.length + ' convocados'
      },
      errores: {
        value: rate(errorRows, rows.length),
        numerator: errorRows + ' registros observados',
        denominator: rows.length + ' registros'
      },
      perfiles: {
        value: rate(updated, profiles.length),
        numerator: updated + ' perfiles',
        denominator: profiles.length + ' perfiles'
      }
    };

    return indicators.map(function (meta) {
      var data = values[meta.id] || { value: null, numerator: '—', denominator: '—' };
      return {
        meta: meta,
        current: data.value,
        numerator: data.numerator,
        denominator: data.denominator,
        status: statusFor(meta, data.value)
      };
    });
  }

  function exportConecta() {
    var state = NS.Store.state;
    var rows = buildConectaRows(state);
    var filename = 'conecta_minedu_' + String(new Date().toISOString()).slice(0, 10) + '.csv';
    state.conectaReports.push({
      id: NS.Store.uid('rep'),
      fecha: NS.Store.isoNow(),
      filename: filename,
      registros: rows.length,
      errores: rows.filter(function (row) { return row.errores.length; }).length,
      rows: rows,
      enviadoPor: (NS.Store.user() || {}).id || 'sistema'
    });
    NS.Store.log(C.AUDIT_ACTIONS ? C.AUDIT_ACTIONS.REPORT_EXPORT : 'conecta.exportacion', 'Consolidado Conecta exportado en CSV · ' + rows.length + ' registros', { entidad: 'conecta' });
    NS.Store.save();
    NS.Store.download(filename, toCsv(rows), 'text/csv;charset=utf-8');
    return { rows: rows, filename: filename };
  }

  NS.Reports = {
    conectaHeaders: conectaHeaders,
    buildConectaRows: buildConectaRows,
    rowIssues: rowIssues,
    toCsv: toCsv,
    businessDaysBetween: businessDaysBetween,
    computeIndicators: computeIndicators,
    exportConecta: exportConecta,
    HEADERS: HEADERS
  };
})(window);
