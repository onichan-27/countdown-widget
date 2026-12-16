(() => {
  const C = window.Core, api = window.api, $ = id => document.getElementById(id);
  const LOOKS = [['', 'Match the name'], ['exam', 'Exam'], ['birthday', 'Birthday'], ['newyear', 'New Year'], ['travel', 'Trip'], ['festival', 'Festival or wedding'],
                 ['match', 'Football'], ['cricket', 'Cricket'], ['show', 'Movie or concert'], ['deadline', 'Deadline'], ['calendar', 'Calendar']];
  $('look').innerHTML = LOOKS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');

  let rows = [], editing = null, removed = null;   // editing: the event being changed, or null for a new one
  const same = (a, b) => a && b && a.name === b.name && a.date === b.date && (a.theme || '') === (b.theme || '');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  async function readList() {
    const { text } = await api.readEvents();
    const list = C.decode(text);
    if (!list) { $('message').textContent = 'The events file has a typo, so nothing was changed. Fix it with Open events file.'; return null; }
    return list;
  }
  async function writeList(list) {
    const r = await api.writeEvents(list);
    if (!r.ok) { $('message').textContent = 'Couldn’t save: ' + r.error; return false; }
    $('message').textContent = '';
    await reload();
    return true;
  }

  async function reload() {
    const list = await readList(); if (!list) return;
    rows = list.map(e => ({ event: e, when: C.parseDate(e.date) })).sort((a, b) => (a.when || 1e15) - (b.when || 1e15));
    render();
  }

  function render() {
    const now = new Date();
    $('list').innerHTML = rows.map((r, i) => {
      const t = C.pickTheme(r.event.name, r.event.theme), passed = r.when && r.when <= now;
      return `<li class="${same(r.event, editing) ? 'editing' : ''}"><span class="swatch" style="background:${t.id === 'calendar' ? '#D3321F' : t.paper}"></span>
        <div class="info"><b>${esc(r.event.name)}</b><span>${r.when ? C.pretty(r.when) + (passed ? ', passed' : '') : 'Date not understood'}</span></div>
        <button type="button" data-edit="${i}" title="Edit" aria-label="Edit ${esc(r.event.name)}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5l3 3L5 14H2v-3z"/></svg></button>
        <button type="button" data-del="${i}" title="Delete" aria-label="Delete ${esc(r.event.name)}"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.5 7v4M9.5 7v4"/></svg></button></li>`;
    }).join('');
    $('emptyMsg').hidden = rows.length > 0;
    $('undo').hidden = !removed;
    if (removed) $('undoText').textContent = 'Deleted ' + removed.event.name;
    $('formTitle').textContent = editing ? 'Edit event' : 'New event';
    $('save').textContent = editing ? 'Save Changes' : 'Add Event';
    $('cancel').hidden = !editing;
    validate();
  }

  function formDate() { return $('date').value && $('time').value ? C.parseDate($('date').value + ' ' + $('time').value) : null; }
  function validate() {
    const name = $('name').value.trim(), when = formDate();
    $('save').disabled = !(name && when && when > new Date());
    $('hint').textContent = name && when && when <= new Date() ? 'Pick a later time' : '';
  }

  function startNew() {
    editing = null;
    $('name').value = ''; $('look').value = '';
    const tomorrow = C.stamp(new Date(Date.now() + 86400000)).slice(0, 10);
    $('date').value = tomorrow; $('time').value = '09:00';
    render();
  }
  function startEdit(r) {
    editing = r.event;
    $('name').value = r.event.name;
    $('look').value = C.THEME_IDS.includes((r.event.theme || '').toLowerCase()) ? r.event.theme.toLowerCase() : '';
    const s = C.stamp(r.when || new Date(Date.now() + 86400000)); $('date').value = s.slice(0, 10); $('time').value = s.slice(11);
    render(); $('name').focus();
  }

  $('form').addEventListener('submit', async e => {
    e.preventDefault(); validate(); if ($('save').disabled) return;
    const list = await readList(); if (!list) return;
    const ev = { name: $('name').value.trim(), date: C.stamp(formDate()) };
    if ($('look').value) ev.theme = $('look').value;
    const i = editing ? list.findIndex(x => same(x, editing)) : -1;
    if (i >= 0) list[i] = ev; else list.push(ev);
    if (await writeList(list)) { removed = null; startNew(); }
  });
  $('cancel').onclick = startNew;
  for (const id of ['name', 'date', 'time']) $(id).addEventListener('input', validate);
  $('list').addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit !== undefined) return startEdit(rows[+b.dataset.edit]);
    const r = rows[+b.dataset.del], list = await readList(); if (!list) return;
    const i = list.findIndex(x => same(x, r.event)); if (i < 0) return;
    list.splice(i, 1);
    if (await writeList(list)) { removed = { event: r.event, index: i }; if (same(r.event, editing)) startNew(); else render(); }
  });
  $('undoBtn').onclick = async () => {
    const list = await readList(); if (!list || !removed) return;
    list.splice(Math.min(removed.index, list.length), 0, removed.event);
    if (await writeList(list)) { removed = null; render(); }
  };
  $('openFile').onclick = () => api.openFile();
  api.onFileChanged(() => reload());   // the file was changed by hand

  reload().then(startNew);
})();
