/**
 * Run as a single shared Apps Script deployment with authenticated access.
 * Store SPREADSHEET_ID in Script Properties. All agents must use this project.
 */
function updateReservation(request) {
  const { offerId, agent, token, action } = request || {};
  if (typeof offerId !== 'string' || !offerId.trim() ||
      !['codex', 'claude'].includes(agent) ||
      typeof token !== 'string' || !/^[a-zA-Z0-9-]{20,80}$/.test(token) ||
      !['reserve', 'prepare', 'start', 'sent', 'review', 'release'].includes(action)) {
    throw new Error('Invalid reservation request');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!id) throw new Error('Set the SPREADSHEET_ID script property');
    const sheet = SpreadsheetApp.openById(id).getSheetByName('Znalezione oferty');
    const rows = sheet.getDataRange().getDisplayValues();
    const headers = rows[0];
    const idColumn = headers.indexOf('ID oferty');
    const statusColumn = headers.indexOf('Status');
    const reservationColumn = headers.indexOf('Rezerwacja wysyłki');
    if ([idColumn, statusColumn, reservationColumn].includes(-1)) {
      throw new Error('Missing offer or reservation headers');
    }
    const matches = rows.slice(1).flatMap((row, index) =>
      row[idColumn] === offerId ? [index + 2] : []
    );
    if (matches.length !== 1) return { ok: false, reason: 'missing-or-duplicate-id' };

    const row = matches[0];
    const cell = sheet.getRange(row, reservationColumn + 1);
    const current = cell.getValue();
    const reservation = current ? JSON.parse(current) : null;
    const sameOwner = reservation?.agent === agent && reservation?.token === token;
    const now = Date.now();
    const status = rows[row - 1][statusColumn];
    const activeReservation = reservation?.state === 'reserved' && reservation.expiresAt > now;

    if (action === 'reserve') {
      if (sameOwner && reservation.state === 'prepared') {
        return { ok: true, state: 'prepared' };
      }
      if (!['Nowa', 'Do rozważenia', 'Zatwierdzona'].includes(status)) {
        return { ok: false, reason: 'not-eligible' };
      }
      if (reservation && (reservation.state !== 'reserved' || (activeReservation && !sameOwner))) {
        return { ok: false, reason: reservation.state };
      }
      cell.setValue(JSON.stringify({ agent, token, state: 'reserved', updatedAt: now,
        expiresAt: now + 15 * 60 * 1000 }));
      SpreadsheetApp.flush();
      return { ok: true, state: 'reserved' };
    }

    if (!sameOwner) return { ok: false, reason: 'not-owner' };
    let next;
    if (action === 'prepare' && (activeReservation || reservation.state === 'prepared') &&
        ['Nowa', 'Do rozważenia', 'Oczekuje na zatwierdzenie', 'Zatwierdzona'].includes(status)) {
      next = 'prepared';
    }
    if (action === 'start' && (activeReservation || reservation.state === 'prepared') &&
        status === 'Zatwierdzona') {
      next = 'sending';
    }
    if (action === 'sent' && ['sending', 'review', 'sent'].includes(reservation.state)) next = 'sent';
    if (action === 'review' && ['sending', 'review'].includes(reservation.state)) next = 'review';
    if (action === 'release' && ['reserved', 'prepared'].includes(reservation.state)) next = 'released';
    if (!next) return { ok: false, reason: reservation.state };

    if (next === 'released') cell.clearContent();
    else cell.setValue(JSON.stringify({ agent, token, state: next, updatedAt: now }));
    SpreadsheetApp.flush();
    return { ok: true, state: next };
  } finally {
    lock.releaseLock();
  }
}
