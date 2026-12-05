// Static page; all item data is inserted with textContent on the client.
export function reviewPage(nonce: string, token: string) {
  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="review-token" content="${token}">
<title>Przegląd CV</title>
<style nonce="${nonce}">
:root{color-scheme:light dark;--bg:#f5f6f8;--card:#fff;--text:#1d2330;--muted:#5d6676;--line:#dfe3ea;--ok:#167a3e;--fix:#a35b00;--no:#b3261e;--accent:#2f5bd3}
@media (prefers-color-scheme:dark){:root{--bg:#14171d;--card:#1d2129;--text:#e8ebf1;--muted:#a2aab8;--line:#2f3541}}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text)}
header{position:sticky;top:0;z-index:2;background:var(--card);border-bottom:1px solid var(--line);padding:14px 24px;display:flex;align-items:center;gap:16px}
header h1{font-size:18px;margin:0}.count{color:var(--muted)}main{max-width:1100px;margin:0 auto;padding:24px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:20px}
.head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.title{font-size:17px;font-weight:650;margin:0}
.meta{color:var(--muted);font-size:13px}.badge{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:1px 9px;font-size:12px;margin-left:6px}
.risks{margin:8px 0 0;padding-left:20px;color:var(--fix)}.history{margin-top:10px;font-size:13px;color:var(--muted)}
.history li{margin:2px 0}.summary{white-space:pre-wrap;margin:10px 0 0}
iframe{width:100%;height:72vh;border:1px solid var(--line);border-radius:8px;margin-top:14px;background:#fff}
.actions{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap}
button,.link{font:inherit;border-radius:8px;padding:8px 16px;border:1px solid var(--line);background:var(--card);color:var(--text);cursor:pointer;text-decoration:none}
button:disabled{opacity:.5;cursor:wait}.accept{background:var(--ok);border-color:var(--ok);color:#fff}
.fix{border-color:var(--fix);color:var(--fix)}.reject{border-color:var(--no);color:var(--no)}
.empty{text-align:center;color:var(--muted);padding:48px 0}.decided{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-top:1px solid var(--line);font-size:14px}
.st-accept{color:var(--ok)}.st-fix{color:var(--fix)}.st-reject{color:var(--no)}
dialog{border:1px solid var(--line);border-radius:12px;padding:20px;width:min(560px,92vw);background:var(--card);color:var(--text)}
dialog::backdrop{background:#0008}textarea{width:100%;min-height:140px;font:inherit;padding:10px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text)}
.changes{margin:10px 0 0;padding:10px 14px 10px 30px;border-left:3px solid var(--accent);background:var(--bg);border-radius:6px}
.changes-title{font-size:13px;font-weight:600;margin:12px 0 0}.hint{margin-left:auto;font-size:12px;color:var(--muted)}
kbd{border:1px solid var(--line);border-radius:4px;padding:0 5px;font:12px ui-monospace,monospace}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}.chips button{padding:4px 10px;font-size:13px;border-radius:99px}
.q{border-left:3px solid var(--fix)}.q textarea{min-height:70px;margin-top:8px}.q .actions{margin-top:8px}
.packet dt{font-weight:600;margin-top:8px}.packet dd{margin:2px 0 0;white-space:pre-wrap}
details summary{cursor:pointer;font-weight:600}.letter{white-space:pre-wrap;margin-top:8px}
.bank-row{display:flex;gap:12px;justify-content:space-between;padding:8px 0;border-top:1px solid var(--line)}
.bank-row .a{white-space:pre-wrap;color:var(--muted)}.bank-row button{padding:4px 10px;font-size:13px}
.error{color:var(--no);min-height:1.5em;margin:6px 0 0}#toast{position:fixed;bottom:20px;right:20px;background:var(--text);color:var(--bg);padding:10px 16px;border-radius:8px;display:none}
</style>
</head>
<body>
<header><h1>Przegląd CV od agentów</h1><span class="count" id="count"></span><span class="hint">Pierwsze CV: <kbd>A</kbd> akceptuj · <kbd>P</kbd> popraw · <kbd>N</kbd> nie wysyłaj</span></header>
<main>
<section id="questions"></section>
<section id="pending"></section>
<details class="card" id="bank-card"><summary>Bank odpowiedzi do formularzy (<span id="bank-count">0</span>)</summary><div id="bank"></div></details>
<section class="card" id="history-card"><h2 class="title">Ostatnie decyzje</h2><div id="decided"></div></section>
</main>
<dialog id="dialog">
<form method="dialog" id="dialog-form">
<h2 class="title" id="dialog-title"></h2>
<p class="meta" id="dialog-help"></p>
<div class="chips" id="dialog-chips"></div>
<textarea id="dialog-text" maxlength="4000"></textarea>
<p class="error" id="dialog-error"></p>
<div class="actions"><button type="submit" id="dialog-ok"></button><button type="button" id="dialog-cancel">Anuluj</button></div>
</form>
</dialog>
<div id="toast" role="status"></div>
<script nonce="${nonce}">
(function () {
  var token = document.querySelector('meta[name="review-token"]').content;
  var labels = { accept: 'Zaakceptowane', fix: 'Do poprawy', reject: 'Oferta odrzucona' };
  var last = '';
  var drafts = {};
  async function post(path, body) {
    var r = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Review-Token': token },
      body: JSON.stringify(body)
    });
    var data = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(data.error || 'Nie udało się zapisać');
    return data;
  }
  function answerBox(question, initial, onSaved, label) {
    var wrap = el('div');
    var t = el('textarea'); t.value = drafts[question] !== undefined ? drafts[question] : (initial || '');
    t.setAttribute('aria-label', 'Odpowiedź: ' + question);
    t.addEventListener('input', function () { drafts[question] = t.value; });
    var row = el('div', 'actions');
    var save = el('button', 'accept', label || 'Zapisz odpowiedź');
    save.addEventListener('click', async function () {
      if (!t.value.trim()) { toast('Wpisz odpowiedź'); return; }
      save.disabled = true;
      try {
        await post('/api/answer', { question: question, answer: t.value.trim() });
        delete drafts[question];
        toast('Zapisano — agenci użyją tej odpowiedzi');
        if (onSaved) onSaved();
        await load(true);
      } catch (e) { toast(e.message); save.disabled = false; }
    });
    row.appendChild(save);
    wrap.appendChild(t); wrap.appendChild(row);
    return wrap;
  }
  function renderQuestions(questions) {
    var box = document.getElementById('questions'); box.replaceChildren();
    if (!questions.length) return;
    var asked = questions.filter(function (q) { return q.askedBy; });
    var profile = questions.filter(function (q) { return !q.askedBy; });
    asked.forEach(function (q) {
      var c = el('article', 'card q');
      c.appendChild(el('h2', 'title', q.question));
      c.appendChild(el('div', 'meta', ['Pyta ' + q.askedBy, q.offerId ? 'oferta ' + q.offerId : '', q.context].filter(Boolean).join(' · ')));
      c.appendChild(answerBox(q.question));
      box.appendChild(c);
    });
    if (profile.length) {
      var d = el('details', 'card q');
      if (!asked.length && !document.querySelector('#pending article')) d.open = true;
      d.appendChild(el('summary', null, 'Dane do formularzy — uzupełnij raz (' + profile.length + ')'));
      d.appendChild(el('p', 'meta', profile[0].context));
      profile.forEach(function (q) {
        var row = el('div', 'section-space');
        row.appendChild(el('p', 'changes-title', q.question));
        row.appendChild(answerBox(q.question));
        d.appendChild(row);
      });
      box.appendChild(d);
    }
  }
  function renderBank(answers) {
    document.getElementById('bank-count').textContent = answers.length;
    var bank = document.getElementById('bank'); bank.replaceChildren();
    if (!answers.length) bank.appendChild(el('p', 'meta', 'Brak zapisanych odpowiedzi.'));
    answers.forEach(function (a) {
      var row = el('div', 'bank-row');
      var left = el('div');
      left.appendChild(el('div', null, a.question));
      left.appendChild(el('div', 'a', a.answer));
      var right = el('div', 'actions');
      var edit = el('button', null, 'Edytuj');
      edit.addEventListener('click', function () {
        left.replaceChildren(el('div', null, a.question), answerBox(a.question, a.answer, null, 'Zapisz zmianę'));
        edit.remove();
      });
      var del = el('button', 'reject', 'Usuń');
      del.addEventListener('click', async function () {
        if (!confirm('Usunąć odpowiedź „' + a.question + '”?')) return;
        try { await post('/api/answer-delete', { question: a.question }); await load(true); } catch (e) { toast(e.message); }
      });
      right.appendChild(edit); right.appendChild(del);
      row.appendChild(left); row.appendChild(right);
      bank.appendChild(row);
    });
  }
  var dialog = document.getElementById('dialog');
  var pendingAction = null;
  var first = null;
  var chips = {
    fix: ['Skróć do jednej strony', 'Dodaj słowa kluczowe z ogłoszenia', 'Najbardziej pasujące doświadczenie na początek', 'Podkreśl umiejętności z wymagań', 'Usuń nieistotne doświadczenie', 'Popraw język i literówki'],
    reject: ['Za daleko', 'Wymagania za wysokie', 'Nie interesuje mnie to stanowisko', 'Za niskie wynagrodzenie', 'Zła forma zatrudnienia']
  };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function toast(text) {
    var t = document.getElementById('toast');
    t.textContent = text; t.style.display = 'block';
    setTimeout(function () { t.style.display = 'none'; }, 3500);
  }
  function latest(item) { return item.versions[item.versions.length - 1]; }
  function cvUrl(item, v) { return '/cv/' + encodeURIComponent(item.offerId) + '/' + v.version; }
  function when(iso) { return new Date(iso).toLocaleString('pl-PL'); }
  async function send(item, type, comment) {
    await post('/api/decide', { offerId: item.offerId, version: latest(item).version, type: type, comment: comment || '' });
    toast(labels[type] + ': ' + item.company + ' — agent zaktualizuje arkusz');
    await load(true);
  }
  function ask(item, type) {
    var fix = type === 'fix';
    document.getElementById('dialog-title').textContent = (fix ? 'Co poprawić? ' : 'Nie wysyłać? ') + item.company + ' · ' + item.title;
    document.getElementById('dialog-help').textContent = fix
      ? 'Opisz konkretne zmiany. Agent przygotuje nową wersję CV i wróci z nią tutaj.'
      : 'Oferta zostanie oznaczona w arkuszu jako „Oferta odrzucona”, a rezerwacja zwolniona. Powód jest opcjonalny.';
    var ok = document.getElementById('dialog-ok');
    ok.textContent = fix ? 'Wyślij uwagi' : 'Nie wysyłaj';
    ok.className = fix ? 'fix' : 'reject';
    var text = document.getElementById('dialog-text');
    text.value = ''; text.required = fix;
    var box = document.getElementById('dialog-chips'); box.replaceChildren();
    chips[type].forEach(function (c) {
      var b = el('button', null, c); b.type = 'button';
      b.addEventListener('click', function () {
        var v = text.value.trim();
        text.value = (v ? v + '\\n' : '') + (fix ? '- ' : '') + c;
        text.focus();
      });
      box.appendChild(b);
    });
    text.placeholder = fix ? 'Np. skróć podsumowanie, podkreśl doświadczenie w logistyce…' : 'Powód (opcjonalnie)';
    document.getElementById('dialog-error').textContent = '';
    pendingAction = { item: item, type: type };
    dialog.showModal(); text.focus();
  }
  document.getElementById('dialog-cancel').addEventListener('click', function () { dialog.close(); });
  document.getElementById('dialog-text').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); document.getElementById('dialog-form').requestSubmit(); }
  });
  document.addEventListener('keydown', function (ev) {
    if (dialog.open || !first || ev.metaKey || ev.ctrlKey || ev.altKey || /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
    var k = ev.key.toLowerCase();
    if (k === 'a') { ev.preventDefault(); send(first, 'accept').catch(function (e) { toast(e.message); }); }
    if (k === 'p') { ev.preventDefault(); ask(first, 'fix'); }
    if (k === 'n') { ev.preventDefault(); ask(first, 'reject'); }
  });
  document.getElementById('dialog-form').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var text = document.getElementById('dialog-text').value.trim();
    var error = document.getElementById('dialog-error');
    if (pendingAction.type === 'fix' && !text) { error.textContent = 'Opisz, co poprawić.'; return; }
    var ok = document.getElementById('dialog-ok'); ok.disabled = true;
    try { await send(pendingAction.item, pendingAction.type, text); dialog.close(); }
    catch (e) { error.textContent = e.message; }
    finally { ok.disabled = false; }
  });
  function card(item) {
    var v = latest(item);
    var c = el('article', 'card');
    var head = el('div', 'head');
    var left = el('div');
    var t = el('h2', 'title', item.company + ' · ' + item.title);
    t.appendChild(el('span', 'badge', 'wersja ' + v.version));
    t.appendChild(el('span', 'badge', item.agent));
    left.appendChild(t);
    left.appendChild(el('div', 'meta', [item.location, 'ID ' + item.offerId, 'przygotowano ' + when(v.createdAt)].filter(Boolean).join(' · ')));
    head.appendChild(left);
    if (item.url) {
      var a = el('a', 'link', 'Ogłoszenie ↗'); a.href = item.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      head.appendChild(a);
    }
    c.appendChild(head);
    if (item.summary) c.appendChild(el('p', 'summary', item.summary));
    if (v.changes && v.changes.length) {
      c.appendChild(el('p', 'changes-title', 'Co zmieniono w CV' + (v.version > 1 ? ' (wersja ' + v.version + ')' : '')));
      var ch = el('ul', 'changes');
      v.changes.forEach(function (x) { ch.appendChild(el('li', null, x)); });
      c.appendChild(ch);
    }
    if (v.formAnswers && v.formAnswers.length) {
      c.appendChild(el('p', 'changes-title', 'Odpowiedzi do formularza (zatwierdzasz razem z CV)'));
      var dl = el('dl', 'packet changes');
      v.formAnswers.forEach(function (x) { dl.appendChild(el('dt', null, x.question)); dl.appendChild(el('dd', null, x.answer)); });
      c.appendChild(dl);
    }
    if (v.coverLetter) {
      var letter = el('details');
      letter.appendChild(el('summary', 'changes-title', 'List motywacyjny'));
      letter.appendChild(el('div', 'letter', v.coverLetter));
      c.appendChild(letter);
    }
    if (item.risks.length) {
      var ul = el('ul', 'risks');
      item.risks.forEach(function (r) { ul.appendChild(el('li', null, r)); });
      c.appendChild(ul);
    }
    var earlier = item.versions.filter(function (x) { return x.decision && x.decision.type === 'fix'; });
    if (earlier.length) {
      var h = el('ul', 'history');
      earlier.forEach(function (x) { h.appendChild(el('li', null, 'Uwagi do wersji ' + x.version + ': ' + x.decision.comment)); });
      c.appendChild(h);
    }
    if (/\\.pdf$/.test(v.file)) {
      var f = el('iframe'); f.src = cvUrl(item, v); f.title = 'CV ' + item.company; f.loading = 'lazy';
      c.appendChild(f);
    }
    var actions = el('div', 'actions');
    var accept = el('button', 'accept', 'Akceptuj');
    accept.addEventListener('click', async function () {
      accept.disabled = true;
      try { await send(item, 'accept'); } catch (e) { toast(e.message); accept.disabled = false; }
    });
    var fix = el('button', 'fix', 'Popraw…');
    fix.addEventListener('click', function () { ask(item, 'fix'); });
    var reject = el('button', 'reject', 'Nie wysyłaj');
    reject.addEventListener('click', function () { ask(item, 'reject'); });
    var open = el('a', 'link', /\\.pdf$/.test(v.file) ? 'Otwórz PDF' : 'Pobierz DOCX');
    open.href = cvUrl(item, v); open.target = '_blank'; open.rel = 'noopener';
    [accept, fix, reject, open].forEach(function (b) { actions.appendChild(b); });
    c.appendChild(actions);
    return c;
  }
  function render(data) {
    var items = data.items;
    var pending = items.filter(function (i) { return !latest(i).decision; })
      .sort(function (a, b) { return latest(a).createdAt.localeCompare(latest(b).createdAt); });
    var decided = items.filter(function (i) { return latest(i).decision; })
      .sort(function (a, b) { return latest(b).decision.decidedAt.localeCompare(latest(a).decision.decidedAt); })
      .slice(0, 30);
    var asked = (data.questions || []).filter(function (q) { return q.askedBy; }).length;
    var todo = pending.length + asked;
    document.getElementById('count').textContent = todo ? 'Do decyzji: ' + pending.length + (asked ? ' · pytania: ' + asked : '') : 'Wszystko przejrzane';
    document.title = (todo ? '(' + todo + ') ' : '') + 'Przegląd CV';
    first = pending[0] || null;
    var p = document.getElementById('pending'); p.replaceChildren();
    if (!pending.length) p.appendChild(el('div', 'card empty', 'Brak CV do przejrzenia. Strona odświeża się automatycznie.'));
    pending.forEach(function (i) { p.appendChild(card(i)); });
    var d = document.getElementById('decided'); d.replaceChildren();
    document.getElementById('history-card').hidden = !decided.length;
    decided.forEach(function (i) {
      var dec = latest(i).decision;
      var row = el('div', 'decided');
      row.appendChild(el('span', null, i.company + ' · ' + i.title + ' (v' + latest(i).version + ')' + (dec.comment ? ' — ' + dec.comment : '')));
      var r = i.reservation;
      var progress = r && r.state === 'sent' ? 'wysłano'
        : r && (r.state === 'sending' || r.state === 'unclear') ? 'wysyłka w toku (' + r.agent + ')'
        : dec.ackedAt ? 'arkusz zaktualizowany' : 'czeka na agenta';
      row.appendChild(el('span', 'st-' + dec.type, labels[dec.type] + ' · ' + progress));
      d.appendChild(row);
    });
  }
  async function load(force) {
    if (dialog.open && !force) return;
    // Do not rebuild the page while the candidate is typing an answer.
    if (!force && document.activeElement && document.activeElement.tagName === 'TEXTAREA') return;
    try {
      var r = await fetch('/api/items', { cache: 'no-store' });
      var text = await r.text();
      if (text === last && !force) return;
      last = text;
      var data = JSON.parse(text);
      render(data);
      renderQuestions(data.questions || []);
      renderBank(data.answers || []);
    } catch (e) { document.getElementById('count').textContent = 'Serwer przeglądu jest niedostępny'; }
  }
  load(true);
  setInterval(function () { load(false); }, 5000);
})();
</script>
</body>
</html>`;
}
