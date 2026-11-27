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
      return {
        codigo_modular: institution.code,
        institucion: institution.name,
        dni_egresado: profile.dni || '',
        apellido_paterno: names.apellido_paterno,
        apellido_materno: names.apellido_materno,
        nombres: names.nombres,
        programa_estudios: program ? program.name : '',
        anio_egreso: profile.anioEgreso || '',
        situacion_ocupacional: profile.situacionLaboral || '',
        puesto_actual: vacancy ? vacancy.cargo : '',
        empresa: company ? company.razonSocial : '',
        cargo: vacancy ? vacancy.cargo : '',
        fecha_contratacion: contracted && contracted.fechaContratacion ? String(contracted.fechaContratacion).slice(0, 10) : '',
        tipo_registro: contracted ? 'colocacion' : 'perfil',
        consentimiento_ley_29733: profile.consentimiento && profile.consentimiento.aceptado ? 'SI' : 'NO',
        fecha_actualizacion_perfil: profile.updatedAt ? String(profile.updatedAt).slice(0, 10) : ''
      };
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

  function exportConecta() {
    var state = NS.Store.state;
    var rows = buildConectaRows(state);
    var filename = 'conecta_minedu_' + String(NS.Store.isoNow()).slice(0, 10) + '.csv';
    NS.Store.download(filename, toCsv(rows), 'text/csv;charset=utf-8');
    return { rows: rows, filename: filename };
  }

  NS.Reports = {
    conectaHeaders: conectaHeaders,
    buildConectaRows: buildConectaRows,
    toCsv: toCsv,
    exportConecta: exportConecta,
    HEADERS: HEADERS
  };
})(window);
