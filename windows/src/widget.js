(() => {
  const C = window.Core, api = window.api;
  const stack = document.getElementById('stack');
  let list = [], fileProblem = null, k = 1, signature = '', clockEls = [];

  const ff = f => `font-family:${f.family},sans-serif;font-weight:${f.weight}`;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function clock(theme, size, now, when) {
    return `<div class="clock" style="${ff(theme.name)};font-size:${size}px;color:${theme.text};gap:${size * 0.3}px" data-when="${when.getTime()}">` +
      ['h', 'm', 's'].map(u => `<span class="unit"><span class="digits" data-u="${u}"></span><span style="font-size:${size * 0.72}px;color:${theme.soft}">${u}</span></span>`).join('') + '</div>';
  }

  function hero(e) {
    const t = e.theme, cal = t.id === 'calendar', w = cal ? 254 : t.id === 'exam' ? 190 : 160;
    const nameFont = t.titleFont || t.name, nameSize = t.titleFont ? t.titleSize : 16;
    return `<div class="card hero" data-art="${e.id}" style="background:${t.paper}"><canvas></canvas>
      <div class="inner" style="padding:${t.top}px 0 ${t.id === 'travel' ? 20 : 15}px ${t.left}px;color:${t.text}">
        <div class="name" style="${ff(nameFont)};font-size:${nameSize}px;width:${w}px;color:${cal ? '#fff' : t.text}">${esc(e.name)}</div>
        <div class="date" style="${ff(t.name)};font-size:12px;color:${t.soft};padding-top:${cal ? 13 : t.titleFont ? 5 : 2}px">${C.pretty(e.when)}</div>
        <div class="grow"></div>
        <div class="numrow"><div class="num" data-when="${e.when.getTime()}">
          <b style="${ff(t.number)};font-size:${t.numberSize}px;color:${t.id === 'exam' ? t.soft : t.text}" data-days></b>
          <span style="${ff(t.name)};font-size:17px" data-daylabel></span></div></div>
        <div class="grow"></div>
        ${clock(t, 18, null, e.when)}
      </div></div>`;
  }
  function strip(e) {
    const t = e.theme;
    return `<div class="card strip" style="background:${t.paper};color:${t.text}">
      <div style="${ff(t.name)};font-size:13px;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</div>
      <div class="row"><span style="${ff(t.name)};font-size:15px" class="num2" data-when="${e.when.getTime()}"></span>${clock(t, 13, null, e.when)}</div></div>`;
  }

  function compute() {
    const r = C.upcoming(list, new Date());
    return { events: r.events, problem: fileProblem || r.problem };
  }

  function build(state) {
    const ev = state.events;
    let html = ev.length ? hero(ev[0]) : `<div class="card empty" id="empty"><b>No upcoming events</b><span>Click here to add one.</span></div>`;
    ev.slice(1, 6).forEach(e => { html += strip(e); });
    if (ev.length > 6) html += `<div class="note">${ev.length - 6} more</div>`;
    if (state.problem) html += `<div class="note">${esc(state.problem)}</div>`;
    html += `<div class="plus" title="Add event" role="button" aria-label="Add event"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 1v12M1 7h12" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg></div>
             <div class="grip" title="Drag to resize"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M14 5L5 14M14 9l-5 5" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></svg></div>`;
    stack.innerHTML = html;
    const hero0 = stack.querySelector('.hero');
    if (hero0) {
      const e = ev[0], cv = hero0.querySelector('canvas'), dpr = window.devicePixelRatio || 1;
      cv.width = Math.ceil(290 * k * dpr); cv.height = Math.ceil(184 * k * dpr);
      // Fonts used inside the artwork load lazily, so ask for them before drawing.
      Promise.all(["700 9px Jost", "800 19px 'Roboto Slab'", "600 11px 'Barlow Condensed'"].map(f => document.fonts.load(f)))
        .then(() => { if (cv.isConnected) window.drawArt(cv.getContext('2d'), e.theme, e.when, 290, 184, k, dpr); });
    }
    stack.querySelector('.plus').onclick = () => api.openEvents();
    stack.querySelector('.grip').onmousedown = ev2 => { ev2.stopPropagation(); ev2.preventDefault(); api.resizeStart(); };
    const emp = document.getElementById('empty'); if (emp) emp.onclick = () => api.openEvents();
  }

  function tick() {
    const now = new Date();
    for (const n of stack.querySelectorAll('[data-when]')) {
      const s = C.split(new Date(+n.dataset.when), now);
      if (n.classList.contains('clock')) {
        n.querySelector('[data-u=h]').textContent = s.h; n.querySelector('[data-u=m]').textContent = s.m; n.querySelector('[data-u=s]').textContent = s.s;
      } else if (n.classList.contains('num')) {
        n.querySelector('[data-days]').textContent = s.days; n.querySelector('[data-daylabel]').textContent = s.days === 1 ? 'day' : 'days';
      } else n.textContent = `${s.days} ${s.days === 1 ? 'day' : 'days'}`;
    }
  }

  function refresh() {
    const state = compute();
    const sig = JSON.stringify([k, state.problem, state.events.map(e => [e.id, e.name, e.when.getTime(), e.theme.id])]);
    if (sig !== signature) { signature = sig; build(state); reportSize(); }
    tick();
  }

  let lastSize = '';
  function reportSize() {
    document.fonts.ready.then(() => {
      stack.style.transform = `scale(${k})`;
      const size = [Math.round(290 * k), Math.ceil(stack.offsetHeight * k)];
      if (size.join() !== lastSize) { lastSize = size.join(); api.sendSize(size[0], size[1]); }
    });
  }

  function setScale(s) { k = s; signature = ''; refresh(); }

  api.onEvents(({ text, error }) => {
    if (error) { fileProblem = 'Can’t read events.json'; }
    else { const l = C.decode(text); if (l) { list = l; fileProblem = null; } else fileProblem = 'events.json has a typo'; }
    refresh();
  });
  api.onScale(setScale);

  // Moving, the menu and opening the Events window all go through the main process.
  document.addEventListener('mousedown', e => { if (e.button === 0 && !e.target.closest('.plus, .grip, .empty')) api.dragStart(); });
  window.addEventListener('mouseup', () => api.mouseUp());
  window.addEventListener('blur', () => api.mouseUp());
  document.addEventListener('contextmenu', e => { e.preventDefault(); api.menu(); });
  document.addEventListener('dblclick', e => { if (!e.target.closest('.grip')) api.openEvents(); });

  api.getScale().then(s => { k = s; setInterval(refresh, 1000); refresh(); });
})();
