(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var C = NS.constants || {};
  var WEIGHT_CONFIG = C.WEIGHTS || {};
  var DEFAULT_WEIGHTS = Object.assign({ programa: 40, competencias: 30, experiencia: 15, ubicacion: 10, turno: 5 }, C.DEFAULT_WEIGHTS || {});
  var FACTORS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  var PREFIXES = ['10', '15', '16', '17', '20'];
  var LIMA_DISTRICTS = [
    'san juan de lurigancho', 'ate', 'lima', 'la molina', 'miraflores', 'surco',
    'santiago de surco', 'villa el salvador', 'chaclacayo', 'el agustino', 'santa ana',
    'calera de tango', 'cieneguilla', 'lurigancho', 'san borja', 'monterrico'
  ];

  function normalize(text) {
    return String(text === null || text === undefined ? '' : text)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function sanitizeWeights(weights) {
    var source = weights || {};
    var result = {};
    Object.keys(DEFAULT_WEIGHTS).forEach(function (key) {
      var value = Number(source[key]);
      var max = WEIGHT_CONFIG[key] ? WEIGHT_CONFIG[key].max : DEFAULT_WEIGHTS[key];
      result[key] = Number.isFinite(value) ? Math.max(0, Math.min(max, Math.round(value))) : DEFAULT_WEIGHTS[key];
    });
    return result;
  }

  function weightsTotal(weights) {
    return Object.keys(sanitizeWeights(weights)).reduce(function (sum, key) { return sum + sanitizeWeights(weights)[key]; }, 0);
  }

  function checkDigit(base) {
    var clean = String(base || '').replace(/\D/g, '');
    var sum = 0;
    for (var index = 0; index < 10; index += 1) {
      sum += Number(clean[index] || 0) * FACTORS[index];
    }
    var result = 11 - (sum % 11);
    if (result === 10) return 0;
    if (result === 11) return 1;
    return result;
  }

  function isValidRuc(value) {
    var clean = String(value || '').replace(/[\s-]/g, '');
    if (!/^\d{11}$/.test(clean)) return false;
    if (PREFIXES.indexOf(clean.slice(0, 2)) < 0) return false;
    return checkDigit(clean.slice(0, 10)) === Number(clean[10]);
  }

  function generateRuc(base) {
    var clean = String(base || '').replace(/\D/g, '');
    return clean + String(checkDigit(clean));
  }

  function validateRuc(ruc, formData) {
    var clean = String(ruc === null || ruc === undefined ? '' : ruc).replace(/[\s-]/g, '');
    var data = formData || {};
    var rules = C.VALIDATION_RULES || { suspiciousRucPrefixes: ['16', '17'] };
    var reasons = [];

    if (!/^\d{11}$/.test(clean)) {
      reasons.push('El RUC debe tener 11 dígitos numéricos.');
    } else if (PREFIXES.indexOf(clean.slice(0, 2)) < 0) {
      reasons.push('El prefijo del RUC no corresponde a un contribuyente peruano.');
    } else if (!isValidRuc(clean)) {
      reasons.push('El dígito verificador del RUC no es válido (módulo 11).');
    }

    if (rules.suspiciousRucPrefixes.indexOf(clean.slice(0, 2)) >= 0) {
      reasons.push('Prefijo observado: requiere revisión documentaria del Servicio de Empleabilidad.');
    }

    var missing = (data.missingFields || []).filter(Boolean);
    if (missing.length) {
      reasons.push('Faltan datos obligatorios: ' + missing.join(', ') + '.');
    }

    return {
      ruc: clean,
      valid: reasons.length === 0,
      needsReview: reasons.length > 0,
      reasons: reasons,
      checkedAt: new Date().toISOString()
    };
  }

  function textOf(item) {
    return normalize([item && item.cargo, item && item.empresa, item && item.descripcion, item && item.rubro].join(' '));
  }

  function hasRubroRelationship(profile, vacancy) {
    var programs = C.PROGRAMS || [];
    var program = programs.find(function (p) { return p.id === vacancy.programa; });
    var terms = []
      .concat(program ? program.keywords || [] : [])
      .concat([program ? program.rubro : '', vacancy.rubro || '', vacancy.cargo || '', vacancy.tipo || ''])
      .map(normalize)
      .filter(function (term) { return term.length > 3; });
    var items = []
      .concat(profile.experiencia || [])
      .concat((profile.efsrt || []).filter(function (item) { return item.resultado === 'aprobado' || item.cerrada; }));
    return items.some(function (item) {
      var text = textOf(item);
      return terms.some(function (term) { return text.indexOf(term) >= 0; });
    });
  }

  function nearLocation(profileDistrict, vacancyDistrict) {
    var from = normalize(profileDistrict);
    var to = normalize(vacancyDistrict);
    if (!from || !to) return 0.4;
    if (from === to) return 1;
    if (LIMA_DISTRICTS.indexOf(from) >= 0 && LIMA_DISTRICTS.indexOf(to) >= 0) return 0.7;
    return 0.3;
  }

  function calculateMatch(profile, vacancy, rawWeights) {
    var person = profile || {};
    var offer = vacancy || {};
    var weights = sanitizeWeights(rawWeights);
    var programs = C.PROGRAMS || [];
    var detail = [];
    var labels = {
      programa: 'Coincidencia del programa de estudios',
      competencias: 'Competencias técnicas declaradas',
      experiencia: 'Experiencia o EFSRT previa en el rubro',
      ubicacion: 'Ubicación y cercanía',
      turno: 'Disponibilidad de turno'
    };

    var programMatch = Boolean(person.programa && person.programa === offer.programa);
    detail.push({
      key: 'programa',
      label: labels.programa,
      value: programMatch ? weights.programa : 0,
      max: weights.programa,
      reason: programMatch ? 'Programa requerido coincidente.' : 'Requisito obligatorio no coincidente.'
    });

    var required = (offer.competencias || []).map(normalize).filter(Boolean);
    var declared = (person.competencias || []).map(normalize).filter(Boolean);
    var matched = required.filter(function (skill) {
      return declared.some(function (item) { return item.indexOf(skill) >= 0 || skill.indexOf(item) >= 0; });
    });
    var competencyRatio = required.length ? matched.length / required.length : (declared.length ? 0.8 : 0);
    detail.push({
      key: 'competencias',
      label: labels.competencias,
      value: Math.round(weights.competencias * competencyRatio),
      max: weights.competencias,
      reason: required.length
        ? matched.length + ' de ' + required.length + ' competencias requeridas.'
        : 'Sin competencias requeridas declaradas.'
    });

    var hasRelatedExperience = hasRubroRelationship(person, offer);
    var anyExperience = (person.experiencia || []).length > 0 || (person.efsrt || []).length > 0;
    var experienceRatio = hasRelatedExperience ? 1 : (anyExperience ? 0.5 : 0);
    detail.push({
      key: 'experiencia',
      label: labels.experiencia,
      value: Math.round(weights.experiencia * experienceRatio),
      max: weights.experiencia,
      reason: hasRelatedExperience
        ? 'Experiencia o EFSRT vinculada al rubro.'
        : (anyExperience ? 'Experiencia general, sin vínculo directo al rubro.' : 'Sin experiencia registrada.')
    });

    var locationRatio = nearLocation(person.distrito, offer.distrito);
    detail.push({
      key: 'ubicacion',
      label: labels.ubicacion,
      value: Math.round(weights.ubicacion * locationRatio),
      max: weights.ubicacion,
      reason: locationRatio === 1
        ? 'Mismo distrito.'
        : (locationRatio === 0.7 ? 'Distrito cercano en Lima Metropolitana.' : 'Ubicación distante o sin dato.')
    });

    var availability = (person.disponibilidad || []).map(normalize);
    var shift = normalize(offer.turno);
    var shiftMatch = availability.indexOf(shift) >= 0 || availability.indexOf('completo') >= 0 || availability.indexOf('todos') >= 0;
    detail.push({
      key: 'turno',
      label: labels.turno,
      value: shiftMatch ? weights.turno : 0,
      max: weights.turno,
      reason: shiftMatch ? 'Turno declarado disponible.' : 'Turno no declarado disponible.'
    });

    var totalMax = Object.keys(weights).reduce(function (sum, key) { return sum + weights[key]; }, 0);
    var rawScore = detail.reduce(function (sum, item) { return sum + item.value; }, 0);
    var score = totalMax > 0 ? Math.min(100, Math.round((rawScore / totalMax) * 100)) : 0;

    return {
      eligible: programMatch,
      score: programMatch ? score : 0,
      rawScore: rawScore,
      maxScore: totalMax || 100,
      weights: weights,
      detail: detail,
      matchedCompetencies: matched,
      programName: (programs.find(function (p) { return p.id === offer.programa; }) || {}).name || ''
    };
  }

  function rankProfiles(vacancy, profiles, weights) {
    var list = profiles || [];
    return list
      .filter(function (profile) {
        return profile.activoEnBolsa !== false && profile.consentimiento && profile.consentimiento.aceptado;
      })
      .map(function (profile) {
        return { profile: profile, match: calculateMatch(profile, vacancy, weights) };
      })
      .filter(function (item) { return item.match.eligible; })
      .sort(function (a, b) {
        return b.match.score - a.match.score || String(a.profile.nombres).localeCompare(String(b.profile.nombres));
      });
  }

  NS.Matching = {
    normalize: normalize,
    sanitizeWeights: sanitizeWeights,
    weightsTotal: weightsTotal,
    checkDigit: checkDigit,
    isValidRuc: isValidRuc,
    generateRuc: generateRuc,
    validateRuc: validateRuc,
    calculateMatch: calculateMatch,
    rankProfiles: rankProfiles,
    nearLocation: nearLocation,
    DEFAULT_WEIGHTS: DEFAULT_WEIGHTS
  };
})(window);
