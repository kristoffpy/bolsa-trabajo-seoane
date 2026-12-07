(function (global) {
  'use strict';

  var NS = global.BolsaTOBE || (global.BolsaTOBE = {});
  var C = NS.constants || {};
  var Store = NS.Store;
  var Matching = NS.Matching;
  var Reports = NS.Reports;

  var App = {
    gate: true,
    view: 'accesos',
    role: '',
    loginRole: null,
    rankingVacancy: null,
    vacancyProgram: '',
    highlightVacancy: null,
    notificationFilter: 'todo',
    panelTab: 'postulaciones',
    selectedApplication: null,
    validation: null
  };

  var tabsEl = null;
  var viewEl = null;
  var toastEl = null;

  function esc(value) {
    return Store.esc(value);
  }

  function allowedViews() {
    return C.TABS[Store.getRole()] || C.TABS.estudiante;
  }

  function defaultView() {
    return Store.roleConfig(Store.getRole()).view;
  }

  function currentProfile() {
    return Store.profile();
  }

  function currentCompany() {
    return Store.company();
  }

  function findVacancy(id) {
    return Store.state.vacancies.find(function (item) { return item.id === id; }) || null;
  }

  function findCompany(id) {
    return Store.state.companies.find(function (item) { return item.id === id; }) || null;
  }

  function findApplication(id) {
    return Store.state.applications.find(function (item) { return item.id === id; }) || null;
  }

  function findProfile(id) {
    return Store.state.profiles.find(function (item) { return item.id === id; }) || null;
  }

  function scopedNotifications() {
    var user = Store.user() || {};
    var profile = currentProfile() || {};
    return Store.state.notifications.filter(function (item) {
      return item.userId === user.id || (profile.id && item.profileId === profile.id);
    });
  }

  function unreadNotificationCount() {
    return scopedNotifications().filter(function (item) { return !item.leida; }).length;
  }

  function splitList(value) {
    return String(value || '').split(',').map(function (item) { return item.trim(); }).filter(Boolean);
  }

  function normalizeSalary(value) {
    var text = String(value || '').replace(/^\s*S\/\s*/i, '').trim();
    return 'S/ ' + text;
  }

  function statusMeta(estado) {
    var labels = {
      publicada: 'Publicada',
      en_revision: 'En revisión por Servicio de Empleabilidad',
      cerrada: 'Cerrada',
      reabierta: 'Reabierta',
      rechazada: 'Rechazada',
      verificada: 'Verificada',
      observada: 'Observada',
      contratado: 'Contratado',
      no_seleccionado: 'No seleccionado',
      seleccionado: 'Seleccionado',
      enviada: 'Enviada',
      postulada: 'Postulada',
      revisada: 'En revisión',
      leida: 'Leída',
      compatibles: 'Con candidatos compatibles'
    };
    var types = {
      publicada: 'ok',
      en_revision: 'warn',
      cerrada: 'muted',
      reabierta: 'ok',
      rechazada: 'danger',
      verificada: 'ok',
      observada: 'warn',
      contratado: 'ok',
      no_seleccionado: 'danger',
      seleccionado: 'ok',
      enviada: 'muted',
      postulada: 'ok',
      revisada: 'warn',
      leida: 'muted',
      compatibles: 'ok'
    };
    return { label: labels[estado] || estado || '', type: types[estado] || 'muted' };
  }

  function statusBadge(estado) {
    var meta = statusMeta(estado);
    return '<span class="status ' + meta.type + '">' + esc(meta.label) + '</span>';
  }

  function page(title, lead, body) {
    var head = '';
    if (title || lead) {
      head = '<header class="page-head">' +
        (title ? '<h1>' + esc(title) + '</h1>' : '') +
        (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + '</header>';
    }
    return '<section class="page">' + head + body + '</section>';
  }

  function section(title, body, note) {
    return '<section class="section"><header class="section-head"><h2>' + esc(title) + '</h2>' +
      (note ? '<p>' + esc(note) + '</p>' : '') + '</header>' + body + '</section>';
  }

  function empty(message) {
    return '<p class="empty">' + esc(message) + '</p>';
  }

  function field(label, control, full) {
    return '<label class="field' + (full ? ' full' : '') + '"><span>' + esc(label) + '</span>' + control + '</label>';
  }

  function textInput(name, value, type, extra) {
    return '<input name="' + esc(name) + '" type="' + esc(type || 'text') + '" value="' + esc(value || '') + '" ' + (extra || '') + '>';
  }

  function textareaInput(name, value, rows) {
    return '<textarea name="' + esc(name) + '" rows="' + (rows || 3) + '">' + esc(value || '') + '</textarea>';
  }

  function selectInput(name, options, current, extra) {
    var markup = options.map(function (option) {
      var item = typeof option === 'string' ? { value: option, label: option } : option;
      var selected = String(item.value) === String(current) ? ' selected' : '';
      return '<option value="' + esc(item.value) + '"' + selected + '>' + esc(item.label) + '</option>';
    }).join('');
    return '<select name="' + esc(name) + '" ' + (extra || '') + '>' + markup + '</select>';
  }

  function checkInput(name, value, label, checked) {
    return '<label class="check"><input type="checkbox" name="' + esc(name) + '" value="' + esc(value) + '"' + (checked ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
  }

  function formValue(form, name) {
    var element = form.elements && form.elements[name];
    return element && element.value !== undefined ? String(element.value) : '';
  }

  function formChecked(form, name) {
    var element = form.elements && form.elements[name];
    return Boolean(element && element.checked);
  }

  function checkedValues(form, name) {
    var nodes = form.querySelectorAll ? Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')) : [];
    return nodes.map(function (node) { return node.value; });
  }

  function scoreBar(score) {
    var value = Math.max(0, Math.min(100, Number(score) || 0));
    return '<div class="score"><strong>' + value + '</strong><span class="score-bar"><i style="width:' + value + '%"></i></span></div>';
  }

  function toast(message, type) {
    if (!toastEl) return;
    var node = document.createElement('div');
    node.className = 'toast ' + (type || 'ok');
    node.textContent = String(message || '');
    toastEl.appendChild(node);
    global.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 3600);
  }

  function commit(message, type) {
    Store.save();
    toast(message, type);
    render();
  }

  function notifyAffineProfiles(vacancy) {
    Store.state.profiles.forEach(function (profile) {
      if (profile.activoEnBolsa !== false && profile.consentimiento && profile.consentimiento.aceptado && profile.programa === vacancy.programa) {
        Store.notify({ profileId: profile.id, userId: profile.userId, vacancyId: vacancy.id }, 'Nueva vacante afín', 'Se publicó “' + vacancy.cargo + '” compatible con tu perfil.', 'vacante');
      }
    });
  }

  function notifyCompany(vacancy, titulo, mensaje) {
    var user = Store.state.users.find(function (item) { return item.companyId === vacancy.companyId; });
    Store.notify({ userId: user ? user.id : null, companyId: vacancy.companyId }, titulo, mensaje, 'empresa');
  }

  function publishVacancy(vacancy) {
    vacancy.estado = 'publicada';
    vacancy.publicada = true;
    vacancy.verificado = true;
    vacancy.fechaPublicacion = vacancy.fechaPublicacion || Store.isoNow();
    notifyAffineProfiles(vacancy);
  }

  function rejectVacancy(vacancy, motivo) {
    vacancy.estado = 'rechazada';
    vacancy.publicada = false;
    vacancy.verificado = false;
    notifyCompany(vacancy, 'Vacante rechazada', motivo || 'La vacante fue rechazada y el flujo finalizó.');
  }

  function compatibleCount(vacancy) {
    return Matching.rankProfiles(vacancy, Store.state.profiles, C.MATCH_WEIGHTS).length;
  }

  function applicationCount(vacancy) {
    return Store.state.applications.filter(function (app) { return app.vacancyId === vacancy.id; }).length;
  }

  function ensureSurvey(profile) {
    if (!profile) return;
    var existing = Store.state.surveys.find(function (survey) { return survey.profileId === profile.id && survey.estado === 'pendiente'; });
    if (existing) return;
    Store.state.surveys.unshift({
      id: Store.uid('sur'),
      profileId: profile.id,
      fechaEnvio: Store.isoNow(),
      estado: 'pendiente',
      respuesta: null
    });
  }

  function pendingSurvey() {
    var profile = currentProfile();
    if (!profile) return null;
    return Store.state.surveys.find(function (survey) { return survey.profileId === profile.id && survey.estado === 'pendiente'; }) || null;
  }

  function viewProfiles() {
    var icons = {
      empresa: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="10" width="20" height="30" rx="2"/><path d="M10 40h28M20 17h3m-3 7h3m-3 7h3m5-14h3m-3 7h3m-3 7h3M20 40v-6h8v6"/></svg>',
      estudiante: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19 24 10l18 9-18 9-18-9Z"/><path d="M14 23v8c0 2.5 4.5 5 10 5s10-2.5 10-5v-8"/><path d="M42 19v10"/></svg>',
      servicio: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 6 39 12v11c0 9-6 15-15 19-9-4-15-10-15-19V12l15-6Z"/><path d="m18 24 4 4 8-9"/></svg>'
    };
    var cards = C.ROLES.map(function (role) {
      return '<button type="button" class="access-card" data-action="enter-role" data-role="' + esc(role.id) + '">' +
        '<span class="access-icon" aria-hidden="true">' + (icons[role.id] || '') + '</span>' +
        '<span class="access-name">' + esc(role.label) + '</span></button>';
    }).join('');
    return '<section class="access-screen">' +
      '<header class="access-head"><img class="access-logo" src="./SEOANE-LOGO-JoseLuis.jpg" alt="" width="76" height="76">' +
      '<h1>Accesos a la Bolsa de Trabajo</h1></header>' +
      '<div class="access-grid">' + cards + '</div></section>';
  }

  function viewLogin(roleId) {
    var form = '<form class="form login-form" data-form="login">' +
      '<input type="hidden" name="role" value="' + esc(roleId) + '">' +
      '<div class="form-grid">' +
      field('Correo o usuario', textInput('usuario', '', 'text', 'autocomplete="username" placeholder="usuario@correo.com" required'), true) +
      field('Contraseña', textInput('password', '', 'password', 'autocomplete="current-password" placeholder="Contraseña" required'), true) +
      '</div>' +
      '<div class="form-actions"><button type="submit" class="primary-button">Iniciar sesión</button></div>' +
      '</form>';
    return '<section class="access-screen login-screen">' +
      '<div class="login-card section">' +
      '<button type="button" class="back-icon-button" data-action="cancel-login" aria-label="Volver a los perfiles">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>' +
      '</button>' +
      '<header class="section-head"><h1>Iniciar sesión</h1></header>' +
      form + '</div></section>';
  }

  function viewAccess() {
    return App.loginRole && C.TABS[App.loginRole] ? viewLogin(App.loginRole) : viewProfiles();
  }

  function viewRegistro() {
    var company = currentCompany() || {};
    var validation = App.validation;
    var notice = '';
    if (validation) {
      var reasons = validation.reasons.length
        ? '<ul>' + validation.reasons.map(function (reason) { return '<li>' + esc(reason) + '</li>'; }).join('') + '</ul>'
        : '';
      notice = '<div class="notice ' + (validation.estado === 'publicada' ? 'ok' : 'warn') + '">' +
        '<strong>' + esc(validation.estado === 'publicada' ? 'Vacante verificada y publicada' : 'Vacante derivada a revisión por excepción') + '</strong>' + reasons + '</div>';
    }
    var districtOptions = [{ value: '', label: 'Seleccione un distrito' }].concat(C.DISTRITOS_LIMA || []);
    var body = notice +
      '<form class="form" data-form="new-vacancy">' +
      '<div class="form-grid">' +
      field('RUC', textInput('ruc', company.ruc || '', 'text', 'inputmode="numeric" maxlength="11"')) +
      field('Razón social', textInput('razonSocial', company.razonSocial || '')) +
      field('Rubro', selectInput('rubro', C.RUBROS, company.rubro || '')) +
      field('Persona de contacto', textInput('contactoNombre', company.contactoNombre || '')) +
      field('Correo de contacto', textInput('email', company.email || '', 'email')) +
      field('Teléfono', textInput('telefono', company.telefono || '', 'tel', 'inputmode="numeric" maxlength="9" pattern="[0-9]{9}" data-digits="9" placeholder="9 dígitos"')) +
      field('Tipo de plaza', selectInput('tipo', C.TIPOS, 'empleo')) +
      field('Cargo o plaza', textInput('cargo', '', 'text', 'required')) +
      field('Programa requerido', selectInput('programa', C.PROGRAMS.map(function (item) { return { value: item.id, label: item.name }; }), '')) +
      field('Competencias (separadas por coma)', textInput('competencias', '', 'text', 'required')) +
      field('Turno', selectInput('turno', C.TURNOS, 'Mañana')) +
      field('Condiciones', textInput('condiciones', '', 'text', 'required')) +
      field('Distrito', selectInput('distrito', districtOptions, company.distrito || '')) +
      field('Salario o beca', textInput('salario', 'S/ ', 'text', 'data-prefix="S/ " inputmode="decimal"')) +
      field('Fecha de cierre', textInput('fechaCierre', Store.dateOnly(Store.isoFromNow(20)), 'date', 'required')) +
      '</div>' +
      '<div class="form-actions"><button type="submit" class="primary-button">Registrar y validar</button></div>' +
      '</form>';
    return page('Registrar vacante', '', body);
  }

  function compatibilityLevel(score) {
    var value = Number(score) || 0;
    if (value >= 80) return 'Alta';
    if (value >= 60) return 'Media';
    return 'Baja';
  }

  function applicationDetail(app) {
    var profile = findProfile(app.profileId) || {};
    var vacancy = findVacancy(app.vacancyId) || {};
    var score = Math.max(0, Math.min(100, Number(app.score) || 0));
    var program = ((C.PROGRAMS || []).find(function (item) { return item.id === profile.programa; }) || {}).name || profile.programa || 'No registrado';
    var disponibilidad = (profile.disponibilidad || []).join(', ') || 'No registrada';
    var competencias = (profile.competencias || []).join(', ') || 'No registradas';
    var experiencia = (profile.experiencia || []).map(function (item) {
      return item.cargo + (item.empresa ? ' en ' + item.empresa : '');
    }).concat((profile.efsrt || []).map(function (item) {
      return 'EFSRT: ' + (item.cargo || 'Prácticas') + (item.empresa ? ' en ' + item.empresa : '');
    }));
    var scoreRows = (app.scoreDetail || []).map(function (item) {
      var max = Number(item.max) || 0;
      var value = Number(item.value) || 0;
      return '<div class="score-detail-row"><div class="score-detail-text"><strong>' + esc(item.label) + '</strong><span>' + esc(item.reason) + '</span></div><span class="score-detail-value">' + value + '/' + max + '</span></div>';
    }).join('');
    var actions;
    if (app.estado === 'contratado') {
      actions = '<div class="detail-actions">' + statusBadge('contratado') + '<span class="muted">Se notificó al postulante su selección.</span></div>';
    } else if (app.estado === 'no_seleccionado') {
      actions = '<div class="detail-actions">' + statusBadge('no_seleccionado') + '<span class="muted">Se notificó al postulante el resultado del proceso.</span></div>';
    } else {
      actions = '<div class="detail-actions">' +
        '<button type="button" class="primary-button" data-action="decide" data-id="' + esc(app.id) + '" data-decision="contratar">Contratar</button>' +
        '<button type="button" class="danger-button" data-action="decide" data-id="' + esc(app.id) + '" data-decision="no_contratar">Rechazar</button></div>';
    }
    return '<section class="section application-detail">' +
      '<div class="detail-head"><div><h3>' + esc(app.profileNombre) + '</h3>' +
      '<p class="muted">' + esc(vacancy.cargo || 'Vacante') + ' · Postulación del ' + esc(Store.formatDate(app.fecha)) + '</p></div>' +
      '<div class="compatibility"><strong>' + score + '%</strong><span>Compatibilidad ' + compatibilityLevel(score).toLowerCase() + '</span></div></div>' +
      '<div class="detail-grid">' +
      '<div class="detail-item"><span>Correo</span><strong>' + esc(profile.email || '—') + '</strong></div>' +
      '<div class="detail-item"><span>Teléfono</span><strong>' + esc(profile.telefono || '—') + '</strong></div>' +
      '<div class="detail-item"><span>DNI</span><strong>' + esc(profile.dni || '—') + '</strong></div>' +
      '<div class="detail-item"><span>Distrito</span><strong>' + esc(profile.distrito || '—') + '</strong></div>' +
      '<div class="detail-item"><span>Programa</span><strong>' + esc(program) + '</strong></div>' +
      '<div class="detail-item"><span>Año de egreso</span><strong>' + esc(profile.anioEgreso || '—') + '</strong></div>' +
      '<div class="detail-item"><span>Situación laboral</span><strong>' + esc(profile.situacionLaboral || '—') + '</strong></div>' +
      '<div class="detail-item"><span>Disponibilidad</span><strong>' + esc(disponibilidad) + '</strong></div>' +
      '</div>' +
      '<div class="detail-block"><h4>Competencias</h4><p class="muted">' + esc(competencias) + '</p></div>' +
      '<div class="detail-block"><h4>Experiencia y EFSRT</h4><p class="muted">' + esc(experiencia.length ? experiencia.join(' · ') : 'Sin experiencia registrada') + '</p></div>' +
      (scoreRows ? '<div class="detail-block"><h4>Compatibilidad con el puesto</h4><div class="score-detail">' + scoreRows + '</div></div>' : '') +
      actions + '</section>';
  }

  function panelPostulaciones(company) {
    var applications = Store.state.applications.filter(function (app) {
      var vacancy = findVacancy(app.vacancyId);
      return vacancy && vacancy.companyId === company.id;
    }).sort(function (a, b) {
      return String(b.fecha || '').localeCompare(String(a.fecha || '')) || (Number(b.score) || 0) - (Number(a.score) || 0);
    });
    if (!applications.length) {
      return section('Postulaciones recibidas', empty('Aún no ha recibido postulaciones para sus vacantes.'));
    }
    var selected = applications.find(function (app) { return app.id === App.selectedApplication; }) || null;
    var rows = applications.map(function (app) {
      var vacancy = findVacancy(app.vacancyId) || {};
      var active = selected && selected.id === app.id ? ' active' : '';
      return '<button type="button" class="application-row' + active + '" data-action="view-application" data-id="' + esc(app.id) + '">' +
        '<span class="application-main"><strong>' + esc(app.profileNombre) + '</strong><span>' + esc(vacancy.cargo || 'Vacante') + ' · ' + esc(Store.formatDate(app.fecha)) + '</span></span>' +
        '<span class="application-meta">' + statusBadge(app.estado) + '<span class="application-score">' + (Number(app.score) || 0) + '%</span></span>' +
        '</button>';
    }).join('');
    var detail = selected ? applicationDetail(selected) : empty('Seleccione una postulación para ver el detalle del postulante.');
    return section('Postulaciones recibidas · ' + applications.length, '<div class="application-list">' + rows + '</div>') + detail;
  }

  function panelRanking(vacancies) {
    if (!vacancies.length) {
      return section('Ranking de candidatos', empty('Aún no registró vacantes o plazas EFSRT.'));
    }
    var selected = vacancies.find(function (vacancy) { return vacancy.id === App.rankingVacancy; }) ||
      vacancies.find(function (vacancy) { return applicationCount(vacancy) > 0; }) || vacancies[0];
    var options = vacancies.map(function (vacancy) { return { value: vacancy.id, label: vacancy.cargo }; });
    var selector = field('Vacante para evaluar', selectInput('rankingVacancy', options, selected.id, 'data-action="select-ranking"'));
    var ranked = Matching.rankProfiles(selected, Store.state.profiles, C.MATCH_WEIGHTS);
    var body;
    if (!ranked.length) {
      body = empty('No hay candidatos compatibles para esta vacante.');
    } else {
      body = '<div class="ranking-list">' + ranked.map(function (item, index) {
        var profile = item.profile;
        var score = Math.max(0, Math.min(100, Number(item.match.score) || 0));
        var program = ((C.PROGRAMS || []).find(function (p) { return p.id === profile.programa; }) || {}).name || '';
        return '<article class="ranking-row">' +
          '<span class="ranking-pos">' + (index + 1) + '</span>' +
          '<div class="ranking-name"><strong>' + esc(profile.nombres + ' ' + profile.apellidos) + '</strong><span>' + esc(program) + '</span></div>' +
          '<div class="ranking-score"><strong>' + score + '%</strong><span class="score-bar"><i style="width:' + score + '%"></i></span></div>' +
          '</article>';
      }).join('') + '</div>';
    }
    return section('Ranking de candidatos', selector + body);
  }

  function viewPanel() {
    var company = currentCompany() || {};
    var vacancies = Store.state.vacancies.filter(function (vacancy) { return vacancy.companyId === company.id; });
    var tab = App.panelTab === 'ranking' ? 'ranking' : 'postulaciones';
    var subTabs = '<div class="tabs panel-tabs" role="tablist" aria-label="Secciones del panel">' +
      '<button type="button" class="tab' + (tab === 'postulaciones' ? ' active' : '') + '" data-action="panel-tab" data-panel="postulaciones">Postulaciones recibidas</button>' +
      '<button type="button" class="tab' + (tab === 'ranking' ? ' active' : '') + '" data-action="panel-tab" data-panel="ranking">Ranking de candidatos</button>' +
      '</div>';
    var content = tab === 'ranking' ? panelRanking(vacancies) : panelPostulaciones(company);
    return page('Panel de empresa', '', subTabs + content);
  }

  function viewEfsrt() {
    var profile = currentProfile() || {};
    var companies = Store.state.companies.filter(function (company) { return company.status === 'verificada'; });
    var companyOptions = companies.map(function (company) { return { value: company.id, label: company.razonSocial }; });
    var registrations = (profile.efsrt || []).length
      ? '<div class="list">' + profile.efsrt.map(function (item) {
        return '<article class="list-item"><div class="list-main"><strong>' + esc(item.empresa) + '</strong><span>' + esc(item.cargo) + ' · ' + item.horas + ' horas</span></div>' +
          '<div class="list-meta"><span>' + esc(item.resultado) + '</span><span>' + Store.formatDate(item.fecha) + '</span></div></article>';
      }).join('') + '</div>'
      : empty('No hay cierres de EFSRT registrados para tu perfil.');
    var form = '<form class="form" data-form="close-efsrt"><div class="form-grid">' +
      field('Empresa', selectInput('empresaId', companyOptions, companies.length ? companies[0].id : '')) +
      field('Fecha de inicio', textInput('fechaInicio', Store.dateOnly(Store.isoFromNow(-100)), 'date', 'required')) +
      field('Fecha de cierre', textInput('fechaFin', Store.dateOnly(Store.isoNow()), 'date', 'required')) +
      field('Horas', textInput('horas', '480', 'number', 'min="1" required')) +
      field('Resultado', selectInput('resultado', ['aprobado', 'en curso'], 'aprobado')) +
      field('Supervisor', textInput('supervisor', '', 'text', 'required')) +
      '</div><div class="form-actions"><button type="submit" class="primary-button">Registrar cierre y dar de alta en la bolsa</button></div></form>';
    return page('', '',
      section('Registrar cierre de EFSRT', form) + section('Cierres registrados', registrations));
  }

  function viewPerfil() {
    var profile = currentProfile() || {};
    var availability = profile.disponibilidad || [];
    var consent = profile.consentimiento || {};
    var districtOptions = [{ value: '', label: 'Seleccione un distrito' }].concat((C.DISTRITOS_LIMA || []).map(function (d) { return { value: d, label: d }; }));
    var form = '<form class="form" data-form="update-profile"><div class="form-grid">' +
      field('Nombres', textInput('nombres', profile.nombres || '', 'text', 'required')) +
      field('Apellidos', textInput('apellidos', profile.apellidos || '', 'text', 'required')) +
      field('DNI', textInput('dni', profile.dni || '', 'text', 'inputmode="numeric" maxlength="8" required')) +
      field('Correo', textInput('email', profile.email || '', 'email', 'required')) +
      field('Teléfono', textInput('telefono', profile.telefono || '', 'tel', 'inputmode="numeric" maxlength="9" pattern="[0-9]{9}" data-digits="9" placeholder="9 dígitos"')) +
      field('Dirección', textInput('direccion', profile.direccion || '', 'text')) +
      field('Distrito', selectInput('distrito', districtOptions, profile.distrito || '', 'required')) +
      field('Programa', selectInput('programa', C.PROGRAMS.map(function (item) { return { value: item.id, label: item.name }; }), profile.programa)) +
      field('Año de egreso', textInput('anioEgreso', profile.anioEgreso || '', 'number', 'min="2000" max="2030"')) +
      field('Competencias (separadas por coma)', textInput('competencias', (profile.competencias || []).join(', '), 'text')) +
      field('Situación laboral', selectInput('situacionLaboral', C.SITUACIONES, profile.situacionLaboral)) +
      '<div class="field full"><span>Disponibilidad</span><div class="check-row">' +
      C.TURNOS.map(function (turno) { return checkInput('disponibilidad', turno, turno, availability.indexOf(turno) >= 0); }).join('') +
      '</div></div>' +
      '<div class="field full"><label class="check"><input type="checkbox" name="consentimiento" value="si"' + (consent.aceptado ? ' checked' : '') + '><span>Consentimiento para el tratamiento de datos personales (Ley 29733)</span></label></div>' +
      '</div><div class="form-actions"><button type="submit" class="primary-button">Actualizar perfil único</button></div></form>';
    return page('', '', form);
  }

  function viewVacantes() {
    var profile = currentProfile() || {};
    var programOptions = [{ value: '', label: 'Todas las carreras' }].concat((C.PROGRAMS || []).map(function (program) {
      return { value: program.id, label: program.name };
    }));
    var selectedProgram = App.vacancyProgram || '';
    var published = Store.state.vacancies.filter(function (vacancy) { return vacancy.publicada; });
    var vacancies = published.filter(function (vacancy) {
      return !selectedProgram || vacancy.programa === selectedProgram;
    });
    var filterBar = '<div class="vacancy-filter">' +
      field('Carrera / programa', selectInput('vacancyProgram', programOptions, selectedProgram, 'data-action="filter-vacancies"')) +
      '<span class="vacancy-count">' + vacancies.length + (vacancies.length === 1 ? ' vacante' : ' vacantes') + '</span>' +
      '</div>';
    var body = vacancies.length ? '<div class="list vacancy-list">' + vacancies.map(function (vacancy) {
      var match = Matching.calculateMatch(profile, vacancy, C.MATCH_WEIGHTS);
      var applied = Store.state.applications.some(function (app) { return app.vacancyId === vacancy.id && app.profileId === profile.id; });
      var company = findCompany(vacancy.companyId) || {};
      var action = applied
        ? statusBadge('postulada')
        : (match.eligible
          ? '<button type="button" class="primary-button small" data-action="apply" data-id="' + esc(vacancy.id) + '">Postular con mi perfil</button>'
          : '<span class="muted">Requiere otro programa de estudios</span>');
      var highlightClass = App.highlightVacancy === vacancy.id ? ' highlight' : '';
      return '<article class="list-item vacancy' + highlightClass + '" data-vacancy-id="' + esc(vacancy.id) + '">' +
        '<div class="list-main"><strong>' + esc(vacancy.cargo) + '</strong><span>' + esc(company.razonSocial || '') + ' · ' + esc(vacancy.distrito || '') + '</span>' +
        '<span>' + esc(vacancy.tipo) + ' · ' + esc(vacancy.turno || '') + ' · ' + esc(vacancy.salario || '') + '</span></div>' +
        '<div class="list-meta">' + scoreBar(match.score) + '<span>Cierre ' + Store.formatDate(vacancy.fechaCierre) + '</span></div>' +
        '<div class="list-actions">' + action + '</div></article>';
    }).join('') + '</div>' : empty(published.length ? 'No hay vacantes publicadas para la carrera seleccionada.' : 'No hay vacantes publicadas en este momento.');
    return page('', '', filterBar + body);
  }

  function viewNotificaciones() {
    var items = scopedNotifications();
    var filter = App.notificationFilter || 'todo';
    var filterOptions = [
      { id: 'todo', label: 'Todo' },
      { id: 'leido', label: 'Leído' },
      { id: 'no_leido', label: 'No leído' }
    ];
    var filterBar = '<div class="tabs panel-tabs notification-tabs" role="tablist" aria-label="Filtros de notificaciones">' +
      filterOptions.map(function (option) {
        return '<button type="button" class="tab' + (filter === option.id ? ' active' : '') + '" data-action="notification-filter" data-filter="' + option.id + '">' + option.label + '</button>';
      }).join('') + '</div>';
    var visible = items.filter(function (item) {
      if (filter === 'leido') return item.leida;
      if (filter === 'no_leido') return !item.leida;
      return true;
    });
    var body = visible.length ? '<div class="list notification-list">' + visible.map(function (item) {
      var action = item.leida ? statusBadge('leida') : '<button type="button" class="soft-button" data-action="mark-read" data-id="' + esc(item.id) + '">Marcar como leída</button>';
      var vacancy = item.vacancyId ? findVacancy(item.vacancyId) : null;
      var vacancyLink = '';
      if (vacancy && vacancy.publicada) {
        vacancyLink = '<button type="button" class="primary-button small" data-action="go-vacancy" data-id="' + esc(vacancy.id) + '">Ir a ver vacante</button>';
      } else if (item.tipo === 'vacante') {
        vacancyLink = '<button type="button" class="primary-button small" data-action="go" data-view="vacantes">Ir a ver vacante</button>';
      }
      return '<article class="list-item notification' + (item.leida ? '' : ' unread') + '"><div class="list-main"><strong>' + esc(item.titulo) + '</strong><span>' + esc(item.mensaje) + '</span></div>' +
        '<div class="list-meta"><span>' + Store.formatDateTime(item.fecha) + '</span></div><div class="list-actions">' + vacancyLink + action + '</div></article>';
    }).join('') + '</div>' : empty(items.length ? 'No hay notificaciones con este filtro.' : 'No tiene notificaciones pendientes.');
    return page('', '', filterBar + body);
  }

  function viewEncuesta() {
    var profile = currentProfile() || {};
    var survey = pendingSurvey();
    if (!survey) {
      var responded = Store.state.surveys.filter(function (item) { return item.profileId === profile.id && item.estado === 'respondida'; });
      var body = responded.length ? '<div class="list">' + responded.map(function (item) {
        var respuesta = item.respuesta || {};
        return '<article class="list-item"><div class="list-main"><strong>Encuesta respondida</strong>' +
          '<span>Situación ocupacional: ' + esc(respuesta.situacionOcupacional) + '</span>' +
          '<span>Puesto actual: ' + esc(respuesta.puesto || 'No indicado') + '</span>' +
          '<span>Pertinencia de la formación: ' + esc(respuesta.pertinencia) + '/5</span>' +
          (respuesta.comentarios ? '<span>Comentarios: ' + esc(respuesta.comentarios) + '</span>' : '') +
          '</div><div class="list-meta"><span>' + Store.formatDateTime(respuesta.fecha) + '</span></div></article>';
      }).join('') + '</div>' : empty('No hay encuestas pendientes ni respondidas para tu perfil.');
      return page('', '', body);
    }
    var form = '<form class="form" data-form="answer-survey"><div class="form-grid">' +
      field('Situación ocupacional', selectInput('situacionOcupacional', C.SITUACIONES, profile.situacionLaboral)) +
      field('Puesto actual', textInput('puesto', 'Técnico especialista', 'text')) +
      field('Pertinencia de la formación', selectInput('pertinencia', [{ value: '5', label: '5 · Muy pertinente' }, { value: '4', label: '4 · Pertinente' }, { value: '3', label: '3 · Regular' }, { value: '2', label: '2 · Poco pertinente' }, { value: '1', label: '1 · Nada pertinente' }], '4')) +
      field('Comentarios', textareaInput('comentarios', '', 3), true) +
      '</div><div class="form-actions"><button type="submit" class="primary-button">Registrar respuesta</button></div></form>';
    return page('', '', form);
  }

  function viewRevision() {
    var companies = Store.state.companies.filter(function (company) { return company.status === 'observada'; });
    var vacancies = Store.state.vacancies.filter(function (vacancy) { return vacancy.estado === 'en_revision'; });
    var companyBody = companies.length ? '<div class="list">' + companies.map(function (company) {
      var reason = company.reason || ((company.verification && company.verification.reasons) || []).join(' ') || 'Datos observados por la validación automática.';
      return '<article class="list-item"><div class="list-main"><strong>' + esc(company.razonSocial) + '</strong><span>RUC ' + esc(company.ruc) + ' · ' + esc(company.rubro) + '</span><span>' + esc(reason) + '</span></div>' +
        '<div class="list-actions"><button type="button" class="primary-button small" data-action="review" data-kind="company" data-id="' + esc(company.id) + '" data-decision="approve">Aprobar</button>' +
        '<button type="button" class="danger-button" data-action="review" data-kind="company" data-id="' + esc(company.id) + '" data-decision="reject">Rechazar</button></div></article>';
    }).join('') + '</div>' : empty('No hay empresas observadas pendientes.');
    var vacancyBody = vacancies.length ? '<div class="list">' + vacancies.map(function (vacancy) {
      var company = findCompany(vacancy.companyId) || {};
      return '<article class="list-item"><div class="list-main"><strong>' + esc(vacancy.cargo) + '</strong><span>' + esc(company.razonSocial || '') + ' · ' + esc(vacancy.programa.replace(/-/g, ' ')) + '</span></div>' +
        '<div class="list-actions"><button type="button" class="primary-button small" data-action="review" data-kind="vacancy" data-id="' + esc(vacancy.id) + '" data-decision="approve">Aprobar y publicar</button>' +
        '<button type="button" class="danger-button" data-action="review" data-kind="vacancy" data-id="' + esc(vacancy.id) + '" data-decision="reject">Rechazar</button></div></article>';
    }).join('') + '</div>' : empty('No hay vacantes observadas pendientes.');
    return page('Paso 3 · Panel de revisión por excepción', 'Solo se muestran los casos observados o dudosos derivados por la validación automática.',
      section('Empresas observadas', companyBody) + section('Vacantes en revisión', vacancyBody));
  }

  function viewDifusion() {
    var vacancies = Store.state.vacancies.filter(function (vacancy) { return vacancy.publicada; });
    var body = vacancies.length ? '<div class="list">' + vacancies.map(function (vacancy) {
      var company = findCompany(vacancy.companyId) || {};
      var compatible = compatibleCount(vacancy);
      var action = compatible === 0
        ? '<button type="button" class="primary-button small" data-action="amplify" data-id="' + esc(vacancy.id) + '">Ampliar difusión</button>'
        : statusBadge('compatibles');
      return '<article class="list-item"><div class="list-main"><strong>' + esc(vacancy.cargo) + '</strong><span>' + esc(company.razonSocial || '') + '</span></div>' +
        '<div class="list-meta"><span>' + compatible + ' candidatos compatibles</span><span>Difusiones: ' + (vacancy.diffusionCount || 0) + '</span></div>' +
        '<div class="list-actions">' + action + '</div></article>';
    }).join('') + '</div>' : empty('No hay vacantes publicadas para difundir.');
    return page('Pasos 4 y 6 · Difusión de vacantes publicadas', 'Si una vacante no tiene candidatos compatibles, puede ampliar su difusión.', body);
  }

  function viewTablero() {
    var answered = Store.state.surveys.filter(function (survey) { return survey.estado === 'respondida' && survey.respuesta; });
    var pending = Store.state.surveys.filter(function (survey) { return survey.estado === 'pendiente'; });
    var total = answered.reduce(function (sum, survey) { return sum + (Number(survey.respuesta.pertinencia) || 0); }, 0);
    var average = answered.length ? (total / answered.length).toFixed(1) : '—';
    var groups = {};
    answered.forEach(function (survey) {
      var key = survey.respuesta.situacionOcupacional || 'Sin dato';
      groups[key] = (groups[key] || 0) + 1;
    });
    var cards = '<div class="kpi-grid">' +
      '<article class="kpi"><span>Encuestas respondidas</span><strong>' + answered.length + '</strong><small>' + pending.length + ' pendientes</small></article>' +
      '<article class="kpi"><span>Pertinencia promedio</span><strong>' + average + '</strong><small>Escala de 1 a 5</small></article>' +
      '<article class="kpi"><span>Situación ocupacional</span><strong>' + Object.keys(groups).length + '</strong><small>categorías reportadas</small></article>' +
      '</div>';
    var distribution = '<div class="stack">' + Object.keys(groups).sort().map(function (key) {
      return '<div class="distribution"><span>' + esc(key) + '</span><strong>' + groups[key] + '</strong></div>';
    }).join('') + '</div>';
    var table = answered.length
      ? '<div class="table-wrap"><table><thead><tr><th>Egresado</th><th>Situación</th><th>Puesto</th><th>Pertinencia</th><th>Fecha</th></tr></thead><tbody>' +
        answered.map(function (survey) {
          var profile = findProfile(survey.profileId) || {};
          return '<tr><td>' + esc((profile.nombres || '') + ' ' + (profile.apellidos || '')) + '</td><td>' + esc(survey.respuesta.situacionOcupacional) + '</td><td>' + esc(survey.respuesta.puesto) + '</td><td>' + esc(survey.respuesta.pertinencia) + '/5</td><td>' + Store.formatDate(survey.respuesta.fecha) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      : empty('Aún no hay encuestas respondidas.');
    return page('Paso 8 · Tablero de resultados de encuestas', 'Resultados actualizados de las encuestas en línea aplicadas tras la colocación.',
      cards + section('Distribución por situación ocupacional', distribution) + section('Detalle de respuestas', table) +
      '<div class="page-actions"><button type="button" class="primary-button" data-action="go" data-view="conecta">Ir a Conecta MINEDU</button></div>');
  }

  function viewConecta() {
    var rows = Reports.buildConectaRows(Store.state);
    var headers = Reports.conectaHeaders();
    var preview = rows.slice(0, 8);
    var lastReport = Store.state.reports && Store.state.reports.conecta;
    var generated = lastReport
      ? (lastReport.origen === 'encuesta' ? 'Actualizado automáticamente al registrar la encuesta en línea. ' : '') +
        'Última generación: ' + Store.formatDateTime(lastReport.generatedAt) + ' · ' + esc(lastReport.filename) + '. '
      : '';
    var table = '<div class="table-wrap"><table><thead><tr><th>DNI</th><th>Nombres</th><th>Programa</th><th>Situación</th><th>Registro</th></tr></thead><tbody>' +
      preview.map(function (row) {
        return '<tr><td>' + esc(row.dni_egresado) + '</td><td>' + esc(row.nombres + ' ' + row.apellido_paterno + ' ' + row.apellido_materno) + '</td><td>' + esc(row.programa_estudios) + '</td><td>' + esc(row.situacion_ocupacional) + '</td><td>' + esc(row.tipo_registro) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    return page('Paso 8 · Reporte Conecta MINEDU', 'Generación y exportación del consolidado en formato Conecta MINEDU.',
      '<div class="notice ok"><strong>' + rows.length + ' registros disponibles</strong><span>' + generated + 'El consolidado incluye las respuestas de la encuesta de seguimiento y queda preparado para su carga en Conecta MINEDU.</span></div>' +
      section('Vista previa del consolidado', table) +
      '<div class="page-actions"><button type="button" class="primary-button" data-action="export-csv">Generar y exportar CSV</button></div>');
  }

  var VIEWS = {
    registro: viewRegistro,
    panel: viewPanel,
    efsrt: viewEfsrt,
    perfil: viewPerfil,
    vacantes: viewVacantes,
    notificaciones: viewNotificaciones,
    encuesta: viewEncuesta,
    revision: viewRevision,
    difusion: viewDifusion,
    tablero: viewTablero,
    conecta: viewConecta
  };

  function renderTabs() {
    if (!tabsEl) return;
    tabsEl.innerHTML = allowedViews().map(function (name) {
      var badge = '';
      if (name === 'notificaciones') {
        var unread = unreadNotificationCount();
        if (unread > 0) badge = '<span class="tab-badge" aria-label="' + unread + ' notificaciones no leídas">' + unread + '</span>';
      }
      return '<button type="button" class="tab' + (name === App.view ? ' active' : '') + '" data-action="go" data-view="' + esc(name) + '">' + esc(C.TAB_LABELS[name] || name) + badge + '</button>';
    }).join('');
  }

  function viewFromHash() {
    var match = /^#\/(.+)$/.exec(global.location.hash || '');
    var name = match ? match[1] : '';
    return allowedViews().indexOf(name) >= 0 ? name : defaultView();
  }

  function render() {
    if (!viewEl) return;
    if (App.gate) {
      if (document.body && document.body.classList) document.body.classList.add('gate-active');
      if (tabsEl) tabsEl.innerHTML = '';
      viewEl.innerHTML = viewAccess();
      return;
    }
    if (document.body && document.body.classList) document.body.classList.remove('gate-active');
    if (allowedViews().indexOf(App.view) < 0) {
      App.view = defaultView();
      global.location.hash = '#/' + App.view;
    }
    renderTabs();
    var renderer = VIEWS[App.view] || VIEWS[defaultView()];
    viewEl.innerHTML = renderer();
  }

  function go(name) {
    var target = allowedViews().indexOf(name) >= 0 ? name : defaultView();
    App.gate = false;
    App.view = target;
    global.location.hash = '#/' + target;
    render();
  }

  function showAccess() {
    App.gate = true;
    App.loginRole = null;
    App.view = 'accesos';
    global.location.hash = '#/accesos';
    render();
  }

  function chooseRole(roleId) {
    if (!C.TABS[roleId]) return;
    App.loginRole = roleId;
    render();
  }

  function cancelLogin() {
    App.loginRole = null;
    render();
  }

  function switchRole(roleId) {
    if (!C.TABS[roleId]) return;
    App.role = roleId;
    App.rankingVacancy = null;
    App.validation = null;
    Store.setRole(roleId);
    go(defaultView());
  }

  function login(form) {
    var role = App.loginRole || formValue(form, 'role');
    if (!C.TABS[role]) return;
    var usuario = formValue(form, 'usuario').trim().toLowerCase();
    var password = formValue(form, 'password');
    var credential = (C.CREDENTIALS || []).find(function (item) {
      return item.role === role && item.user.toLowerCase() === usuario && item.password === password;
    });
    if (!credential) {
      toast('Credenciales inválidas para el perfil seleccionado.', 'danger');
      return;
    }
    App.loginRole = null;
    switchRole(role);
  }

  function publishVacancyFromForm(form) {
    var values = {};
    ['ruc', 'razonSocial', 'rubro', 'contactoNombre', 'email', 'telefono', 'tipo', 'cargo', 'programa', 'competencias', 'turno', 'condiciones', 'distrito', 'salario', 'fechaCierre'].forEach(function (name) {
      values[name] = formValue(form, name).trim();
    });
    if (!/^\d{9}$/.test(values.telefono)) {
      toast('El teléfono debe tener exactamente 9 dígitos numéricos.', 'warn');
      return;
    }
    values.salario = normalizeSalary(values.salario);
    var missingCompany = C.VALIDATION_RULES.minCompanyFields.filter(function (name) { return !values[name]; });
    var missingVacancy = C.VALIDATION_RULES.minVacancyFields.filter(function (name) {
      return !values[name] || (name === 'competencias' && splitList(values[name]).length === 0);
    });
    var validation = Matching.validateRuc(values.ruc, { missingFields: missingCompany.concat(missingVacancy) });
    if (values.fechaCierre && values.fechaCierre <= Store.dateOnly(Store.isoNow())) {
      validation.reasons.push('La fecha de cierre debe ser posterior a hoy.');
      validation.valid = false;
      validation.needsReview = true;
    }
    var company = Store.state.companies.find(function (item) { return item.ruc === validation.ruc; });
    if (!company) {
      company = { id: Store.uid('emp'), ruc: validation.ruc, createdAt: Store.isoNow() };
      Store.state.companies.push(company);
    }
    company.razonSocial = values.razonSocial;
    company.rubro = values.rubro;
    company.direccion = company.direccion || values.distrito;
    company.distrito = values.distrito;
    company.contactoNombre = values.contactoNombre;
    company.email = values.email;
    company.telefono = values.telefono;
    company.status = validation.valid ? 'verificada' : 'observada';
    company.reason = validation.reasons.join(' ');
    company.verification = {
      checkedAt: Store.isoNow(),
      valid: validation.valid,
      reasons: validation.reasons.slice(),
      method: 'Módulo 11 SUNAT + reglas de integridad'
    };
    var estado = validation.valid ? 'publicada' : 'en_revision';
    var vacancy = {
      id: Store.uid('vac'),
      companyId: company.id,
      cargo: values.cargo,
      tipo: values.tipo,
      programa: values.programa,
      competencias: splitList(values.competencias),
      turno: values.turno,
      condiciones: values.condiciones,
      distrito: values.distrito,
      salario: values.salario,
      rubro: values.rubro,
      descripcion: 'Se requiere personal con formación técnica en el programa indicado.',
      fechaPublicacion: validation.valid ? Store.isoNow() : null,
      fechaCierre: values.fechaCierre ? values.fechaCierre + 'T23:59:59.000Z' : Store.isoFromNow(20),
      estado: estado,
      publicada: validation.valid,
      verificado: validation.valid,
      diffusionCount: 0,
      reabierta: false,
      createdAt: Store.isoNow()
    };
    Store.state.vacancies.unshift(vacancy);
    if (validation.valid) notifyAffineProfiles(vacancy);
    Store.recalculateRankings();
    App.validation = { estado: estado, reasons: validation.reasons.slice() };
    App.rankingVacancy = vacancy.id;
    commit(validation.valid ? 'Vacante verificada y publicada.' : 'Vacante derivada a revisión por excepción.', validation.valid ? 'ok' : 'warn');
  }

  function decide(id, decision) {
    var application = findApplication(id);
    if (!application) return;
    var vacancy = findVacancy(application.vacancyId);
    if (!vacancy) return;
    var applicant = findProfile(application.profileId);
    if (decision === 'contratar') {
      application.estado = 'contratado';
      application.fechaContratacion = Store.isoNow();
      vacancy.estado = 'cerrada';
      vacancy.publicada = false;
      if (applicant) {
        applicant.situacionLaboral = 'Empleado';
        applicant.updatedAt = application.fechaContratacion;
        ensureSurvey(applicant);
        Store.notify({ profileId: applicant.id, userId: applicant.userId, vacancyId: vacancy.id }, '¡Felicitaciones!', 'Tu postulación a “' + vacancy.cargo + '” fue seleccionada. La empresa registró tu contratación.', 'colocacion');
      }
    } else if (decision === 'no_contratar') {
      application.estado = 'no_seleccionado';
      if (applicant) {
        Store.notify({ profileId: applicant.id, userId: applicant.userId, vacancyId: vacancy.id }, 'Gracias por tu postulación', 'Gracias por tu interés en “' + vacancy.cargo + '”. En esta ocasión no continuarás en el proceso. Te deseamos mucho éxito en tu próxima postulación.', 'postulacion');
      }
      var hasHire = Store.state.applications.some(function (item) { return item.vacancyId === vacancy.id && item.estado === 'contratado'; });
      if (!hasHire) {
        vacancy.estado = 'reabierta';
        vacancy.publicada = true;
        vacancy.reabierta = true;
        vacancy.fechaCierre = Store.isoFromNow(14);
      }
    } else {
      return;
    }
    Store.recalculateRankings();
    commit(decision === 'contratar' ? 'Contratación registrada y postulante notificado.' : 'Postulación rechazada y postulante notificado; la vacante se reabrió si no había contratación.');
  }

  function closeEfsrt(form) {
    var profile = currentProfile();
    if (!profile) return;
    var values = {};
    ['empresaId', 'fechaInicio', 'fechaFin', 'horas', 'resultado', 'supervisor'].forEach(function (name) { values[name] = formValue(form, name).trim(); });
    var horas = Number(values.horas);
    if (!values.empresaId || !values.fechaInicio || !values.fechaFin || !values.supervisor || !Number.isFinite(horas) || horas <= 0) {
      toast('Complete los datos obligatorios del cierre de EFSRT.', 'warn');
      return;
    }
    if (values.fechaFin < values.fechaInicio) {
      toast('La fecha de cierre no puede ser anterior a la fecha de inicio.', 'warn');
      return;
    }
    var company = findCompany(values.empresaId) || {};
    var accion = profile.activoEnBolsa ? 'actualización' : 'alta';
    Store.state.efsrt.unshift({
      id: Store.uid('efi'),
      profileId: profile.id,
      empresaId: values.empresaId,
      fechaInicio: values.fechaInicio,
      fechaFin: values.fechaFin,
      horas: horas,
      resultado: values.resultado,
      supervisor: values.supervisor,
      cerrada: true,
      cerradaAt: Store.isoNow(),
      bolsaSync: { sincronizado: true, fecha: Store.isoNow(), accion: accion }
    });
    profile.efsrt.push({ cargo: 'EFSRT', empresa: company.razonSocial || '', resultado: values.resultado, fecha: values.fechaFin, rubro: company.rubro || '', horas: horas });
    profile.activoEnBolsa = true;
    profile.fuente = 'sincronización EFSRT';
    profile.updatedAt = Store.isoNow();
    Store.notify({ profileId: profile.id, userId: profile.userId }, 'Cierre de EFSRT registrado', 'Su perfil quedó actualizado y activo en la bolsa de trabajo.', 'efsrt');
    commit('Cierre de EFSRT registrado y sincronizado con la bolsa.');
  }

  function updateProfile(form) {
    var profile = currentProfile();
    if (!profile) return;
    if (!formChecked(form, 'consentimiento')) {
      toast('Debe aceptar el consentimiento para actualizar el perfil.', 'warn');
      return;
    }
    var dni = formValue(form, 'dni').trim();
    if (!/^\d{8}$/.test(dni)) {
      toast('El DNI debe tener 8 dígitos.', 'warn');
      return;
    }
    var telefono = formValue(form, 'telefono').trim();
    if (telefono && !/^\d{9}$/.test(telefono)) {
      toast('El teléfono debe tener exactamente 9 dígitos numéricos.', 'warn');
      return;
    }
    profile.nombres = formValue(form, 'nombres').trim();
    profile.apellidos = formValue(form, 'apellidos').trim();
    profile.dni = dni;
    profile.email = formValue(form, 'email').trim();
    profile.telefono = formValue(form, 'telefono').trim();
    profile.direccion = formValue(form, 'direccion').trim();
    profile.distrito = formValue(form, 'distrito').trim();
    profile.programa = formValue(form, 'programa');
    profile.anioEgreso = Number(formValue(form, 'anioEgreso')) || profile.anioEgreso;
    profile.competencias = splitList(formValue(form, 'competencias'));
    profile.situacionLaboral = formValue(form, 'situacionLaboral');
    profile.disponibilidad = checkedValues(form, 'disponibilidad');
    if (!profile.consentimiento.aceptado) profile.consentimiento.fecha = Store.isoNow();
    profile.consentimiento.aceptado = true;
    profile.consentimiento.version = C.CONSENT_VERSION;
    profile.activoEnBolsa = true;
    profile.updatedAt = Store.isoNow();
    commit('Perfil único actualizado.');
  }

  function applyToVacancy(id) {
    var vacancy = findVacancy(id);
    var profile = currentProfile();
    if (!vacancy || !profile) return;
    if (Store.state.applications.some(function (app) { return app.vacancyId === id && app.profileId === profile.id; })) {
      toast('Ya postuló a esta vacante.', 'warn');
      return;
    }
    if (!profile.consentimiento.aceptado || profile.activoEnBolsa === false) {
      toast('Actualice su perfil y acepte el consentimiento antes de postular.', 'warn');
      return;
    }
    var match = Matching.calculateMatch(profile, vacancy, C.MATCH_WEIGHTS);
    if (!match.eligible) {
      toast('Su perfil no coincide con el programa requerido.', 'warn');
      return;
    }
    Store.state.applications.push({
      id: Store.uid('app'),
      vacancyId: vacancy.id,
      profileId: profile.id,
      profileNombre: profile.nombres + ' ' + profile.apellidos,
      fecha: Store.isoNow(),
      score: match.score,
      scoreDetail: match.detail,
      estado: 'enviada',
      fechaContratacion: null,
      ranking: 0
    });
    Store.recalculateRankings();
    notifyCompany(vacancy, 'Nueva postulación', profile.nombres + ' ' + profile.apellidos + ' postuló a “' + vacancy.cargo + '”.');
    commit('Postulación enviada con su perfil único.');
  }

  function answerSurvey(form) {
    var profile = currentProfile();
    var survey = pendingSurvey();
    if (!profile || !survey) return;
    var pertinencia = Number(formValue(form, 'pertinencia'));
    if (!Number.isFinite(pertinencia) || pertinencia < 1 || pertinencia > 5) {
      toast('Seleccione una pertinencia válida.', 'warn');
      return;
    }
    survey.estado = 'respondida';
    survey.respuesta = {
      situacionOcupacional: formValue(form, 'situacionOcupacional'),
      puesto: formValue(form, 'puesto').trim(),
      pertinencia: pertinencia,
      comentarios: formValue(form, 'comentarios').trim(),
      fecha: Store.isoNow()
    };
    if (profile) {
      if (survey.respuesta.situacionOcupacional) profile.situacionLaboral = survey.respuesta.situacionOcupacional;
      profile.updatedAt = survey.respuesta.fecha;
    }
    Store.state.reports = Store.state.reports || {};
    Store.state.reports.conecta = Reports.buildConectaReport(Store.state, 'encuesta');
    commit('Respuesta registrada. Tablero actualizado y reporte Conecta MINEDU generado: ' + Store.state.reports.conecta.filename + '.');
  }

  function review(kind, id, decision) {
    if (decision === 'approve') {
      if (kind === 'company') {
        var company = findCompany(id);
        if (!company) return;
        company.status = 'verificada';
        company.reason = '';
        company.verification = { checkedAt: Store.isoNow(), valid: true, reasons: [], method: 'Aprobación del Servicio de Empleabilidad' };
        Store.state.vacancies.filter(function (vacancy) { return vacancy.companyId === id && vacancy.estado === 'en_revision'; }).forEach(publishVacancy);
      } else {
        var vacancy = findVacancy(id);
        if (!vacancy) return;
        publishVacancy(vacancy);
      }
      Store.recalculateRankings();
      commit('Caso aprobado y publicado.');
      return;
    }
    if (kind === 'company') {
      var rejectedCompany = findCompany(id);
      if (!rejectedCompany) return;
      rejectedCompany.status = 'rechazada';
      rejectedCompany.reason = 'Rechazado por el Servicio de Empleabilidad; el flujo finalizó.';
      rejectedCompany.verification = { checkedAt: Store.isoNow(), valid: false, reasons: [rejectedCompany.reason], method: 'Revisión por excepción' };
      Store.state.vacancies.filter(function (item) { return item.companyId === id && item.estado === 'en_revision'; }).forEach(function (item) {
        rejectVacancy(item, rejectedCompany.reason);
      });
    } else {
      var rejectedVacancy = findVacancy(id);
      if (!rejectedVacancy) return;
      rejectVacancy(rejectedVacancy, 'Rechazada por el Servicio de Empleabilidad; el flujo finalizó.');
    }
    commit('Caso rechazado y notificado.', 'warn');
  }

  function amplify(id) {
    var vacancy = findVacancy(id);
    if (!vacancy) return;
    vacancy.diffusionCount = (vacancy.diffusionCount || 0) + 1;
    vacancy.fechaCierre = Store.isoFromNow(14);
    Store.state.profiles.forEach(function (profile) {
      if (profile.activoEnBolsa !== false && profile.consentimiento && profile.consentimiento.aceptado && profile.programa === vacancy.programa) {
        Store.notify({ profileId: profile.id, userId: profile.userId, vacancyId: vacancy.id }, 'Difusión ampliada', 'La vacante “' + vacancy.cargo + '” amplió su difusión.', 'vacante');
      }
    });
    commit('Difusión ampliada y vacantes notificadas.');
  }

  function markRead(id) {
    var notification = Store.state.notifications.find(function (item) { return item.id === id; });
    if (!notification) return;
    notification.leida = true;
    Store.save();
    render();
  }

  function openVacancy(id) {
    App.vacancyProgram = '';
    App.highlightVacancy = id || null;
    go('vacantes');
    if (id && viewEl) {
      var node = viewEl.querySelector('[data-vacancy-id="' + id + '"]');
      if (node) {
        node.classList.add('highlight');
        if (node.scrollIntoView) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    App.highlightVacancy = null;
  }

  function exportCsv() {
    var result = Reports.exportConecta();
    Store.state.reports = Store.state.reports || {};
    Store.state.reports.conecta = result;
    Store.save();
    toast('Reporte Conecta generado: ' + result.filename + ' (' + result.rows.length + ' registros).');
    render();
  }

  function handleClick(event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
    if (!target) return;
    var action = target.dataset.action;
    if (action === 'go') go(target.dataset.view);
    else if (action === 'show-access') showAccess();
    else if (action === 'enter-role') chooseRole(target.dataset.role);
    else if (action === 'cancel-login') cancelLogin();
    else if (action === 'panel-tab') {
      App.panelTab = target.dataset.panel === 'ranking' ? 'ranking' : 'postulaciones';
      render();
    } else if (action === 'notification-filter') {
      App.notificationFilter = target.dataset.filter || 'todo';
      render();
    } else if (action === 'go-vacancy') openVacancy(target.dataset.id || null);
    else if (action === 'view-application') {
      App.selectedApplication = target.dataset.id;
      render();
    } else if (action === 'decide') decide(target.dataset.id, target.dataset.decision);
    else if (action === 'review') review(target.dataset.kind, target.dataset.id, target.dataset.decision);
    else if (action === 'amplify') amplify(target.dataset.id);
    else if (action === 'apply') applyToVacancy(target.dataset.id);
    else if (action === 'mark-read') markRead(target.dataset.id);
    else if (action === 'export-csv') exportCsv();
  }

  function handleSubmit(event) {
    var form = event.target && event.target.closest ? event.target.closest('[data-form]') : null;
    if (!form) return;
    if (event.preventDefault) event.preventDefault();
    var type = form.dataset.form;
    if (type === 'login') login(form);
    else if (type === 'new-vacancy') publishVacancyFromForm(form);
    else if (type === 'close-efsrt') closeEfsrt(form);
    else if (type === 'update-profile') updateProfile(form);
    else if (type === 'answer-survey') answerSurvey(form);
  }

  function handleInput(event) {
    var target = event.target;
    if (!target || !target.dataset) return;
    if (target.dataset.digits) {
      var max = parseInt(target.dataset.digits, 10) || 0;
      var digits = target.value.replace(/\D/g, '');
      if (max > 0) digits = digits.slice(0, max);
      if (digits !== target.value) target.value = digits;
    } else if (target.dataset.prefix) {
      var prefix = target.dataset.prefix;
      if (target.value.indexOf(prefix) !== 0) {
        var rest = target.value.replace(/^\s*S\/\s*/i, '').replace(/^\s*/, '');
        target.value = prefix + rest;
      }
    }
  }

  function handleChange(event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
    if (!target) return;
    if (target.dataset.action === 'select-ranking') {
      App.rankingVacancy = target.value;
      render();
    } else if (target.dataset.action === 'filter-vacancies') {
      App.vacancyProgram = target.value;
      render();
    }
  }

  function init() {
    tabsEl = document.getElementById('tabs');
    viewEl = document.getElementById('view');
    toastEl = document.getElementById('toast-region');
    Store.init();
    document.addEventListener('click', handleClick);
    document.addEventListener('submit', handleSubmit);
    document.addEventListener('change', handleChange);
    document.addEventListener('input', handleInput);
    global.addEventListener('hashchange', function () {
      if (App.gate) return;
      App.view = viewFromHash();
      render();
    });
    showAccess();
  }

  App.go = go;
  App.render = render;
  App.showAccess = showAccess;
  App.switchRole = switchRole;
  App.viewAccess = viewAccess;
  App.views = VIEWS;
  NS.App = App;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
