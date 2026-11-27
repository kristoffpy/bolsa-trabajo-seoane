(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var C = NS.constants;
  var Store = NS.Store;
  var Matching = NS.Matching;
  var Reports = NS.Reports;
  var AUDIT = C.AUDIT_ACTIONS;

  var App = {
    state: null,
    role: 'egresado',
    view: 'inicio',
    gate: true,
    filters: { programa: '', tipo: '', turno: '', q: '' },
    rankingVacancy: '',
    validationTab: 'empresas',
    auditFilter: ''
  };

  function esc(value) {
    return Store.esc(value);
  }

  function selected(value, current) {
    return String(value) === String(current) ? ' selected' : '';
  }

  function checked(value) {
    return value ? ' checked' : '';
  }

  function role() {
    return Store.getRole();
  }

  function isAdmin() {
    return role() === 'admin';
  }

  function isEgresado() {
    return role() === 'egresado';
  }

  function isEmpresa() {
    return role() === 'empresa';
  }

  function isDireccion() {
    return role() === 'direccion_calidad';
  }

  function allowedViews() {
    return C.TABS[role()] || C.TABS.admin;
  }

  function defaultView() {
    return Store.roleConfig(role()).view;
  }

  function findVacancy(id) {
    return App.state.vacancies.find(function (item) { return item.id === id; }) || null;
  }

  function findProfile(id) {
    return App.state.profiles.find(function (item) { return item.id === id; }) || null;
  }

  function findCompany(id) {
    return App.state.companies.find(function (item) { return item.id === id; }) || null;
  }

  function programName(id) {
    var program = C.PROGRAMS.find(function (item) { return item.id === id; });
    return program ? program.name : 'Programa no registrado';
  }

  function companyName(id) {
    var company = findCompany(id);
    return company ? company.razonSocial : 'Empresa no registrada';
  }

  function profileName(profile) {
    return profile ? profile.nombres + ' ' + profile.apellidos : 'Egresado';
  }

  function statusLabel(status) {
    var map = {
      publicada: 'Publicada', cerrada: 'Cerrada', pendiente: 'Pendiente', dudosa: 'Dudosa',
      rechazada: 'Rechazada', verificada: 'Verificada', enviada: 'Enviada', revisada: 'En revisión',
      seleccionado: 'Seleccionado', contratado: 'Contratado', no_contratado: 'Sin contratación',
      respondida: 'Respondida', aprobado: 'Aprobado', desaprobado: 'Desaprobado', 'en curso': 'En curso'
    };
    return map[status] || status || '—';
  }

  function statusTone(status) {
    var map = {
      publicada: 'ok', verificada: 'ok', contratado: 'ok', respondida: 'ok', aprobado: 'ok',
      cerrada: 'neutral', enviada: 'neutral', revisada: 'info', seleccionado: 'info', 'en curso': 'info',
      pendiente: 'warn', dudosa: 'warn', no_contratado: 'warn', desaprobado: 'warn',
      rechazada: 'danger'
    };
    return map[status] || 'neutral';
  }

  function badge(label, tone) {
    return '<span class="badge badge-' + (tone || 'neutral') + '">' + esc(label) + '</span>';
  }

  function statusBadge(status) {
    return badge(statusLabel(status), statusTone(status));
  }

  function page(title, lead, body, actions) {
    return '<div class="page"><header class="page-head"><div><h1>' + esc(title) + '</h1>' +
      (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + '</div>' +
      (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</header>' + body + '</div>';
  }

  function button(label, action, extra, tone) {
    return '<button type="button" class="' + (tone === 'primary' ? 'primary-button' : tone === 'ghost' ? 'ghost-button' : 'soft-button') + '" data-action="' + action + '" ' + (extra || '') + '>' + esc(label) + '</button>';
  }

  function emptyState(title, text, action) {
    return '<div class="empty-state"><div class="empty-icon" aria-hidden="true">◇</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  }

  function meter(score) {
    var width = Math.max(0, Math.min(100, Number(score) || 0));
    return '<div class="meter" role="img" aria-label="Compatibilidad ' + width + ' por ciento"><i style="width:' + width + '%"></i></div>';
  }

  function factorList(detail) {
    if (!detail || !detail.length) return '<p class="muted">Sin desglose disponible.</p>';
    return '<div class="factor-list">' + detail.map(function (item) {
      var percent = item.max ? Math.round((item.value / item.max) * 100) : 0;
      return '<div class="factor"><div class="factor-head"><span>' + esc(item.label) + '</span><strong>' + item.value + '/' + item.max + '</strong></div>' +
        '<div class="bar"><i style="width:' + percent + '%"></i></div><small>' + esc(item.reason) + '</small></div>';
    }).join('') + '</div>';
  }

  function matchFor(vacancy, profile) {
    if (!profile) return null;
    return Matching.calculateMatch(profile, vacancy, App.state.settings.weights);
  }

  function vacancyCard(vacancy, options) {
    var opts = options || {};
    var profile = Store.profile();
    var match = opts.match !== undefined ? opts.match : matchFor(vacancy, profile);
    var applied = App.state.applications.some(function (app) {
      return app.vacancyId === vacancy.id && app.profileId && app.profileId === (profile && profile.id);
    });
    var canApply = isEgresado() && profile && profile.consentimiento.aceptado && vacancy.estado === 'publicada' && match && match.eligible && !applied;
    var reason = '';
    if (isEgresado() && !canApply && !applied) {
      if (!profile || !profile.consentimiento.aceptado) reason = 'Necesitas aceptar el consentimiento Ley N.º 29733.';
      else if (vacancy.estado !== 'publicada') reason = 'La vacante no está abierta a postulaciones.';
      else if (match && !match.eligible) reason = 'Requiere programa ' + esc(programName(vacancy.programa)) + '.';
    }
    var details = '<dl class="meta-grid"><div><dt>Programa</dt><dd>' + esc(programName(vacancy.programa)) + '</dd></div>' +
      '<div><dt>Turno</dt><dd>' + esc(vacancy.turno) + '</dd></div>' +
      '<div><dt>Cierre</dt><dd>' + esc(Store.formatDate(vacancy.fechaCierre)) + '</dd></div>' +
      '<div><dt>Condiciones</dt><dd>' + esc(vacancy.condiciones) + '</dd></div></dl>';
    var matchBlock = match
      ? '<div class="match-block"><div class="match-line"><span>Compatibilidad</span><strong>' +
        (match.eligible ? match.score + '/100' : 'No elegible') + '</strong></div>' + meter(match.eligible ? match.score : 0) +
        '<details class="details"><summary>Ver factores</summary>' + factorList(match.detail) + '</details></div>'
      : '<p class="hint">Ingresa como egresado para ver tu compatibilidad.</p>';

    return '<article class="card vacancy-card"><div class="card-row between"><span class="tag">' + esc(vacancy.tipo) + '</span>' + statusBadge(vacancy.estado) + '</div>' +
      '<h3>' + esc(vacancy.cargo) + '</h3><p class="muted">' + esc(companyName(vacancy.companyId)) + ' · ' + esc(vacancy.distrito) + ' · ' + esc(vacancy.salario) + '</p>' +
      '<div class="chips">' + (vacancy.competencias || []).map(function (skill) { return '<span class="chip">' + esc(skill) + '</span>'; }).join('') + '</div>' +
      matchBlock + '<details class="details"><summary>Ver detalle de la vacante</summary>' + details + '</details>' +
      '<div class="card-actions">' +
      (canApply ? button('Postularme en 1 clic', 'apply', 'data-id="' + esc(vacancy.id) + '"', 'primary') : '<span class="hint">' + (applied ? 'Ya postulaste a esta vacante.' : reason) + '</span>') +
      '</div></article>';
  }

  function activeVacancies() {
    return App.state.vacancies.filter(function (vacancy) { return vacancy.estado === 'publicada'; });
  }

  function myVacancies() {
    var company = Store.company();
    if (isAdmin()) return App.state.vacancies.slice();
    if (!company) return [];
    return App.state.vacancies.filter(function (vacancy) { return vacancy.companyId === company.id; });
  }

  function myNotifications() {
    var user = Store.user();
    var profile = Store.profile();
    return App.state.notifications.filter(function (item) {
      if (isAdmin() || isDireccion()) return true;
      return item.userId === (user && user.id) || (profile && item.profileId === profile.id);
    });
  }

  function viewHome() {
    var published = activeVacancies().slice().sort(function (a, b) {
      return new Date(b.fechaPublicacion || 0) - new Date(a.fechaPublicacion || 0);
    }).slice(0, 3);
    var stats = [
      { value: activeVacancies().length, label: 'Vacantes activas' },
      { value: App.state.applications.length, label: 'Postulaciones enviadas' },
      { value: App.state.applications.filter(function (app) { return app.estado === 'contratado'; }).length, label: 'Colocaciones registradas' }
    ];
    var roleCards = C.ROLES.map(function (item) {
      return '<button type="button" class="role-card' + (item.id === role() ? ' active' : '') + '" data-action="switch-role" data-role="' + item.id + '">' +
        '<strong>' + esc(item.short) + '</strong><small>' + esc(item.label) + '</small><span aria-hidden="true">→</span></button>';
    }).join('');
    var lanes = C.PROCESS_LANES.map(function (lane, index) {
      return '<span class="lane-chip"><span aria-hidden="true">' + (index + 1) + '</span>' + esc(lane.title) + '</span>';
    }).join('');
    var body = '<section class="hero card"><div class="hero-copy">' +
      '<p class="eyebrow">IESTP “Manuel Seoane Corrales” · Servicio de Empleabilidad</p>' +
      '<h2>Del perfil único al primer empleo, sin pasos innecesarios.</h2>' +
      '<p>Empresas, egresados y Servicio de Empleabilidad comparten una sola bolsa: validación automática, ranking directo y seguimiento ocupacional.</p>' +
      '<div class="hero-actions">' + button('Explorar vacantes', 'go', 'data-view="vacantes"', 'primary') + '</div>' +
      '</div><div class="lane-strip" aria-label="Carriles de la bolsa de trabajo">' + lanes + '</div></section>' +
      '<section class="stats">' + stats.map(function (item) {
        return '<div class="card stat"><strong>' + item.value + '</strong><span>' + esc(item.label) + '</span></div>';
      }).join('') + '</section>' +
      '<section class="section"><div class="section-head"><div><p class="eyebrow">Oportunidades</p><h2>Vacantes destacadas</h2></div>' + button('Ver todas', 'go', 'data-view="vacantes"', 'ghost') + '</div>' +
      '<div class="grid three">' + (published.length ? published.map(function (vacancy) { return vacancyCard(vacancy); }).join('') : emptyState('Sin vacantes activas', 'Cuando una empresa publique una vacante aparecerá aquí.')) + '</div></section>' +
      '<section class="section"><div class="section-head"><div><p class="eyebrow">Acceso demo</p><h2>Cambia de perfil en un clic</h2></div></div><div class="role-grid">' + roleCards + '</div></section>';
    return page('Bolsa de trabajo TO-BE', 'IESTP “Manuel Seoane Corrales” · Servicio de Empleabilidad', body);
  }

  function viewVacantes() {
    var list = activeVacancies().filter(function (vacancy) {
      var query = Matching.normalize(App.filters.q);
      var text = Matching.normalize(vacancy.cargo + ' ' + companyName(vacancy.companyId) + ' ' + vacancy.competencias.join(' '));
      return (!App.filters.programa || vacancy.programa === App.filters.programa) &&
        (!App.filters.tipo || vacancy.tipo === App.filters.tipo) &&
        (!App.filters.turno || vacancy.turno === App.filters.turno) &&
        (!query || text.indexOf(query) >= 0);
    }).sort(function (a, b) { return new Date(b.fechaPublicacion || 0) - new Date(a.fechaPublicacion || 0); });

    var filters = '<form class="card filter-bar" data-form="filters" novalidate>' +
      '<label class="field"><span>Programa</span><select name="programa"><option value="">Todos los programas</option>' +
      C.PROGRAMS.map(function (p) { return '<option value="' + p.id + '"' + selected(p.id, App.filters.programa) + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Tipo</span><select name="tipo"><option value="">Empleo y EFSRT</option>' +
      ['empleo', 'EFSRT'].map(function (t) { return '<option value="' + t + '"' + selected(t, App.filters.tipo) + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Turno</span><select name="turno"><option value="">Cualquier turno</option>' +
      C.TURNOS.map(function (t) { return '<option value="' + t + '"' + selected(t, App.filters.turno) + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field grow"><span>Buscar</span><input type="search" name="q" placeholder="Cargo, empresa o competencia" value="' + esc(App.filters.q) + '"></label>' +
      '<button type="submit" class="primary-button">Filtrar</button></form>';

    var body = filters + '<p class="notice">El ranking apoya la decisión de la empresa; la selección final siempre es de la empresa empleadora.</p>' +
      (list.length ? '<div class="grid two">' + list.map(function (vacancy) { return vacancyCard(vacancy); }).join('') + '</div>'
        : emptyState('No encontramos vacantes con esos filtros', 'Prueba con otro programa, turno o palabra clave.'));
    return page('Vacantes', 'Empleo y plazas EFSRT publicadas por empresas verificadas.', body,
      (isEmpresa() || isAdmin()) ? button('Publicar vacante', 'go', 'data-view="vacanteNueva"', 'primary') : '');
  }

  function viewVacanteNueva() {
    var company = Store.company();
    var companyField = isAdmin()
      ? '<label class="field"><span>Empresa empleadora</span><select name="companyId" required><option value="">Seleccionar empresa</option>' +
        App.state.companies.map(function (item) { return '<option value="' + item.id + '"' + selected(item.id, company && company.id) + '>' + esc(item.razonSocial) + '</option>'; }).join('') + '</select></label>'
      : '<input type="hidden" name="companyId" value="' + esc(company ? company.id : '') + '">';
    var body = '<form class="card wizard" data-form="new-vacancy" data-total-steps="2" novalidate>' +
      '<div class="wizard-progress"><span data-step-indicator="1" class="active">1. Puesto y perfil</span><span data-step-indicator="2">2. Condiciones</span></div>' +
      '<section class="wizard-step" data-step="1"><div class="form-grid">' +
      '<label class="field wide"><span>Cargo *</span><input name="cargo" required placeholder="Ej. Técnico de mantenimiento"></label>' +
      '<label class="field"><span>Tipo *</span><select name="tipo" required><option value="empleo">Empleo</option><option value="EFSRT">Plaza EFSRT</option></select></label>' +
      '<label class="field"><span>Programa requerido *</span><select name="programa" required>' + C.PROGRAMS.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      companyField +
      '<label class="field wide"><span>Competencias requeridas * (separadas por coma)</span><input name="competencias" required placeholder="SQL, Git, comunicación"></label>' +
      '<label class="field"><span>Turno *</span><select name="turno" required>' + C.TURNOS.map(function (t) { return '<option value="' + t + '">' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '</div><div class="wizard-actions">' + button('Continuar', 'wizard-next', '', 'primary') + '</div></section>' +
      '<section class="wizard-step" data-step="2" hidden><div class="form-grid">' +
      '<label class="field"><span>Distrito *</span><input name="distrito" required value="San Juan de Lurigancho"></label>' +
      '<label class="field"><span>Remuneración o beca</span><input name="salario" placeholder="Ej. S/ 2,500"></label>' +
      '<label class="field wide"><span>Condiciones *</span><input name="condiciones" required placeholder="Contrato a plazo fijo, modalidad híbrida"></label>' +
      '<label class="field"><span>Fecha de cierre *</span><input type="date" name="fechaCierre" required value="' + esc(Store.dateOnly(Store.isoFromNow(20))) + '"></label>' +
      '<label class="field"><span>Descripción breve</span><input name="descripcion" placeholder="Funciones principales del puesto"></label>' +
      '<label class="check-field wide"><input type="checkbox" name="marcarRevision"><span>Enviar a revisión del Servicio de Empleabilidad</span></label>' +
      '</div><p class="hint">Una empresa verificada publica de forma automática y notifica a los perfiles afines. Los casos dudosos van a la bandeja de validación.</p>' +
      '<div class="wizard-actions">' + button('Atrás', 'wizard-prev', '', 'ghost') + '<button type="submit" class="primary-button">Publicar vacante</button></div></section></form>';
    return page('Publicar vacante', 'Formulario estructurado en dos pasos: datos del puesto y condiciones.', body);
  }

  function viewMisVacantes() {
    var list = myVacancies().slice().reverse();
    var body = list.length ? '<div class="list">' + list.map(function (vacancy) {
      var apps = App.state.applications.filter(function (app) { return app.vacancyId === vacancy.id; });
      var actions = button('Ver ranking', 'go-ranking', 'data-id="' + vacancy.id + '"', 'primary');
      if (vacancy.estado === 'publicada' && apps.length === 0) actions += button('Ampliar difusión', 'amplify', 'data-id="' + vacancy.id + '"', 'ghost');
      if (vacancy.estado === 'cerrada') actions += button('Reabrir vacante', 'reopen', 'data-id="' + vacancy.id + '"', 'ghost');
      return '<article class="card list-item"><div class="card-row between"><div><h3>' + esc(vacancy.cargo) + '</h3><p class="muted">' + esc(programName(vacancy.programa)) + ' · ' + esc(vacancy.salario) + '</p></div>' + statusBadge(vacancy.estado) + '</div>' +
        '<div class="inline-stats"><span><strong>' + apps.length + '</strong> candidatos</span><span><strong>' + (vacancy.diffusionCount || 0) + '</strong> ampliaciones</span><span>' + esc(Store.formatDate(vacancy.fechaCierre)) + '</span></div>' +
        '<div class="card-actions">' + actions + '</div></article>';
    }).join('') + '</div>' : emptyState('Aún no publicaste vacantes', 'Usa “Publicar vacante” para registrar tu primera oferta.',
      button('Publicar vacante', 'go', 'data-view="vacanteNueva"', 'primary'));
    return page('Mis vacantes', 'Seguimiento de publicación, difusión y cierre de tus ofertas.', body);
  }

  function rankingVacancy() {
    if (App.rankingVacancy && findVacancy(App.rankingVacancy)) return findVacancy(App.rankingVacancy);
    var withApps = App.state.vacancies.filter(function (v) {
      return App.state.applications.some(function (app) { return app.vacancyId === v.id; });
    });
    return withApps[0] || activeVacancies()[0] || App.state.vacancies[0] || null;
  }

  function viewRanking() {
    var vacancy = rankingVacancy();
    if (!vacancy) return page('Ranking de candidatos', 'Compatibilidad calculada con el perfil único.', emptyState('Sin vacantes registradas', 'Publica una vacante para recibir un ranking.'));
    var options = App.state.vacancies.map(function (item) {
      return '<option value="' + item.id + '"' + selected(item.id, vacancy.id) + '>' + esc(item.cargo) + '</option>';
    }).join('');
    var apps = App.state.applications.filter(function (app) { return app.vacancyId === vacancy.id; })
      .sort(function (a, b) { return a.ranking - b.ranking; });
    var selector = '<div class="card filter-bar"><label class="field grow"><span>Vacante</span><select data-action="change-ranking">' + options + '</select></label>' +
      '<div class="filter-summary">' + statusBadge(vacancy.estado) + '<span>' + esc(companyName(vacancy.companyId)) + '</span></div></div>';
    var candidates = apps.length ? '<div class="list">' + apps.map(function (app) {
      var profile = findProfile(app.profileId);
      var decisions = vacancy.estado === 'cerrada'
        ? '<span class="hint">Vacante cerrada: ' + esc(statusLabel(app.estado)) + '</span>'
        : button('Revisar', 'decide', 'data-id="' + app.id + '" data-decision="revisada"', 'ghost') +
          button('Seleccionar', 'decide', 'data-id="' + app.id + '" data-decision="seleccionar"', 'soft') +
          button('Contratar', 'decide', 'data-id="' + app.id + '" data-decision="contratar"', 'primary') +
          button('No contratar', 'decide', 'data-id="' + app.id + '" data-decision="no_contratar"', 'ghost');
      return '<article class="card candidate"><div class="candidate-head"><div class="rank">#' + app.ranking + '</div><div><h3>' + esc(app.profileNombre) + '</h3><p class="muted">' + esc(profile ? programName(profile.programa) : 'Perfil') + '</p></div><div class="score"><strong>' + app.score + '</strong><small>/100</small></div></div>' +
        '<details class="details"><summary>Ver desglose de compatibilidad</summary>' + factorList(app.scoreDetail) + '</details>' +
        '<div class="card-actions"><span>' + statusBadge(app.estado) + '</span><div class="button-row">' + decisions + '</div></div></article>';
    }).join('') + '</div>' : emptyState('Aún no hay candidatos compatibles', '¿Hay match? No. Puedes ampliar la difusión para llegar a más egresados.',
      button('Ampliar difusión', 'amplify', 'data-id="' + vacancy.id + '"', 'primary'));

    var body = selector + '<p class="notice">El ranking es una recomendación automática. La entrevista y selección final son responsabilidad de la empresa.</p>' + candidates;
    return page('Ranking de candidatos', 'Candidatos ordenados por compatibilidad con el perfil único.', body);
  }

  function viewPerfil() {
    var profile = Store.profile() || App.state.profiles[0];
    if (!profile) return page('Mi perfil único', '', emptyState('Sin perfil', 'No hay perfiles registrados.'));
    var efsrt = (profile.efsrt || []).map(function (item) {
      return '<li><strong>' + esc(item.empresa) + '</strong> · ' + esc(item.resultado) + ' · ' + esc(Store.formatDate(item.fecha)) + '</li>';
    }).join('') || '<li class="muted">Sin cierres EFSRT registrados.</li>';
    var body = '<form class="card" data-form="update-profile" novalidate><input type="hidden" name="profileId" value="' + esc(profile.id) + '">' +
      (!Store.profile() ? '<p class="notice">Vista de demostración: estás editando el perfil ' + esc(profileName(profile)) + '.</p>' : '') +
      '<div class="form-grid">' +
      '<label class="field"><span>Nombres *</span><input name="nombres" required value="' + esc(profile.nombres) + '"></label>' +
      '<label class="field"><span>Apellidos *</span><input name="apellidos" required value="' + esc(profile.apellidos) + '"></label>' +
      '<label class="field"><span>DNI *</span><input name="dni" required maxlength="8" value="' + esc(profile.dni) + '"></label>' +
      '<label class="field"><span>Correo *</span><input type="email" name="email" required value="' + esc(profile.email) + '"></label>' +
      '<label class="field"><span>Teléfono</span><input name="telefono" value="' + esc(profile.telefono) + '"></label>' +
      '<label class="field"><span>Distrito</span><input name="distrito" value="' + esc(profile.distrito) + '"></label>' +
      '<label class="field"><span>Programa de egreso</span><select name="programa">' + C.PROGRAMS.map(function (p) { return '<option value="' + p.id + '"' + selected(p.id, profile.programa) + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Año de egreso</span><input type="number" name="anioEgreso" min="1990" max="2035" value="' + esc(profile.anioEgreso) + '"></label>' +
      '<label class="field wide"><span>Competencias técnicas (separadas por coma)</span><input name="competencias" value="' + esc((profile.competencias || []).join(', ')) + '"></label>' +
      '<label class="field"><span>Situación laboral</span><select name="situacionLaboral">' + C.SITUACIONES.map(function (s) { return '<option value="' + s + '"' + selected(s, profile.situacionLaboral) + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Disponibilidad de turno</span><div class="check-row">' + C.TURNOS.map(function (t) {
        return '<label><input type="checkbox" name="disponibilidad" value="' + t + '"' + checked((profile.disponibilidad || []).indexOf(t) >= 0) + '> ' + esc(t) + '</label>';
      }).join('') + '</div></label>' +
      '<label class="field wide"><span>Experiencia (cargo | empresa | rubro, una por línea)</span><textarea name="experiencia" rows="3">' + esc((profile.experiencia || []).map(function (e) { return [e.cargo, e.empresa, e.rubro].join(' | '); }).join('\n')) + '</textarea></label>' +
      '<label class="check-field wide"><input type="checkbox" name="consentimiento"' + checked(profile.consentimiento && profile.consentimiento.aceptado) + '><span>Acepto el tratamiento de mis datos personales conforme a la Ley N.º 29733 (consentimiento informado).</span></label>' +
      '</div><div class="card-actions"><button type="submit" class="primary-button">Guardar perfil</button></div></form>' +
      '<section class="card"><div class="section-head compact"><h2>EFSRT sincronizada</h2>' + badge(C.CONSENT_VERSION, 'info') + '</div><ul class="plain-list">' + efsrt + '</ul></section>';
    return page('Mi perfil único', 'Hoja de vida estandarizada y autoactualizable del egresado.', body);
  }

  function viewEmpresaPerfil() {
    var company = Store.company() || App.state.companies[0];
    if (!company) return page('Mi empresa', '', emptyState('Sin empresa', 'Registra una empresa para continuar.'));
    var vacancies = App.state.vacancies.filter(function (v) { return v.companyId === company.id; });
    var body = '<section class="card profile-summary"><div class="card-row between"><div><p class="eyebrow">' + esc(company.rubro) + '</p><h2>' + esc(company.razonSocial) + '</h2><p class="muted">RUC ' + esc(company.ruc) + ' · ' + esc(company.distrito) + '</p></div>' + statusBadge(company.status) + '</div>' +
      '<dl class="meta-grid"><div><dt>Contacto</dt><dd>' + esc(company.contactoNombre) + '</dd></div><div><dt>Correo</dt><dd>' + esc(company.email || 'Sin registrar') + '</dd></div>' +
      '<div><dt>Teléfono</dt><dd>' + esc(company.telefono || 'Sin registrar') + '</dd></div><div><dt>Dirección</dt><dd>' + esc(company.direccion) + '</dd></div></dl>' +
      (company.verification.reasons.length ? '<p class="notice warn">' + esc(company.verification.reasons.join(' ')) + '</p>' : '<p class="notice">RUC verificado automáticamente por módulo 11 y reglas de integridad.</p>') +
      '<div class="inline-stats"><span><strong>' + vacancies.length + '</strong> vacantes</span><span><strong>' + vacancies.filter(function (v) { return v.estado === 'publicada'; }).length + '</strong> activas</span></div>' +
      '<div class="card-actions">' + button('Publicar vacante', 'go', 'data-view="vacanteNueva"', 'primary') + button('Mis vacantes', 'go', 'data-view="misVacantes"', 'ghost') + '</div></section>';
    return page('Mi empresa', 'Datos registrados y estado de validación automática.', body);
  }

  function applicationRow(app, showProfile) {
    var vacancy = findVacancy(app.vacancyId);
    return '<article class="card list-item"><div class="card-row between"><div><h3>' + (showProfile ? esc(app.profileNombre) + ' · ' : '') + esc(vacancy ? vacancy.cargo : 'Vacante') + '</h3>' +
      '<p class="muted">' + esc(Store.formatDate(app.fecha)) + ' · ranking #' + app.ranking + '</p></div>' + statusBadge(app.estado) + '</div>' +
      '<details class="details"><summary>Ver puntaje y factores (' + app.score + '/100)</summary>' + factorList(app.scoreDetail) + '</details></article>';
  }

  function viewPostulaciones() {
    var profile = Store.profile();
    var apps = profile ? App.state.applications.filter(function (app) { return app.profileId === profile.id; }).sort(function (a, b) { return b.score - a.score; }) : [];
    var body = apps.length ? '<div class="list">' + apps.map(function (app) { return applicationRow(app, false); }).join('') + '</div>'
      : emptyState('Todavía no postulaste', 'Explora las vacantes afines y postula en un clic con tu perfil único.', button('Ver vacantes', 'go', 'data-view="vacantes"', 'primary'));
    return page('Mis postulaciones', 'Resultado de tus postulaciones y posición en cada ranking.', body);
  }

  function surveyRow(survey) {
    var profile = findProfile(survey.profileId);
    return '<article class="card list-item"><div class="card-row between"><div><h3>' + esc(profileName(profile)) + '</h3><p class="muted">Enviada ' + esc(Store.formatDate(survey.fechaEnvio)) + (survey.fechaRecordatorio ? ' · recordatorio ' + esc(Store.formatDate(survey.fechaRecordatorio)) : '') + '</p></div>' + statusBadge(survey.estado) + '</div>' +
      (survey.respuesta ? '<p class="muted">' + esc(survey.respuesta.situacionOcupacional) + ' · ' + esc(survey.respuesta.puesto) + ' · pertinencia ' + survey.respuesta.pertinencia + '/5</p>' : '') + '</article>';
  }

  function viewEncuestas() {
    if (isAdmin()) {
      var body = '<div class="card action-panel"><div><h2>Envío automático y recordatorios</h2><p class="muted">El sistema convoca a egresados con consentimiento vigente y reenvía recordatorios a quienes no respondieron.</p></div>' +
        '<div class="button-row">' + button('Enviar encuestas', 'send-surveys', '', 'primary') + button('Enviar recordatorios', 'send-reminders', '', 'ghost') + '</div></div>' +
        '<div class="list">' + App.state.surveys.slice().reverse().map(surveyRow).join('') + '</div>';
      return page('Encuestas de seguimiento', 'M6 · Seguimiento ocupacional y pertinencia del puesto.', body);
    }
    var profile = Store.profile();
    var mine = profile ? App.state.surveys.filter(function (s) { return s.profileId === profile.id; }) : [];
    var pending = mine.filter(function (s) { return s.estado === 'pendiente'; })[0];
    var answerForm = pending
      ? '<form class="card" data-form="answer-survey" novalidate><input type="hidden" name="surveyId" value="' + esc(pending.id) + '"><h2>Encuesta pendiente</h2><div class="form-grid">' +
        '<label class="field"><span>Situación ocupacional *</span><select name="situacionOcupacional" required>' + C.SITUACIONES.map(function (s) { return '<option value="' + s + '">' + esc(s) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>Puesto actual *</span><input name="puesto" required placeholder="Ej. Técnico especialista"></label>' +
        '<label class="field"><span>Pertinencia de la formación *</span><select name="pertinencia" required>' + [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '">' + n + ' · ' + (n < 3 ? 'Baja' : n === 3 ? 'Regular' : 'Alta') + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>Comentarios</span><input name="comentarios" placeholder="Opcional"></label></div><div class="card-actions"><button type="submit" class="primary-button">Enviar respuesta</button></div></form>'
      : emptyState('Todo al día', 'No tienes encuestas pendientes en este momento.');
    var body = answerForm + (mine.length ? '<div class="list">' + mine.filter(function (s) { return s.estado === 'respondida'; }).map(surveyRow).join('') + '</div>' : '');
    return page('Encuestas de seguimiento', 'Tu respuesta actualiza la situación ocupacional de tu perfil único.', body);
  }

  function reviewCard(kind, item) {
    var id = item.id;
    var title = kind === 'company' ? item.razonSocial : item.cargo;
    var subtitle = kind === 'company' ? 'RUC ' + item.ruc + ' · ' + item.rubro : companyName(item.companyId) + ' · ' + programName(item.programa);
    var reasons = kind === 'company' ? item.verification.reasons : (item.observaciones ? [item.observaciones] : ['Vacante pendiente de validación.']);
    return '<article class="card list-item"><div><h3>' + esc(title) + '</h3><p class="muted">' + esc(subtitle) + '</p>' +
      '<ul class="reason-list">' + reasons.map(function (reason) { return '<li>' + esc(reason) + '</li>'; }).join('') + '</ul>' +
      '<label class="field"><span>Observación de la revisión</span><input data-obs="' + kind + ':' + id + '" placeholder="Obligatoria si se rechaza"></label></div>' +
      '<div class="card-actions">' + button('Aprobar', 'review', 'data-kind="' + kind + '" data-id="' + id + '" data-decision="approve"', 'primary') +
      button('Rechazar y cerrar', 'review', 'data-kind="' + kind + '" data-id="' + id + '" data-decision="reject"', 'ghost') + '</div></article>';
  }

  function viewValidacion() {
    var companies = App.state.companies.filter(function (c) { return c.status === 'dudosa'; });
    var vacancies = App.state.vacancies.filter(function (v) { return v.estado === 'pendiente' || v.estado === 'dudosa'; });
    var tabs = '<div class="segmented" role="tablist"><button type="button" role="tab" class="' + (App.validationTab === 'empresas' ? 'active' : '') + '" data-action="validation-tab" data-tab="empresas">Empresas (' + companies.length + ')</button>' +
      '<button type="button" role="tab" class="' + (App.validationTab === 'vacantes' ? 'active' : '') + '" data-action="validation-tab" data-tab="vacantes">Vacantes (' + vacancies.length + ')</button></div>';
    var list = App.validationTab === 'empresas'
      ? (companies.length ? '<div class="list">' + companies.map(function (c) { return reviewCard('company', c); }).join('') + '</div>' : emptyState('Sin empresas dudosas', 'Todo lo demás fluyó automáticamente.'))
      : (vacancies.length ? '<div class="list">' + vacancies.map(function (v) { return reviewCard('vacancy', v); }).join('') + '</div>' : emptyState('Sin vacantes pendientes', 'No hay casos que requieran revisión manual.'));
    var body = '<p class="notice">Supervisión por excepción: el Servicio de Empleabilidad solo revisa casos marcados como dudosos. El resto se publica automáticamente.</p>' + tabs + list;
    return page('Bandeja de validación', 'Compuertas: ¿verificada? y ¿aprueba?', body);
  }

  function viewEfsrt() {
    var body = '<form class="card wizard" data-form="close-efsrt" data-total-steps="2" novalidate>' +
      '<div class="wizard-progress"><span data-step-indicator="1" class="active">1. Cierre de prácticas</span><span data-step-indicator="2">2. Egresado</span></div>' +
      '<section class="wizard-step" data-step="1"><div class="form-grid">' +
      '<label class="field"><span>Egresado existente</span><select name="profileId"><option value="">Registrar uno nuevo</option>' +
      App.state.profiles.map(function (p) { return '<option value="' + p.id + '">' + esc(profileName(p)) + ' · ' + esc(p.dni) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Empresa *</span><select name="empresaId" required>' + App.state.companies.map(function (c) { return '<option value="' + c.id + '">' + esc(c.razonSocial) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Horas *</span><input type="number" name="horas" min="1" value="480" required></label>' +
      '<label class="field"><span>Resultado *</span><select name="resultado" required><option value="aprobado">Aprobado</option><option value="desaprobado">Desaprobado</option><option value="en curso">En curso</option></select></label>' +
      '<label class="field"><span>Supervisor</span><input name="supervisor" placeholder="Nombre del supervisor"></label>' +
      '<label class="field"><span>Fecha de fin</span><input type="date" name="fechaFin" value="' + esc(Store.dateOnly(Store.isoNow())) + '"></label>' +
      '</div><div class="wizard-actions">' + button('Continuar', 'wizard-next', '', 'primary') + '</div></section>' +
      '<section class="wizard-step" data-step="2" hidden><p class="hint">Si el egresado ya existe, el cierre actualiza su perfil en la bolsa. Si es nuevo, se crea con consentimiento pendiente.</p><div class="form-grid">' +
      '<label class="field"><span>Nombres (solo alta nueva)</span><input name="nombres"></label>' +
      '<label class="field"><span>Apellidos (solo alta nueva)</span><input name="apellidos"></label>' +
      '<label class="field"><span>DNI (solo alta nueva)</span><input name="dni" maxlength="8"></label>' +
      '<label class="field"><span>Programa (solo alta nueva)</span><select name="programa"><option value="">Seleccionar</option>' + C.PROGRAMS.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '</div><div class="wizard-actions">' + button('Atrás', 'wizard-prev', '', 'ghost') + '<button type="submit" class="primary-button">Registrar cierre EFSRT</button></div></section></form>' +
      '<section class="section"><div class="section-head"><h2>Cierres registrados</h2></div><div class="list">' +
      App.state.efsrt.slice().reverse().map(function (item) {
        return '<article class="card list-item"><div class="card-row between"><div><h3>' + esc(profileName(findProfile(item.profileId))) + '</h3><p class="muted">' + esc(companyName(item.empresaId)) + ' · ' + item.horas + ' h · ' + esc(Store.formatDate(item.fechaFin)) + '</p></div>' + statusBadge(item.resultado) + '</div>' +
          '<p class="hint">' + (item.bolsaSync.sincronizado ? 'Bolsa sincronizada: ' + esc(item.bolsaSync.accion) : 'Pendiente de cierre') + '</p></article>';
      }).join('') + '</div></section>';
    return page('Cierre de EFSRT', 'Evento C1 · el cierre da de alta o actualiza al egresado en la bolsa.', body);
  }

  function indicatorValue(item) {
    if (item.current === null || item.current === undefined) return '—';
    return item.meta.id === 'tiempo' ? item.current + ' días' : item.current + '%';
  }

  function viewTablero() {
    var indicators = Reports.computeIndicators(App.state);
    var statusLabels = { meta: 'En meta', atencion: 'Atención', 'sin-datos': 'Sin datos' };
    var cards = indicators.map(function (item) {
      return '<article class="card kpi"><div class="card-row between"><span class="kpi-title">' + esc(item.meta.title) + '</span>' + badge(statusLabels[item.status], item.status === 'meta' ? 'ok' : item.status === 'atencion' ? 'warn' : 'neutral') + '</div>' +
        '<strong class="kpi-value">' + esc(indicatorValue(item)) + '</strong><p class="muted">' + esc(item.meta.description) + '</p>' +
        '<div class="kpi-foot"><div><span>Fórmula</span><small>' + esc(item.meta.formula) + '</small></div>' +
        '<div><span>Base</span><small>' + esc(item.numerator) + ' / ' + esc(item.denominator) + '</small></div>' +
        '<div><span>AS-IS</span><small>' + esc(item.meta.asIs) + '</small></div>' +
        '<div><span>Meta TO-BE</span><small>' + esc(item.meta.target) + ' · ' + esc(item.meta.period) + '</small></div></div></article>';
    }).join('');
    var hired = App.state.applications.filter(function (app) { return app.estado === 'contratado'; }).length;
    var funnel = '<section class="card"><h2>Embudo de intermediación</h2><div class="funnel">' +
      [['Perfiles activos', App.state.profiles.filter(function (p) { return p.activoEnBolsa !== false; }).length],
        ['Postulaciones', App.state.applications.length],
        ['Seleccionados', App.state.applications.filter(function (app) { return app.estado === 'seleccionado' || app.estado === 'contratado'; }).length],
        ['Contrataciones', hired]].map(function (step) {
        return '<div><span>' + esc(step[0]) + '</span><strong>' + step[1] + '</strong></div>';
      }).join('') + '</div></section>';
    return page('Tablero de indicadores', 'M7 · cálculo en tiempo real con fórmula, situación AS-IS y meta TO-BE.',
      '<div class="grid two kpi-grid">' + cards + '</div>' + funnel);
  }

  function viewReportes() {
    var rows = Reports.buildConectaRows(App.state);
    var errors = rows.filter(function (row) { return row.errores.length; });
    var headers = Reports.conectaHeaders();
    var shortLabels = {
      codigo_modular: 'Código', dni_egresado: 'DNI', apellido_paterno: 'Paterno', apellido_materno: 'Materno',
      nombres: 'Nombres', programa_estudios: 'Programa', anio_egreso: 'Egreso', situacion_ocupacional: 'Situación',
      puesto_actual: 'Puesto', empresa: 'Empresa', cargo: 'Cargo', fecha_contratacion: 'Contratación',
      tipo_registro: 'Tipo', consentimiento_ley_29733: 'Consent.', fecha_actualizacion_perfil: 'Actualización'
    };
    var table = '<div class="table-wrap"><table><thead><tr>' + headers.filter(function (h) { return h !== 'institucion'; }).map(function (h) {
      return '<th>' + esc(shortLabels[h] || h) + '</th>';
    }).join('') + '</tr></thead><tbody>' + rows.slice(0, 8).map(function (row) {
      return '<tr>' + headers.filter(function (h) { return h !== 'institucion'; }).map(function (h) {
        return '<td>' + esc(row[h]) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
    var latest = App.state.conectaReports[App.state.conectaReports.length - 1];
    var body = '<section class="card action-panel"><div><h2>Exportación compatible con Conecta MINEDU</h2><p class="muted">' + rows.length + ' registros · ' + errors.length + ' observados · CSV con BOM UTF-8 y delimitador coma.</p>' +
      (latest ? '<p class="hint">Última exportación: ' + esc(latest.filename) + ' · ' + esc(Store.formatDateTime(latest.fecha)) + '</p>' : '') + '</div>' +
      button('Descargar CSV', 'export-csv', '', 'primary') + '</section>' +
      (errors.length ? '<section class="card"><h2>Registros observados</h2><ul class="reason-list">' + errors.map(function (row) {
        return '<li><strong>' + esc(row.dni_egresado) + '</strong>: ' + esc(row.errores.join('; ')) + '</li>';
      }).join('') + '</ul></section>' : '<p class="notice">Todos los registros cumplen las validaciones de Conecta.</p>') +
      '<section class="section"><div class="section-head"><h2>Vista previa</h2><span class="hint">Primeras 8 filas</span></div>' + table + '</section>';
    return page('Reporte Conecta MINEDU', 'Consolidado generado en tiempo real desde perfiles, postulaciones y contrataciones.', body);
  }

  function viewAdmin() {
    var weights = App.state.settings.weights;
    var settings = App.state.settings;
    var total = Object.keys(weights).reduce(function (sum, key) { return sum + Number(weights[key] || 0); }, 0);
    var body = '<form class="card" data-form="update-weights" novalidate><h2>Ponderaciones del algoritmo</h2><p class="muted">Distribución sugerida: 40 / 30 / 15 / 10 / 5. Puedes ajustarla siempre que la suma sea 100; al guardar se recalculan puntajes y ranking.</p>' +
      '<div class="form-grid">' + Object.keys(C.WEIGHTS).map(function (key) {
        return '<label class="field"><span>' + esc(C.WEIGHTS[key].label) + ' (sugerido ' + C.WEIGHTS[key].recommended + ')</span>' +
          '<input type="number" min="0" max="100" name="weight-' + key + '" value="' + weights[key] + '" data-action="weight-input"></label>';
      }).join('') + '</div><div class="weight-total">Total: <strong id="weight-total">' + total + '</strong> / 100</div>' +
      '<div class="card-actions"><button type="submit" class="primary-button">Guardar ponderaciones</button></div></form>' +
      '<form class="card" data-form="update-settings" novalidate><h2>Parámetros operativos</h2><div class="form-grid">' +
      '<label class="field"><span>Días para recordatorio</span><input type="number" min="1" name="reminderDays" value="' + settings.reminderDays + '"></label>' +
      '<label class="field"><span>Frecuencia de respaldo</span><select name="backupFrequency">' + ['diario', 'semanal', 'mensual'].map(function (f) { return '<option value="' + f + '"' + selected(f, settings.backupFrequency) + '>' + f + '</option>'; }).join('') + '</select></label>' +
      '<label class="check-field"><input type="checkbox" name="autoPublishEnabled"' + checked(settings.autoPublishEnabled) + '><span>Publicación automática de empresas verificadas</span></label>' +
      '<label class="check-field"><input type="checkbox" name="emailEnabled"' + checked(settings.emailEnabled) + '><span>Notificaciones simuladas habilitadas</span></label>' +
      '</div><div class="card-actions"><button type="submit" class="soft-button">Guardar parámetros</button></div></form>' +
      '<section class="card"><h2>Roles y protección de datos</h2><div class="role-summary">' + C.ROLES.map(function (item) {
        return '<div><strong>' + esc(item.short) + '</strong><span>' + esc(item.label) + '</span></div>';
      }).join('') + '</div><p class="hint">Consentimiento vigente: ' + esc(settings.consentVersion) + '. Acceso por roles y trazabilidad en bitácora.</p></section>';
    return page('Administración y seguridad', 'M8 · configuración del matching, parámetros y protección de datos.', body);
  }

  function viewBitacora() {
    var actions = Array.from(new Set(App.state.audit.map(function (item) { return item.accion; }))).sort();
    var list = App.state.audit.filter(function (item) { return !App.auditFilter || item.accion === App.auditFilter; }).slice(0, 60);
    var filter = '<div class="card filter-bar"><label class="field grow"><span>Acción</span><select data-action="filter-audit"><option value="">Todas las acciones</option>' +
      actions.map(function (action) { return '<option value="' + esc(action) + '"' + selected(action, App.auditFilter) + '>' + esc(action) + '</option>'; }).join('') + '</select></label></div>';
    var body = filter + (list.length ? '<div class="timeline">' + list.map(function (item) {
      return '<article class="timeline-item"><span class="dot" aria-hidden="true"></span><div><div class="card-row between"><strong>' + esc(item.accion) + '</strong><time>' + esc(Store.formatDateTime(item.fecha)) + '</time></div>' +
        '<p>' + esc(item.detalle) + '</p><small>' + esc(item.usuario || item.userId || 'sistema') + (item.entidad ? ' · ' + esc(item.entidad) : '') + '</small></div></article>';
    }).join('') + '</div>' : emptyState('Sin eventos para este filtro', 'Selecciona otra acción para consultar la trazabilidad.'));
    return page('Bitácora', 'Registro trazable de validaciones, postulaciones, cierres EFSRT, encuestas y colocaciones.', body);
  }

  function viewRespaldos() {
    var body = '<section class="card action-panel"><div><h2>Respaldos y seguridad</h2><p class="muted">El estado se guarda en el navegador. Descarga una copia JSON para resguardarlo o restaurar la demo.</p></div>' +
      '<div class="button-row">' + button('Crear respaldo', 'create-backup', '', 'soft') + button('Descargar JSON', 'export-json', '', 'primary') + button('Simular restauración', 'restore-backup', '', 'ghost') + '</div></section>' +
      '<section class="section"><div class="section-head"><h2>Historial de respaldos</h2></div><div class="list">' +
      App.state.backups.slice().reverse().map(function (backup) {
        return '<article class="card list-item"><div><h3>' + esc(backup.tipo) + '</h3><p class="muted">' + esc(Store.formatDateTime(backup.fecha)) + ' · ' + backup.registros + ' registros · ' + esc(backup.tamano) + '</p></div>' + statusBadge(backup.estado) + '</article>';
      }).join('') + '</div></section>' +
      '<section class="card danger-zone"><div><h2>Restaurar datos demo</h2><p class="muted">Borra los cambios locales y vuelve al estado semilla del IESTP.</p></div>' + button('Restaurar datos demo', 'reset-demo', '', 'ghost') + '</section>';
    return page('Respaldos', 'M8 · exportación JSON y trazabilidad de respaldos.', body);
  }

  function viewAcceso() {
    var companyForm = '<form class="card wizard" data-form="register-company" data-total-steps="2" novalidate><h2>Registro de empresa</h2>' +
      '<div class="wizard-progress"><span data-step-indicator="1" class="active">1. RUC y razón social</span><span data-step-indicator="2">2. Contacto</span></div>' +
      '<section class="wizard-step" data-step="1"><div class="form-grid">' +
      '<label class="field"><span>RUC *</span><input name="ruc" required maxlength="11" placeholder="11 dígitos"></label>' +
      '<label class="field"><span>Rubro *</span><select name="rubro" required>' + C.RUBROS.map(function (r) { return '<option value="' + r + '">' + esc(r) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field wide"><span>Razón social *</span><input name="razonSocial" required></label></div>' +
      '<div class="wizard-actions">' + button('Validar RUC y continuar', 'wizard-next', '', 'primary') + '</div></section>' +
      '<section class="wizard-step" data-step="2" hidden><div class="form-grid">' +
      '<label class="field wide"><span>Dirección *</span><input name="direccion" required></label>' +
      '<label class="field"><span>Distrito *</span><input name="distrito" required></label>' +
      '<label class="field"><span>Contacto *</span><input name="contactoNombre" required></label>' +
      '<label class="field"><span>Correo *</span><input type="email" name="email" required></label>' +
      '<label class="field"><span>Teléfono *</span><input name="telefono" required></label></div>' +
      '<p class="hint">Si el RUC es válido y los datos están completos, la empresa queda verificada. Si es dudosa, pasa a la bandeja del Servicio.</p>' +
      '<div class="wizard-actions">' + button('Atrás', 'wizard-prev', '', 'ghost') + '<button type="submit" class="primary-button">Registrar empresa</button></div></section></form>';

    var graduateForm = '<form class="card" data-form="register-graduate" novalidate><h2>Registro de egresado</h2><div class="form-grid">' +
      '<label class="field"><span>Nombres *</span><input name="nombres" required></label>' +
      '<label class="field"><span>Apellidos *</span><input name="apellidos" required></label>' +
      '<label class="field"><span>DNI *</span><input name="dni" required maxlength="8"></label>' +
      '<label class="field"><span>Correo *</span><input type="email" name="email" required></label>' +
      '<label class="field"><span>Programa *</span><select name="programa" required>' + C.PROGRAMS.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Distrito</span><input name="distrito" value="San Juan de Lurigancho"></label>' +
      '<label class="field wide"><span>Competencias (separadas por coma)</span><input name="competencias"></label>' +
      '<label class="check-field wide"><input type="checkbox" name="consentimiento"><span>Acepto el tratamiento de mis datos personales según la Ley N.º 29733.</span></label>' +
      '</div><div class="card-actions"><button type="submit" class="primary-button">Crear perfil único</button></div></form>';
    var body = '<div class="grid two">' + companyForm + graduateForm + '</div>' +
      '<section class="card"><h2>Acceso demo</h2><div class="role-grid compact">' + C.ROLES.map(function (item) {
        return '<button type="button" class="role-card' + (item.id === role() ? ' active' : '') + '" data-action="switch-role" data-role="' + item.id + '"><strong>' + esc(item.short) + '</strong><small>' + esc(item.label) + '</small></button>';
      }).join('') + '</div></section>';
    return page('Acceso y registro', 'Alta de empresa con validación de RUC y alta de egresado con consentimiento informado.', body);
  }

  function viewNotificaciones() {
    var list = myNotifications().slice().sort(function (a, b) { return new Date(b.fecha) - new Date(a.fecha); });
    var body = list.length ? '<div class="list">' + list.map(function (item) {
      return '<article class="card list-item ' + (item.leida ? '' : 'unread') + '"><div class="card-row between"><div><h3>' + esc(item.titulo) + '</h3><p>' + esc(item.mensaje) + '</p><small>' + esc(Store.formatDateTime(item.fecha)) + ' · ' + esc(item.tipo) + '</small></div>' +
        (item.leida ? badge('Leída', 'neutral') : button('Marcar leída', 'mark-read', 'data-id="' + item.id + '"', 'ghost')) + '</div></article>';
    }).join('') + '</div>' : emptyState('Sin notificaciones', 'Las novedades de vacantes, ranking y encuestas aparecerán aquí.');
    return page('Notificaciones', 'Avisos automáticos generados por el sistema de intermediación.', body);
  }

  function viewAccess() {
    var icons = {
      empresa: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="10" width="20" height="30" rx="2"/><path d="M10 40h28M20 17h3m-3 7h3m-3 7h3m5-14h3m-3 7h3m-3 7h3M20 40v-6h8v6"/></svg>',
      egresado: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19 24 10l18 9-18 9-18-9Z"/><path d="M14 23v8c0 2.5 4.5 5 10 5s10-2.5 10-5v-8"/><path d="M42 19v10"/></svg>',
      admin: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 6 39 12v11c0 9-6 15-15 19-9-4-15-10-15-19V12l15-6Z"/><path d="m18 24 4 4 8-9"/></svg>',
      direccion_calidad: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="10" width="24" height="30" rx="3"/><path d="M19 10V7h10v3M18 24l4 4 8-9M18 33h12"/></svg>'
    };
    var cards = C.ROLES.map(function (item) {
      return '<button type="button" class="access-card" data-action="enter-role" data-role="' + item.id + '">' +
        '<span class="access-icon" aria-hidden="true">' + (icons[item.id] || '') + '</span>' +
        '<span class="access-name">' + esc(item.label) + '</span></button>';
    }).join('');
    return '<section class="access-screen">' +
      '<header class="access-head"><img class="access-logo" src="./SEOANE-LOGO-JoseLuis.jpg" alt="" width="72" height="72">' +
      '<div><p class="eyebrow">IESTP “Manuel Seoane Corrales”</p><h1>Accesos a la Bolsa de Trabajo</h1></div></header>' +
      '<div class="access-grid">' + cards + '</div></section>';
  }

  var VIEWS = {
    inicio: viewHome,
    vacantes: viewVacantes,
    vacanteNueva: viewVacanteNueva,
    misVacantes: viewMisVacantes,
    ranking: viewRanking,
    perfil: viewPerfil,
    empresaPerfil: viewEmpresaPerfil,
    postulaciones: viewPostulaciones,
    encuestas: viewEncuestas,
    validacion: viewValidacion,
    efsrt: viewEfsrt,
    tablero: viewTablero,
    reportes: viewReportes,
    admin: viewAdmin,
    bitacora: viewBitacora,
    respaldos: viewRespaldos,
    acceso: viewAcceso,
    notificaciones: viewNotificaciones
  };

  function setStep(form, step) {
    var total = Number(form.dataset.totalSteps || 2);
    var target = Math.max(1, Math.min(total, step));
    Array.prototype.forEach.call(form.querySelectorAll('.wizard-step'), function (section) {
      section.hidden = Number(section.dataset.step) !== target;
    });
    Array.prototype.forEach.call(form.querySelectorAll('[data-step-indicator]'), function (indicator) {
      indicator.classList.toggle('active', Number(indicator.dataset.stepIndicator) === target);
    });
  }

  function validateForm(form) {
    var invalid = null;
    Array.prototype.forEach.call(form.querySelectorAll('[required]'), function (field) {
      if (invalid) return;
      var value = field.type === 'checkbox' ? field.checked : String(field.value || '').trim();
      if (!value) invalid = field;
    });
    if (invalid) {
      var step = invalid.closest('.wizard-step');
      if (step) setStep(form, Number(step.dataset.step));
      invalid.focus();
      toast('Completa los campos obligatorios antes de continuar.', 'warn');
      return false;
    }
    return true;
  }

  function value(form, name) {
    var field = form.elements[name];
    if (!field) return '';
    if (field instanceof global.HTMLInputElement && field.type === 'checkbox') return field.checked;
    return String(field.value || '').trim();
  }

  function splitList(text) {
    return String(text || '').split(',').map(function (item) { return item.trim(); }).filter(Boolean);
  }

  function go(view) {
    if (allowedViews().indexOf(view) < 0) view = defaultView();
    App.gate = false;
    if (location.hash === '#/' + view) {
      render();
      return;
    }
    location.hash = '#/' + view;
  }

  function viewFromHash() {
    var raw = String(location.hash || '').replace(/^#\/?/, '').split('/')[0];
    return allowedViews().indexOf(raw) >= 0 ? raw : defaultView();
  }

  function renderTabs() {
    var tabs = document.getElementById('tabs');
    if (!tabs) return;
    tabs.innerHTML = allowedViews().map(function (view) {
      return '<button type="button" class="tab' + (view === App.view ? ' active' : '') + '" data-action="go" data-view="' + view + '">' + esc(C.TAB_LABELS[view] || view) + '</button>';
    }).join('');
  }

  function render() {
    App.state = Store.state;
    var container = document.getElementById('view');
    var badgeEl = document.getElementById('notification-count');
    if (document.body && document.body.classList) document.body.classList.toggle('gate-active', App.gate);
    if (App.gate) {
      App.view = 'accesos';
      var tabsGate = document.getElementById('tabs');
      if (tabsGate) tabsGate.innerHTML = '';
      container.innerHTML = viewAccess();
      if (badgeEl) badgeEl.hidden = true;
      return;
    }
    App.view = viewFromHash();
    renderTabs();
    var renderer = VIEWS[App.view] || VIEWS.inicio;
    container.innerHTML = renderer();
    var count = myNotifications().filter(function (item) { return !item.leida; }).length;
    if (badgeEl) {
      badgeEl.textContent = count;
      badgeEl.hidden = count === 0;
    }
  }

  function toast(message, tone) {
    var region = document.getElementById('toast-region');
    var node = document.createElement('div');
    node.className = 'toast toast-' + (tone || 'ok');
    node.textContent = message;
    region.appendChild(node);
    global.setTimeout(function () { node.classList.add('leaving'); }, 3600);
    global.setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 4100);
  }

  function commit(message, tone) {
    Store.save();
    render();
    if (message) toast(message, tone);
  }

  function notifyCompany(company, title, message, type) {
    if (!company) return;
    var user = App.state.users.find(function (item) { return item.companyId === company.id; });
    if (user) Store.notify({ userId: user.id }, title, message, type || 'ranking');
  }

  function notifyGraduates(vacancy) {
    var matches = Matching.rankProfiles(vacancy, App.state.profiles, App.state.settings.weights).slice(0, 10);
    matches.forEach(function (item) {
      Store.notify({ profileId: item.profile.id }, 'Nueva vacante afín',
        'Se publicó “' + vacancy.cargo + '” con ' + item.match.score + '% de compatibilidad con tu perfil.', 'vacante');
    });
    return matches.length;
  }

  function switchRole(roleId, fromGate) {
    if (!C.TABS[roleId]) return;
    Store.setRole(roleId);
    Store.log(AUDIT.ROLE_SWITCH, (fromGate ? 'Acceso demo como ' : 'Cambio de perfil demo a ') + Store.roleConfig(roleId).label);
    Store.save();
    App.gate = false;
    App.view = defaultView();
    location.hash = '#/' + App.view;
    render();
    toast((fromGate ? 'Ingresaste como ' : 'Ahora estás viendo el sistema como ') + Store.roleConfig(roleId).short.toLowerCase() + '.');
  }

  function showAccess() {
    App.gate = true;
    App.view = 'accesos';
    location.hash = '#/accesos';
    render();
    if (global.scrollTo) global.scrollTo(0, 0);
  }

  function publishVacancy(form) {
    var company = isAdmin() ? findCompany(value(form, 'companyId')) : Store.company();
    if (!company) return toast('Selecciona una empresa empleadora.', 'warn');
    var closeDate = value(form, 'fechaCierre');
    if (!closeDate || new Date(closeDate + 'T23:59:59').getTime() < Date.now()) return toast('La fecha de cierre debe ser futura.', 'warn');
    var auto = company.status === 'verificada' && !value(form, 'marcarRevision') && App.state.settings.autoPublishEnabled;
    var publishedAt = auto ? Store.isoNow() : null;
    var program = C.PROGRAMS.find(function (p) { return p.id === value(form, 'programa'); });
    var vacancy = {
      id: Store.uid('vac'),
      companyId: company.id,
      cargo: value(form, 'cargo'),
      tipo: value(form, 'tipo'),
      programa: value(form, 'programa'),
      competencias: splitList(value(form, 'competencias')),
      turno: value(form, 'turno'),
      condiciones: value(form, 'condiciones'),
      descripcion: value(form, 'descripcion') || (program ? 'Se requiere personal con formación técnica en ' + program.name + '.' : ''),
      distrito: value(form, 'distrito'),
      salario: value(form, 'salario') || 'A convenir',
      fechaPublicacion: publishedAt,
      fechaCierre: new Date(closeDate + 'T23:59:59').toISOString(),
      estado: auto ? 'publicada' : 'pendiente',
      publicada: auto,
      verificado: auto,
      diffusionCount: 0,
      reabierta: false,
      createdAt: Store.isoNow(),
      history: [Store.makeEvent(AUDIT.VACANCY_CREATE, 'Vacante creada en formulario estructurado')]
    };
    App.state.vacancies.push(vacancy);
    if (auto) {
      vacancy.history.push(Store.makeEvent(AUDIT.VACANCY_PUBLISH, 'Publicación automática y notificación a perfiles afines'));
      var notified = notifyGraduates(vacancy);
      Store.log(AUDIT.VACANCY_PUBLISH, 'Vacante publicada · ' + notified + ' perfiles afines notificados', { entidad: 'vacante', entidadId: vacancy.id });
      commit('Vacante publicada. Se enviaron ' + notified + ' notificaciones a perfiles afines.');
    } else {
      vacancy.observaciones = 'Vacante enviada a validación por empresa no verificada o revisión solicitada.';
      vacancy.history.push(Store.makeEvent(AUDIT.VACANCY_REVIEW, 'Vacante enviada a bandeja de validación por excepción'));
      Store.log(AUDIT.VACANCY_REVIEW, 'Vacante pendiente de validación del Servicio', { entidad: 'vacante', entidadId: vacancy.id });
      Store.notify({ userId: 'usr-admin' }, 'Vacante en validación', 'La vacante “' + vacancy.cargo + '” requiere revisión del Servicio.', 'validacion');
      commit('Vacante enviada a la bandeja de validación.', 'warn');
    }
  }

  function apply(id) {
    var vacancy = findVacancy(id);
    var profile = Store.profile();
    if (!vacancy || !profile) return toast('No se pudo identificar la vacante o el perfil.', 'warn');
    if (vacancy.estado !== 'publicada') return toast('Esta vacante no admite postulaciones.', 'warn');
    if (!profile.consentimiento.aceptado) return toast('Debes aceptar el consentimiento Ley N.º 29733.', 'warn');
    var duplicate = App.state.applications.some(function (app) { return app.vacancyId === id && app.profileId === profile.id; });
    if (duplicate) return toast('Ya postulaste a esta vacante.', 'warn');
    var match = Matching.calculateMatch(profile, vacancy, App.state.settings.weights);
    if (!match.eligible) return toast('El programa de estudios es obligatorio para postular.', 'warn');
    var application = {
      id: Store.uid('app'),
      vacancyId: vacancy.id,
      profileId: profile.id,
      profileNombre: profileName(profile),
      fecha: Store.isoNow(),
      score: match.score,
      scoreDetail: match.detail,
      estado: 'enviada',
      fechaContratacion: null,
      ranking: 0,
      history: [Store.makeEvent(AUDIT.MATCH_SEND, 'Postulación con perfil único · puntaje ' + match.score + '/100')]
    };
    App.state.applications.push(application);
    Store.recalculateRankings();
    notifyCompany(findCompany(vacancy.companyId), 'Nuevo candidato en el ranking', profileName(profile) + ' postuló con ' + match.score + '/100 a “' + vacancy.cargo + '”.');
    Store.log(AUDIT.MATCH_SEND, 'Ranking enviado directamente a la empresa sin intermediación', { entidad: 'postulacion', entidadId: application.id });
    commit('Postulación enviada. Tu compatibilidad es ' + match.score + '/100.');
  }

  function amplify(id) {
    var vacancy = findVacancy(id);
    if (!vacancy) return;
    vacancy.fechaCierre = Store.addDays(vacancy.fechaCierre, 10);
    vacancy.diffusionCount += 1;
    var notified = notifyGraduates(vacancy);
    vacancy.history.push(Store.makeEvent(AUDIT.VACANCY_DIFFUSION, 'Difusión ampliada 10 días · ' + notified + ' perfiles notificados'));
    Store.log(AUDIT.VACANCY_DIFFUSION, 'Difusión ampliada por ausencia de match', { entidad: 'vacante', entidadId: vacancy.id });
    commit('Difusión ampliada 10 días. ' + notified + ' perfiles notificados.');
  }

  function reopen(id) {
    var vacancy = findVacancy(id);
    if (!vacancy) return;
    vacancy.estado = 'publicada';
    vacancy.publicada = true;
    vacancy.fechaPublicacion = Store.isoNow();
    vacancy.fechaCierre = Store.isoFromNow(20);
    vacancy.reabierta = true;
    vacancy.history.push(Store.makeEvent(AUDIT.VACANCY_REOPEN, 'Vacante reabierta tras no concretar contratación'));
    var notified = notifyGraduates(vacancy);
    Store.log(AUDIT.VACANCY_REOPEN, 'Vacante reabierta · ' + notified + ' candidatos notificados', { entidad: 'vacante', entidadId: vacancy.id });
    commit('Vacante reabierta por 20 días y candidatos notificados.');
  }

  function decide(id, decision) {
    var application = App.state.applications.find(function (app) { return app.id === id; });
    if (!application) return;
    var vacancy = findVacancy(application.vacancyId);
    var profile = findProfile(application.profileId);
    var actionMap = {
      revisada: AUDIT.VACANCY_REVIEW,
      seleccionar: AUDIT.MATCH_SELECT,
      contratar: AUDIT.HIRE,
      no_contratar: AUDIT.NO_HIRE
    };
    application.estado = decision === 'seleccionar' ? 'seleccionado' : decision;
    application.history.push(Store.makeEvent(actionMap[decision], 'La empresa registró: ' + statusLabel(application.estado)));
    if (decision === 'contratar') {
      application.fechaContratacion = Store.isoNow();
      if (vacancy) {
        vacancy.estado = 'cerrada';
        vacancy.fechaCierre = Store.isoNow();
        vacancy.history.push(Store.makeEvent(AUDIT.HIRE, 'Contratación registrada · vacante cerrada'));
      }
      if (profile) {
        profile.situacionLaboral = 'Empleado';
        profile.updatedAt = Store.isoNow();
      }
      if (profile) Store.notify({ profileId: profile.id }, 'Contratación registrada', 'La empresa registró tu contratación en “' + (vacancy ? vacancy.cargo : 'la vacante') + '”.', 'colocacion');
    }
    Store.log(actionMap[decision], 'Resultado de selección registrado: ' + statusLabel(application.estado), { entidad: 'postulacion', entidadId: application.id });
    commit('Resultado registrado: ' + statusLabel(application.estado) + '.', decision === 'no_contratar' ? 'warn' : 'ok');
  }

  function review(kind, id, decision) {
    var obsInput = document.querySelector('[data-obs="' + kind + ':' + id + '"]');
    var observaciones = obsInput ? obsInput.value.trim() : '';
    if (decision === 'reject' && !observaciones) return toast('La observación es obligatoria para rechazar.', 'warn');
    if (kind === 'company') {
      var company = findCompany(id);
      if (!company) return;
      company.status = decision === 'approve' ? 'verificada' : 'rechazada';
      company.observaciones = observaciones;
      company.verification.reviewedAt = Store.isoNow();
      company.verification.reviewedBy = (Store.user() || {}).id || 'sistema';
      company.history.push(Store.makeEvent(decision === 'approve' ? AUDIT.COMPANY_VERIFY : AUDIT.COMPANY_REJECT, observaciones || 'Revisión manual del Servicio'));
      App.state.vacancies.filter(function (v) { return v.companyId === id && (v.estado === 'pendiente' || v.estado === 'dudosa'); }).forEach(function (v) {
        if (decision === 'approve') {
          v.estado = 'publicada';
          v.publicada = true;
          v.verificado = true;
          v.fechaPublicacion = Store.isoNow();
          v.history.push(Store.makeEvent(AUDIT.VACANCY_PUBLISH, 'Vacante publicada tras aprobación de empresa'));
          notifyGraduates(v);
        } else {
          v.estado = 'rechazada';
          v.publicada = false;
          v.history.push(Store.makeEvent(AUDIT.VACANCY_REJECT, 'Flujo finalizado por rechazo de empresa'));
        }
      });
      notifyCompany(company, decision === 'approve' ? 'Empresa verificada' : 'Registro rechazado',
        decision === 'approve' ? 'Tu empresa fue verificada y tus vacantes pendientes ya están publicadas.' : 'Tu registro fue rechazado. ' + observaciones,
        'validacion');
      Store.log(decision === 'approve' ? AUDIT.COMPANY_VERIFY : AUDIT.COMPANY_REJECT, 'Revisión por excepción de empresa ' + company.ruc, { entidad: 'empresa', entidadId: id });
    } else {
      var vacancy = findVacancy(id);
      if (!vacancy) return;
      vacancy.estado = decision === 'approve' ? 'publicada' : 'rechazada';
      vacancy.verificado = decision === 'approve';
      vacancy.publicada = decision === 'approve';
      vacancy.observaciones = observaciones;
      if (decision === 'approve') {
        vacancy.fechaPublicacion = Store.isoNow();
        notifyGraduates(vacancy);
      }
      vacancy.history.push(Store.makeEvent(decision === 'approve' ? AUDIT.VACANCY_PUBLISH : AUDIT.VACANCY_REJECT, observaciones || 'Revisión manual del Servicio'));
      notifyCompany(findCompany(vacancy.companyId), decision === 'approve' ? 'Vacante publicada' : 'Vacante rechazada',
        '“' + vacancy.cargo + '”: ' + (decision === 'approve' ? 'publicada automáticamente.' : observaciones), 'validacion');
      Store.log(decision === 'approve' ? AUDIT.VACANCY_PUBLISH : AUDIT.VACANCY_REJECT, 'Revisión por excepción de vacante', { entidad: 'vacante', entidadId: id });
    }
    commit(decision === 'approve' ? 'Caso aprobado y publicado.' : 'Caso rechazado y flujo cerrado.', decision === 'approve' ? 'ok' : 'warn');
  }

  function updateProfile(form) {
    var profile = findProfile(value(form, 'profileId'));
    if (!profile) return;
    var dni = value(form, 'dni');
    if (!/^\d{8}$/.test(dni)) return toast('El DNI debe tener 8 dígitos.', 'warn');
    var consent = Boolean(value(form, 'consentimiento'));
    profile.nombres = value(form, 'nombres');
    profile.apellidos = value(form, 'apellidos');
    profile.dni = dni;
    profile.email = value(form, 'email');
    profile.telefono = value(form, 'telefono');
    profile.distrito = value(form, 'distrito');
    profile.programa = value(form, 'programa');
    profile.anioEgreso = Number(value(form, 'anioEgreso')) || profile.anioEgreso;
    profile.competencias = splitList(value(form, 'competencias'));
    profile.situacionLaboral = value(form, 'situacionLaboral');
    profile.disponibilidad = Array.prototype.slice.call(form.querySelectorAll('input[name="disponibilidad"]:checked')).map(function (input) { return input.value; });
    profile.experiencia = String(value(form, 'experiencia') || '').split('\n').map(function (line) {
      var parts = line.split('|').map(function (part) { return part.trim(); });
      return parts.length >= 2 ? { cargo: parts[0], empresa: parts[1], descripcion: parts[2] || '', rubro: parts[2] || '', fecha: Store.isoNow() } : null;
    }).filter(Boolean);
    if (consent) {
      if (!profile.consentimiento.aceptado) Store.log(AUDIT.CONSENT, 'Consentimiento informado Ley N.º 29733 aceptado', { entidad: 'perfil', entidadId: profile.id });
      profile.consentimiento = { aceptado: true, fecha: profile.consentimiento.fecha || Store.isoNow(), version: C.CONSENT_VERSION };
    } else {
      profile.consentimiento = Object.assign({}, profile.consentimiento, { aceptado: false, fechaRevocacion: Store.isoNow() });
    }
    profile.updatedAt = Store.isoNow();
    profile.history.push(Store.makeEvent(AUDIT.PROFILE_UPDATE, 'Perfil único actualizado por el titular'));
    Store.log(AUDIT.PROFILE_UPDATE, 'Actualización de perfil único · ' + profileName(profile), { entidad: 'perfil', entidadId: profile.id });
    commit('Perfil actualizado y disponible para el matching.');
  }

  function closeEfsrt(form) {
    var company = findCompany(value(form, 'empresaId'));
    if (!company) return;
    var profileId = value(form, 'profileId');
    var existing = profileId ? findProfile(profileId) : null;
    var created = false;
    if (!existing) {
      var dni = value(form, 'dni');
      if (!/^\d{8}$/.test(dni) || !value(form, 'nombres') || !value(form, 'apellidos') || !value(form, 'programa')) {
        return toast('Para un alta nueva completa nombres, apellidos, DNI y programa.', 'warn');
      }
      existing = {
        id: Store.uid('per'),
        userId: null,
        nombres: value(form, 'nombres'),
        apellidos: value(form, 'apellidos'),
        dni: dni,
        email: '',
        telefono: '',
        direccion: '',
        distrito: company.distrito,
        programa: value(form, 'programa'),
        anioEgreso: new Date().getFullYear(),
        competencias: [],
        experiencia: [],
        efsrt: [],
        situacionLaboral: 'En prácticas / EFSRT',
        disponibilidad: ['Mañana'],
        consentimiento: { aceptado: false, fecha: null, version: C.CONSENT_VERSION, pendiente: true },
        updatedAt: Store.isoNow(),
        activoEnBolsa: true,
        fuente: 'sincronización EFSRT',
        history: []
      };
      App.state.profiles.push(existing);
      created = true;
    }
    var result = value(form, 'resultado');
    var fechaFin = value(form, 'fechaFin') ? new Date(value(form, 'fechaFin') + 'T23:59:59').toISOString() : Store.isoNow();
    existing.efsrt.push({
      cargo: 'EFSRT',
      empresa: company.razonSocial,
      resultado: result,
      fecha: fechaFin,
      rubro: company.rubro,
      horas: Number(value(form, 'horas')) || 0
    });
    existing.fuente = 'sincronización EFSRT';
    existing.activoEnBolsa = true;
    existing.situacionLaboral = result === 'aprobado' ? 'Buscando empleo' : 'En prácticas / EFSRT';
    existing.updatedAt = Store.isoNow();
    existing.history.push(Store.makeEvent(AUDIT.EFSRT_CLOSE, 'Cierre de EFSRT registrado con resultado ' + result));
    App.state.efsrt.push({
      id: Store.uid('efi'),
      profileId: existing.id,
      empresaId: company.id,
      fechaInicio: Store.isoFromNow(-120),
      fechaFin: fechaFin,
      resultado: result,
      horas: Number(value(form, 'horas')) || 0,
      supervisor: value(form, 'supervisor'),
      cerrada: true,
      cerradaAt: Store.isoNow(),
      bolsaSync: { sincronizado: true, fecha: Store.isoNow(), accion: created ? 'alta' : 'actualización' }
    });
    Store.log(AUDIT.EFSRT_CLOSE, 'Cierre de EFSRT de ' + profileName(existing) + ' · ' + result, { entidad: 'efsrt', entidadId: existing.id });
    Store.log(AUDIT.EFSRT_SYNC, 'Bolsa actualizada automáticamente (' + (created ? 'alta' : 'actualización') + ')', { entidad: 'perfil', entidadId: existing.id });
    if (created) Store.notify({ userId: 'usr-admin' }, 'Alta desde EFSRT', 'El egresado ' + profileName(existing) + ' requiere completar su consentimiento Ley N.º 29733.', 'privacidad');
    commit('Cierre EFSRT registrado: perfil ' + (created ? 'dado de alta' : 'actualizado') + ' en la bolsa.');
  }

  function answerSurvey(form) {
    var survey = App.state.surveys.find(function (item) { return item.id === value(form, 'surveyId'); });
    if (!survey) return;
    var respuesta = {
      situacionOcupacional: value(form, 'situacionOcupacional'),
      puesto: value(form, 'puesto'),
      pertinencia: Number(value(form, 'pertinencia')) || 3,
      comentarios: value(form, 'comentarios'),
      fecha: Store.isoNow()
    };
    survey.estado = 'respondida';
    survey.respuesta = respuesta;
    var profile = findProfile(survey.profileId);
    if (profile) {
      profile.situacionLaboral = respuesta.situacionOcupacional;
      profile.updatedAt = Store.isoNow();
    }
    Store.log(AUDIT.SURVEY_ANSWER, 'Encuesta de seguimiento respondida · pertinencia ' + respuesta.pertinencia + '/5', { entidad: 'encuesta', entidadId: survey.id });
    commit('Respuesta registrada. Gracias por actualizar tu situación ocupacional.');
  }

  function sendSurveys() {
    var count = 0;
    App.state.profiles.filter(function (profile) { return profile.consentimiento.aceptado; }).forEach(function (profile) {
      var recent = App.state.surveys.some(function (survey) {
        return survey.profileId === profile.id && Date.now() - new Date(survey.fechaEnvio).getTime() < 90 * 86400000;
      });
      if (recent) return;
      App.state.surveys.push({
        id: Store.uid('sur'),
        profileId: profile.id,
        tipo: 'seguimiento ocupacional',
        fechaEnvio: Store.isoNow(),
        fechaRecordatorio: null,
        estado: 'pendiente',
        respuesta: null
      });
      Store.notify({ profileId: profile.id }, 'Encuesta de seguimiento', 'Tienes una encuesta ocupacional pendiente de respuesta.', 'encuesta');
      count += 1;
    });
    Store.log(AUDIT.SURVEY_SEND, 'Envío automático de ' + count + ' encuestas de seguimiento');
    commit(count ? 'Se enviaron ' + count + ' encuestas.' : 'No hay egresados nuevos para convocar.', count ? 'ok' : 'warn');
  }

  function sendReminders() {
    var limit = App.state.settings.reminderDays || 7;
    var count = 0;
    App.state.surveys.filter(function (survey) {
      return survey.estado === 'pendiente' && Date.now() - new Date(survey.fechaEnvio).getTime() >= limit * 86400000;
    }).forEach(function (survey) {
      survey.fechaRecordatorio = Store.isoNow();
      Store.notify({ profileId: survey.profileId }, 'Recordatorio de encuesta', 'Recordamos tu encuesta de seguimiento ocupacional pendiente.', 'encuesta');
      count += 1;
    });
    Store.log(AUDIT.SURVEY_REMIND, 'Recordatorios enviados a ' + count + ' egresados');
    commit(count ? 'Se enviaron ' + count + ' recordatorios.' : 'No hay encuestas pendientes de recordatorio.', count ? 'ok' : 'warn');
  }

  function updateWeights(form) {
    var raw = {};
    Object.keys(C.WEIGHTS).forEach(function (key) { raw[key] = value(form, 'weight-' + key); });
    var weights = Matching.sanitizeWeights(raw);
    var total = Matching.weightsTotal(weights);
    if (total !== 100) return toast('La suma de ponderaciones debe ser 100 (actual: ' + total + ').', 'warn');
    App.state.settings.weights = weights;
    Store.recalculateScores();
    Store.log(AUDIT.WEIGHTS_UPDATE, 'Ponderaciones actualizadas y ranking recalculado');
    commit('Ponderaciones guardadas. Puntajes y ranking recalculados.');
  }

  function updateSettings(form) {
    var settings = App.state.settings;
    settings.reminderDays = Math.max(1, Number(value(form, 'reminderDays')) || 7);
    settings.backupFrequency = value(form, 'backupFrequency') || 'diario';
    settings.autoPublishEnabled = Boolean(value(form, 'autoPublishEnabled'));
    settings.emailEnabled = Boolean(value(form, 'emailEnabled'));
    Store.log('configuracion.actualizacion', 'Parámetros operativos actualizados');
    commit('Parámetros operativos guardados.');
  }

  function registerCompany(form) {
    var ruc = value(form, 'ruc');
    var missing = C.VALIDATION_RULES.minCompanyFields.filter(function (field) { return !value(form, field); });
    var labels = { razonSocial: 'razón social', rubro: 'rubro', direccion: 'dirección', distrito: 'distrito', contactoNombre: 'contacto', email: 'correo', telefono: 'teléfono' };
    var validation = Matching.validateRuc(ruc, { missingFields: missing.map(function (field) { return labels[field] || field; }) });
    if (App.state.companies.some(function (company) { return company.ruc === validation.ruc; })) return toast('El RUC ya está registrado.', 'warn');
    var status = validation.valid ? 'verificada' : 'dudosa';
    var company = {
      id: Store.uid('emp'),
      ruc: validation.ruc,
      razonSocial: value(form, 'razonSocial'),
      rubro: value(form, 'rubro'),
      direccion: value(form, 'direccion'),
      distrito: value(form, 'distrito'),
      contactoNombre: value(form, 'contactoNombre'),
      email: value(form, 'email'),
      telefono: value(form, 'telefono'),
      status: status,
      verification: {
        checkedAt: validation.checkedAt,
        valid: validation.valid,
        reasons: validation.reasons,
        method: 'Módulo 11 SUNAT + reglas de integridad'
      },
      createdAt: Store.isoNow(),
      observaciones: validation.reasons.join(' '),
      history: [Store.makeEvent(AUDIT.COMPANY_CREATE, 'Alta de empresa con validación automática de RUC')]
    };
    App.state.companies.push(company);
    App.state.users.push({
      id: Store.uid('usr'),
      username: 'empresa' + (App.state.companies.length + 1),
      role: 'empresa',
      nombre: company.contactoNombre,
      profileId: null,
      companyId: company.id,
      activo: true
    });
    Store.log(AUDIT.COMPANY_CREATE, 'Empresa registrada · RUC ' + company.ruc + ' · ' + status, { entidad: 'empresa', entidadId: company.id });
    if (!validation.valid) {
      Store.notify({ userId: 'usr-admin' }, 'Empresa dudosa en validación', 'La empresa ' + company.razonSocial + ' requiere revisión por excepción.', 'validacion');
      commit('Empresa registrada como dudosa: ' + validation.reasons[0], 'warn');
    } else {
      commit('RUC validado y empresa publicada directamente.');
    }
  }

  function registerGraduate(form) {
    var dni = value(form, 'dni');
    if (!/^\d{8}$/.test(dni)) return toast('El DNI debe tener 8 dígitos.', 'warn');
    if (!value(form, 'consentimiento')) return toast('El consentimiento informado Ley N.º 29733 es obligatorio.', 'warn');
    if (App.state.profiles.some(function (profile) { return profile.dni === dni; })) return toast('Ya existe un perfil con ese DNI.', 'warn');
    var profile = {
      id: Store.uid('per'),
      userId: null,
      nombres: value(form, 'nombres'),
      apellidos: value(form, 'apellidos'),
      dni: dni,
      email: value(form, 'email'),
      telefono: '',
      direccion: '',
      distrito: value(form, 'distrito') || 'San Juan de Lurigancho',
      programa: value(form, 'programa'),
      anioEgreso: new Date().getFullYear(),
      competencias: splitList(value(form, 'competencias')),
      experiencia: [],
      efsrt: [],
      situacionLaboral: 'Buscando empleo',
      disponibilidad: ['Mañana'],
      consentimiento: { aceptado: true, fecha: Store.isoNow(), version: C.CONSENT_VERSION },
      updatedAt: Store.isoNow(),
      activoEnBolsa: true,
      fuente: 'registro manual',
      history: [Store.makeEvent(AUDIT.PROFILE_UPDATE, 'Alta de perfil único con consentimiento informado')]
    };
    App.state.profiles.push(profile);
    App.state.users.push({
      id: Store.uid('usr'),
      username: 'egresado' + (App.state.profiles.length + 1),
      role: 'egresado',
      nombre: profileName(profile),
      profileId: profile.id,
      companyId: null,
      activo: true
    });
    Store.log(AUDIT.CONSENT, 'Consentimiento Ley N.º 29733 registrado para ' + profileName(profile), { entidad: 'perfil', entidadId: profile.id });
    commit('Perfil único creado con consentimiento vigente.');
  }

  function createBackup() {
    var content = JSON.stringify(App.state);
    App.state.backups.push({
      id: Store.uid('bak'),
      fecha: Store.isoNow(),
      tipo: 'manual',
      registros: App.state.profiles.length,
      estado: 'completado',
      tamano: Math.max(1, Math.round(content.length / 1024)) + ' KB'
    });
    Store.log(AUDIT.BACKUP_CREATE, 'Respaldo manual creado y validado');
    commit('Respaldo creado correctamente.');
  }

  function restoreBackup() {
    Store.log(AUDIT.BACKUP_RESTORE, 'Simulación de restauración sin modificar datos');
    commit('Restauración simulada: el estado se conservó sin cambios.', 'warn');
  }

  function resetDemo() {
    if (!global.confirm('¿Restaurar los datos demo? Se perderán los cambios realizados en este navegador.')) return;
    Store.reset();
    App.filters = { programa: '', tipo: '', turno: '', q: '' };
    App.rankingVacancy = '';
    App.validationTab = 'empresas';
    App.auditFilter = '';
    Store.log(AUDIT.RESET, 'Datos demo restaurados');
    Store.save();
    go(defaultView());
    render();
    toast('Datos demo restaurados.');
  }

  function handleSubmit(event) {
    var form = event.target.closest('form[data-form]');
    if (!form) return;
    event.preventDefault();
    if (!validateForm(form)) return;
    var type = form.dataset.form;
    if (type === 'filters') {
      App.filters = {
        programa: value(form, 'programa'),
        tipo: value(form, 'tipo'),
        turno: value(form, 'turno'),
        q: value(form, 'q')
      };
      render();
    } else if (type === 'new-vacancy') publishVacancy(form);
    else if (type === 'update-profile') updateProfile(form);
    else if (type === 'close-efsrt') closeEfsrt(form);
    else if (type === 'answer-survey') answerSurvey(form);
    else if (type === 'update-weights') updateWeights(form);
    else if (type === 'update-settings') updateSettings(form);
    else if (type === 'register-company') registerCompany(form);
    else if (type === 'register-graduate') registerGraduate(form);
  }

  function handleClick(event) {
    var element = event.target.closest('[data-action]');
    if (!element) return;
    var action = element.dataset.action;
    var id = element.dataset.id;
    if (action === 'go') return go(element.dataset.view);
    if (action === 'go-notifications') return go('notificaciones');
    if (action === 'show-access') return showAccess();
    if (action === 'enter-role') return switchRole(element.dataset.role, true);
    if (action === 'switch-role') return switchRole(element.dataset.role);
    if (action === 'reset-demo') return resetDemo();
    if (action === 'wizard-next') {
      var wizardForm = element.closest('form');
      var wizardStep = element.closest('.wizard-step');
      if (wizardForm && wizardForm.dataset.form === 'register-company' && wizardStep && Number(wizardStep.dataset.step) === 1) {
        var rucCheck = Matching.validateRuc(value(wizardForm, 'ruc'));
        toast(rucCheck.valid
          ? 'RUC válido: la empresa se publicará directamente.'
          : 'RUC observado: ' + rucCheck.reasons[0] + ' Se enviará a validación.', rucCheck.valid ? 'ok' : 'warn');
      }
      return setStep(wizardForm, Number(wizardStep.dataset.step) + 1);
    }
    if (action === 'wizard-prev') return setStep(element.closest('form'), Number(element.closest('.wizard-step').dataset.step) - 1);
    if (action === 'apply') return apply(id);
    if (action === 'amplify') return amplify(id);
    if (action === 'reopen') return reopen(id);
    if (action === 'decide') return decide(id, element.dataset.decision);
    if (action === 'review') return review(element.dataset.kind, id, element.dataset.decision);
    if (action === 'validation-tab') {
      App.validationTab = element.dataset.tab;
      return render();
    }
    if (action === 'go-ranking') {
      App.rankingVacancy = id;
      return go('ranking');
    }
    if (action === 'send-surveys') return sendSurveys();
    if (action === 'send-reminders') return sendReminders();
    if (action === 'export-csv') {
      Reports.exportConecta();
      return commit('CSV de Conecta MINEDU descargado.');
    }
    if (action === 'export-json') {
      Store.exportJson();
      return commit('Respaldo JSON descargado.');
    }
    if (action === 'create-backup') return createBackup();
    if (action === 'restore-backup') return restoreBackup();
    if (action === 'mark-read') {
      var notification = App.state.notifications.find(function (item) { return item.id === id; });
      if (notification) notification.leida = true;
      return commit();
    }
  }

  function handleChange(event) {
    var element = event.target;
    var action = element.dataset.action;
    if (action === 'change-ranking') {
      App.rankingVacancy = element.value;
      render();
    } else if (action === 'filter-audit') {
      App.auditFilter = element.value;
      render();
    }
  }

  function handleInput(event) {
    if (event.target.dataset.action !== 'weight-input') return;
    var form = event.target.closest('form');
    var total = Object.keys(C.WEIGHTS).reduce(function (sum, key) {
      var field = form.elements['weight-' + key];
      return sum + (Number(field && field.value) || 0);
    }, 0);
    var display = document.getElementById('weight-total');
    if (display) display.textContent = total;
  }

  function init() {
    App.state = Store.init();
    App.role = role();
    App.gate = true;
    App.view = 'accesos';
    if (location.hash !== '#/accesos') location.hash = '#/accesos';
    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('change', handleChange);
    document.addEventListener('input', handleInput);
    global.addEventListener('hashchange', render);
    render();
  }

  App.render = render;
  App.go = go;
  App.showAccess = showAccess;
  NS.App = App;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
