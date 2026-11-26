/**
 * SoraPrestige : réception des demandes de devis du site.
 *
 * Chaque demande envoyée depuis soraprestige.com :
 *   1. s'ajoute comme une ligne dans l'onglet « Demandes » de ce Google Sheet (la base de données) ;
 *   2. déclenche un e-mail d'alerte vers NOTIFY_EMAIL ;
 *   3. apparaît dans l'espace privé soraprestige.com/espace.html, protégé par un mot de passe.
 *
 * Installation : voir LISEZMOI.md dans le même dossier.
 */

/** Adresse qui reçoit l'alerte à chaque nouvelle demande (plusieurs adresses : séparez-les par des virgules). */
var NOTIFY_EMAIL = 'contact@soraprestige.com';

/** Adresse de l'espace privé (tableau de bord), rappelée dans les e-mails. */
var DASHBOARD_URL = 'https://soraprestige.com/espace.html';

var SHEET_NAME = 'Demandes';
var STATUTS = ['À traiter', 'À rappeler', 'Rappelé', 'Devis envoyé', 'Confirmé', 'Sans suite'];
var HEADERS = ['Reçue le', 'Référence', 'Statut', 'Rappel souhaité', 'Numéro à rappeler', 'Moment préféré',
  'Nom', 'E-mail ou téléphone', 'Type', 'Formule', 'Détails du voyage', 'Précisions', 'Devise', 'Notes internes'];
var COL = { statut: 3, ref: 2 };

/** À lancer une fois après avoir collé le script : prépare l'onglet et demande les autorisations. */
function setup() {
  var sh = getSheet_();
  SpreadsheetApp.getActiveSpreadsheet().setActiveSheet(sh);
  Logger.log('Onglet « %s » prêt. Les alertes partiront vers %s.', SHEET_NAME, NOTIFY_EMAIL);
  if (!PropertiesService.getScriptProperties().getProperty('PW_HASH')) { nouveauMotDePasse(); }
}

/**
 * Crée un nouveau mot de passe pour l'espace privé, l'affiche dans le journal d'exécution
 * et l'envoie à NOTIFY_EMAIL. À lancer aussi en cas d'oubli : l'ancien ne fonctionne plus.
 */
function nouveauMotDePasse() {
  var a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', pw = '';
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now());
  for (var i = 0; i < 12; i++) { pw += a.charAt((bytes[i] + 256) % a.length); }
  pw = pw.slice(0, 4) + '-' + pw.slice(4, 8) + '-' + pw.slice(8);
  setPassword_(pw);
  MailApp.sendEmail(NOTIFY_EMAIL, 'Mot de passe de votre espace SoraPrestige',
    'Votre mot de passe pour ' + DASHBOARD_URL + ' :\n\n' + pw + '\n\nVous pourrez le changer depuis l\'espace (bouton « Mot de passe »).',
    { name: 'Site SoraPrestige' });
  Logger.log('Nouveau mot de passe de l\'espace privé : %s (envoyé aussi à %s)', pw, NOTIFY_EMAIL);
}

/** Pour vérifier l'e-mail et le tableau sans passer par le site. */
function testDemande() {
  var res = handle_({
    ref: 'SP-TEST-' + Math.floor(Math.random() * 9000 + 1000), type: 'Voiture de luxe', formule: 'Avec chauffeur',
    details: [['Ville de prise en charge', 'Abidjan'], ['Début de location', '01/12/2026']],
    nom: 'Test du formulaire', contact: 'test@example.com', rappel: 'Oui', tel: '+225 07 00 00 00 00',
    moment: 'Le matin (9 h – 12 h)', devise: 'EUR', precisions: 'Demande de test, à supprimer.'
  });
  Logger.log(JSON.stringify(res));
}

/** Réception d'une demande envoyée par le site. */
function doPost(e) {
  var data;
  try { data = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'format' }); }
  try {
    switch (data && data.action) {
      case 'login': return json_(login_(data));
      case 'list': return json_(withSession_(data, list_));
      case 'update': return json_(withSession_(data, update_));
      case 'password': return json_(withSession_(data, changePassword_));
      case 'logout': CacheService.getScriptCache().remove('s:' + data.token); return json_({ ok: true });
      default: return json_(handle_(data));
    }
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'serveur' });
  }
}

/** Permet de vérifier dans un navigateur que l'application répond. */
function doGet() {
  return json_({ ok: true, service: 'SoraPrestige demandes' });
}

function handle_(d) {
  d = d || {};
  if (d.website) { return { ok: true }; } // champ piège rempli : robot, on ignore sans le dire
  var nom = clean_(d.nom, 120), contact = clean_(d.contact, 160);
  if (!nom || !contact) { return { ok: false, error: 'incomplet' }; }

  var rappel = d.rappel === 'Oui' ? 'Oui' : 'Non';
  var ref = /^SP-[A-Z0-9-]{4,20}$/.test(String(d.ref)) ? String(d.ref) : 'SP-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var details = (Array.isArray(d.details) ? d.details : []).slice(0, 12).map(function (p) {
    return clean_(p && p[0], 60) + ' : ' + clean_(p && p[1], 200);
  }).join('\n');
  var row = [new Date(), ref, rappel === 'Oui' ? 'À rappeler' : 'À traiter', rappel,
    rappel === 'Oui' ? clean_(d.tel, 40) : '', rappel === 'Oui' ? clean_(d.moment, 60) : '',
    nom, contact, clean_(d.type, 40), clean_(d.formule, 60), details, clean_(d.precisions, 2000), clean_(d.devise, 3), ''];

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  var isNew;
  try {
    var sh = getSheet_();
    var existing = findRow_(sh, ref);
    isNew = !existing;
    if (existing) {
      // Même référence renvoyée (ex. WhatsApp puis « Envoyer ») : on met la ligne à jour sans toucher au statut ni aux notes.
      row[2] = sh.getRange(existing, COL.statut).getValue();
      row[13] = sh.getRange(existing, HEADERS.length).getValue();
      sh.getRange(existing, 1, 1, row.length).setValues([row]);
    } else {
      var at = sh.getLastRow() + 1;
      sh.getRange(at, 1, 1, row.length).setValues([row]);
      sh.getRange(2, 1, at - 1, HEADERS.length).sort({ column: 1, ascending: false }); // la plus récente en haut
    }
  } finally {
    lock.releaseLock();
  }

  if (isNew) {
    try { notify_(row); } catch (err) { console.error('E-mail non envoyé : ' + err); }
  }
  return { ok: true, ref: ref };
}

function notify_(r) {
  r = r.map(function (v) { return v instanceof Date ? v : String(v).replace(/^'/, ''); });
  var rappel = r[3] === 'Oui';
  var subject = (rappel ? '[À RAPPELER] ' : '') + 'Nouvelle demande ' + r[8] + ' : ' + r[6] + ' (' + r[1] + ')';
  var lines = [
    ['Référence', r[1]], ['Type', r[8] + (r[9] ? ' (' + r[9] + ')' : '')], ['Nom', r[6]], ['Contact', r[7]],
    ['Rappel souhaité', rappel ? 'Oui, au ' + r[4] + ' (' + r[5] + ')' : 'Non'], ['Devise', r[12]]
  ];
  var text = lines.map(function (l) { return l[0] + ' : ' + l[1]; }).join('\n') +
    (r[10] ? '\n\n' + r[10] : '') + (r[11] ? '\n\nPrécisions : ' + r[11] : '') + '\n\nVotre espace : ' + DASHBOARD_URL;
  var html = '<div style="font-family:Arial,sans-serif;font-size:14px;color:#16130E">' +
    (rappel ? '<p style="background:#FBE7C6;padding:10px 14px;margin:0 0 14px"><b>Le client souhaite être rappelé</b> au <a href="tel:' +
      esc_(String(r[4]).replace(/[^\d+]/g, '')) + '">' + esc_(r[4]) + '</a>, ' + esc_(String(r[5]).toLowerCase()) + '.</p>' : '') +
    '<table cellpadding="6" style="border-collapse:collapse">' +
    lines.map(function (l) { return '<tr><td style="color:#7A7062">' + esc_(l[0]) + '</td><td><b>' + esc_(l[1]) + '</b></td></tr>'; }).join('') +
    '</table>' +
    (r[10] ? '<p style="white-space:pre-line">' + esc_(r[10]) + '</p>' : '') +
    (r[11] ? '<p><span style="color:#7A7062">Précisions :</span> ' + esc_(r[11]) + '</p>' : '') +
    '<p><a href="' + DASHBOARD_URL + '" style="background:#16130E;color:#F3EEE4;padding:10px 16px;text-decoration:none;display:inline-block">Ouvrir mon espace</a></p></div>';
  var opts = { htmlBody: html, name: 'Site SoraPrestige' };
  var mail = r[7];
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { opts.replyTo = mail; } // « Répondre » écrit directement au client
  MailApp.sendEmail(NOTIFY_EMAIL, subject, text, opts);
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) { sh = ss.insertSheet(SHEET_NAME, 0); }
  if (sh.getLastRow() === 0) { init_(sh); }
  return sh;
}

function init_(sh) {
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight('bold').setBackground('#16130E').setFontColor('#F3EEE4').setVerticalAlignment('middle');
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 34);
  var widths = [140, 150, 120, 110, 160, 170, 170, 210, 130, 150, 320, 320, 70, 260];
  widths.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  sh.getRange('K2:L').setWrap(true);
  sh.getRange('A2:N').setVerticalAlignment('top');

  var statut = sh.getRange(2, COL.statut, sh.getMaxRows() - 1, 1);
  statut.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUTS, true).setAllowInvalid(false).build());
  var colors = { 'À traiter': '#FFF2CC', 'À rappeler': '#FBD9B5', 'Rappelé': '#DDEBF7', 'Devis envoyé': '#E4DFF5', 'Confirmé': '#D9EAD3', 'Sans suite': '#EEEEEE' };
  var rules = Object.keys(colors).map(function (k) {
    return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$C2="' + k + '"')
      .setBackground(colors[k]).setRanges([sh.getRange('A2:N')]).build();
  });
  sh.setConditionalFormatRules(rules);
  sh.getRange(1, 1, sh.getMaxRows(), HEADERS.length).createFilter();
}

function findRow_(sh, ref) {
  var last = sh.getLastRow();
  if (last < 2) { return 0; }
  var found = sh.getRange(2, COL.ref, last - 1, 1).createTextFinder(ref).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

/* ---------- Espace privé : connexion et données ---------- */

var SESSION_SECONDS = 6 * 60 * 60; // une session dure 6 heures

function hash_(pw, salt) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8);
  return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}

function setPassword_(pw) {
  var salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperties({ PW_SALT: salt, PW_HASH: hash_(pw, salt) });
}

function login_(d) {
  var cache = CacheService.getScriptCache();
  var fails = +(cache.get('fails') || 0);
  if (fails >= 8) { return { ok: false, error: 'bloque' }; } // trop d'essais : pause de 15 minutes
  var props = PropertiesService.getScriptProperties();
  var salt = props.getProperty('PW_SALT'), h = props.getProperty('PW_HASH');
  if (!h || hash_(String(d.password || ''), salt) !== h) {
    cache.put('fails', String(fails + 1), 15 * 60);
    Utilities.sleep(800);
    return { ok: false, error: 'motdepasse' };
  }
  var token = Utilities.getUuid() + Utilities.getUuid();
  cache.put('s:' + token, '1', SESSION_SECONDS);
  return { ok: true, token: token };
}

function withSession_(d, fn) {
  if (!d.token || !CacheService.getScriptCache().get('s:' + d.token)) { return { ok: false, error: 'session' }; }
  return fn(d);
}

function list_() {
  var sh = getSheet_(), last = sh.getLastRow();
  if (last < 2) { return { ok: true, items: [], statuts: STATUTS }; }
  var rows = sh.getRange(2, 1, Math.min(last - 1, 1000), HEADERS.length).getValues();
  var plain = function (v) { return v instanceof Date ? v.toISOString() : String(v).replace(/^'/, ''); };
  var items = rows.filter(function (r) { return r[1]; }).map(function (r) {
    return {
      date: plain(r[0]), ref: plain(r[1]), statut: plain(r[2]), rappel: plain(r[3]), tel: plain(r[4]), moment: plain(r[5]),
      nom: plain(r[6]), contact: plain(r[7]), type: plain(r[8]), formule: plain(r[9]), details: plain(r[10]),
      precisions: plain(r[11]), devise: plain(r[12]), notes: plain(r[13])
    };
  });
  return { ok: true, items: items, statuts: STATUTS };
}

function update_(d) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sh = getSheet_(), row = findRow_(sh, String(d.ref || ''));
    if (!row) { return { ok: false, error: 'introuvable' }; }
    if (d.statut !== undefined) {
      if (STATUTS.indexOf(d.statut) < 0) { return { ok: false, error: 'statut' }; }
      sh.getRange(row, COL.statut).setValue(d.statut);
    }
    if (d.notes !== undefined) { sh.getRange(row, HEADERS.length).setValue(clean_(d.notes, 5000)); }
  } finally {
    lock.releaseLock();
  }
  return { ok: true };
}

function changePassword_(d) {
  var props = PropertiesService.getScriptProperties();
  if (hash_(String(d.current || ''), props.getProperty('PW_SALT')) !== props.getProperty('PW_HASH')) { return { ok: false, error: 'motdepasse' }; }
  if (String(d.next || '').length < 8) { return { ok: false, error: 'court' }; }
  setPassword_(String(d.next));
  return { ok: true };
}

/** Texte nettoyé ; une valeur commençant par = + - @ est neutralisée pour ne jamais être lue comme une formule. */
function clean_(v, max) {
  v = String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max || 500);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function esc_(v) {
  return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
