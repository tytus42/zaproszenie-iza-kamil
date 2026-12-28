/**
 * Zdjęcia z wesela: przyjmuje pliki ze strony i zapisuje je w folderze na Twoim Dysku Google.
 * 1. Uruchom raz funkcję "ustaw" i zgódź się na dostęp do Dysku.
 * 2. Wdróż > Nowe wdrożenie > Aplikacja internetowa. Wykonaj jako: Ja. Kto ma dostęp: Każdy.
 */
const KLUCZ = '@@KLUCZ@@';                       // ten sam jest w kodzie QR, nie zmieniaj
const FOLDER = 'Zdjęcia z wesela Iza i Kamil';
const LIMIT = 4 * 1024 * 1024 * 1024;            // 4 GB na plik
const API = 'https://www.googleapis.com/upload/drive/v3/files';

function ustaw() {
  const f = folder_();
  Logger.log('Gotowe. Zdjęcia będą tutaj: ' + f.getUrl());
}

function doGet() { return odp_({ ok: true, info: 'Działa' }); }

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.k !== KLUCZ) return odp_({ ok: false, blad: 'klucz' });
    if (d.a === 'start') return odp_(start_(d));
    if (d.a === 'czesc') return odp_(czesc_(d));
    if (d.a === 'stan') return odp_(wyslij_(d.u, 'bytes */' + Number(d.razem), null));
    return odp_({ ok: false, blad: 'akcja' });
  } catch (err) {
    return odp_({ ok: false, blad: String(err) });
  }
}

function start_(d) {
  const typ = String(d.typ || ''), ile = Number(d.razem);
  if (!/^(image|video)\//.test(typ)) return { ok: false, blad: 'typ' };
  if (!(ile > 0 && ile <= LIMIT)) return { ok: false, blad: 'rozmiar' };
  const czysto = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(0, 80);
  const czas = Utilities.formatDate(new Date(), 'Europe/Warsaw', 'yyyy-MM-dd HH.mm.ss');
  const nazwa = [czas, czysto(d.kto), czysto(d.nazwa)].filter(String).join(' - ');
  const r = UrlFetchApp.fetch(API + '?uploadType=resumable&fields=id', {
    method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': typ, 'X-Upload-Content-Length': String(ile) },
    payload: JSON.stringify({ name: nazwa, parents: [folder_().getId()], mimeType: typ })
  });
  if (r.getResponseCode() !== 200) return { ok: false, blad: 'dysk ' + r.getResponseCode() };
  const h = r.getHeaders();
  return { ok: true, u: h.Location || h.location };
}

function czesc_(d) {
  const b = Utilities.base64Decode(d.dane), od = Number(d.od);
  return wyslij_(d.u, 'bytes ' + od + '-' + (od + b.length - 1) + '/' + Number(d.razem), b);
}

function wyslij_(u, zakres, b) {
  if (String(u).indexOf(API + '?') !== 0) return { ok: false, blad: 'adres' };
  const o = { method: 'put', headers: { 'Content-Range': zakres }, muteHttpExceptions: true, followRedirects: false };
  if (b) { o.payload = b; o.contentType = 'application/octet-stream'; }
  const r = UrlFetchApp.fetch(u, o), kod = r.getResponseCode();
  if (kod === 200 || kod === 201) return { ok: true, koniec: true };
  if (kod === 308) {
    const h = r.getHeaders(), z = h.Range || h.range;
    return { ok: true, koniec: false, dalej: z ? Number(z.split('-')[1]) + 1 : 0 };
  }
  return { ok: false, blad: 'dysk ' + kod };
}

function folder_() {
  const p = PropertiesService.getScriptProperties(), blokada = LockService.getScriptLock();
  let id = p.getProperty('folder');
  if (!id) {
    blokada.waitLock(20000);
    try {
      id = p.getProperty('folder');
      if (!id) { id = DriveApp.createFolder(FOLDER).getId(); p.setProperty('folder', id); }
    } finally { blokada.releaseLock(); }
  }
  return DriveApp.getFolderById(id);
}

function odp_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
