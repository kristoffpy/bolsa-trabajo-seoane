(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var C = NS.constants || {};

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
    var parts = NS.Matching.normalize(fullName).split(/\s+/).filter(Boolean);
    return {
      nombres: parts.slice(0, Math.max(1, parts.length - 2)).map(capitalize).join(' '),
      apellido_paterno: capitalize(parts[parts.length - 2] || ''),
      apellido_materno: capitalize(parts[parts.length - 1] || '')
    };
  }

  function buildConectaRows(state) {
    var source = state || {};
    var profiles = source.profiles || [];
    var companies = source.companies || [];
    var vacancies = source.vacancies || [];
    var applications = source.applications || [];
    var surveys = source.surveys || [];
    var programs = C.PROGRAMS || [];
    var institution = C.INSTITUTION || { name: '', code: '' };

    return profiles.map(function (profile) {
      var contracted = applications.find(function (app) {
        return app.profileId === profile.id && app.estado === 'contratado';
      });
      var vacancy = contracted ? vacancies.find(function (v) { return v.id === contracted.vacancyId; }) : null;
      var company = vacancy ? companies.find(function (c) { return c.id === vacancy.companyId; }) : null;
      var program = programs.find(function (p) { return p.id === profile.programa; });
      var latestSurvey = surveys
        .filter(function (survey) { return survey.profileId === profile.id && survey.estado === 'respondida' && survey.respuesta; })
        .sort(function (a, b) {
          return String((b.respuesta && b.respuesta.fecha) || b.fechaEnvio || '')
            .localeCompare(String((a.respuesta && a.respuesta.fecha) || a.fechaEnvio || ''));
        })[0] || null;
      var surveyResponse = latestSurvey ? latestSurvey.respuesta : null;
      var names = splitNames(String(profile.nombres || '') + ' ' + String(profile.apellidos || ''));
      return {
        codigo_modular: institution.code,
        institucion: institution.name,
        dni_egresado: profile.dni || '',
        apellido_paterno: names.apellido_paterno,
        apellido_materno: names.apellido_materno,
        nombres: names.nombres,
        programa_estudios: program ? program.name : '',
        anio_egreso: profile.anioEgreso || '',
        situacion_ocupacional: surveyResponse && surveyResponse.situacionOcupacional ? surveyResponse.situacionOcupacional : (profile.situacionLaboral || ''),
        puesto_actual: surveyResponse && surveyResponse.puesto ? surveyResponse.puesto : (vacancy ? vacancy.cargo : ''),
        empresa: company ? company.razonSocial : '',
        cargo: vacancy ? vacancy.cargo : '',
        fecha_contratacion: contracted && contracted.fechaContratacion ? String(contracted.fechaContratacion).slice(0, 10) : '',
        tipo_registro: contracted ? 'colocacion' : 'perfil',
        consentimiento_ley_29733: profile.consentimiento && profile.consentimiento.aceptado ? 'SI' : 'NO',
        fecha_actualizacion_perfil: profile.updatedAt ? String(profile.updatedAt).slice(0, 10) : ''
      };
    });
  }

  function buildConectaReport(state, origin) {
    var now = NS.Store.isoNow();
    var rows = buildConectaRows(state || NS.Store.state);
    return {
      generatedAt: now,
      filename: 'conecta_minedu_' + String(now).slice(0, 10) + '.csv',
      total: rows.length,
      origen: origin || 'manual',
      rows: rows
    };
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

  function exportConecta() {
    var report = buildConectaReport(NS.Store.state, 'manual');
    NS.Store.download(report.filename, toCsv(report.rows), 'text/csv;charset=utf-8');
    return report;
  }

  NS.Reports = {
    conectaHeaders: conectaHeaders,
    buildConectaRows: buildConectaRows,
    buildConectaReport: buildConectaReport,
    toCsv: toCsv,
    exportConecta: exportConecta,
    HEADERS: HEADERS
  };
})(window);
