// Drives the Events window like a person would, then checks the file. Run: npm run selftest
const fs = require('fs');
module.exports = async ({ app, getWidget, openEvents, getEvents, eventsPath }) => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const read = () => JSON.parse(fs.readFileSync(eventsPath, 'utf8'));
  const fail = m => { console.log('FAIL', m); app.exit(1); };
  fs.writeFileSync(eventsPath, '[ { "name": "Sample Exam", "date": "2027-02-06 09:30" }, ]');
  await wait(1500);
  openEvents(); await wait(1500);
  const w = getEvents(), js = c => w.webContents.executeJavaScript(c);
  const fill = (name, date, time, look) => js(`(() => { const s = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); };
    s('name', ${JSON.stringify(name)}); s('date', '${date}'); s('time', '${time}'); document.getElementById('look').value = '${look}'; })()`);
  const submit = () => js(`(() => { const b = document.getElementById('save'); const off = b.disabled; document.getElementById('form').requestSubmit(); return off; })()`);

  await fill('Riya\'s "big" birthday', '2027-03-01', '18:30', ''); let off = await submit(); await wait(600);
  let list = read(); if (off || list.length !== 2 || list[1].name !== 'Riya\'s "big" birthday' || list[1].date !== '2027-03-01 18:30') return fail('add: ' + JSON.stringify(list));
  console.log('added   ', JSON.stringify(list[1]));

  await fill('Past', '2020-01-01', '10:00', ''); off = await submit(); await wait(300);
  if (!off || read().length !== 2) return fail('a past date was accepted');
  console.log('past date refused: ok');
  await fill('', '2027-03-01', '18:30', ''); off = await submit();
  if (!off) return fail('an empty name was accepted');
  console.log('empty name refused: ok');

  await js(`document.querySelector('[data-edit="1"]').click()`); await wait(300);
  await fill('Riya turns 20', '2027-03-02', '09:00', 'show'); await submit(); await wait(600);
  list = read(); if (list.length !== 2 || list[1].name !== 'Riya turns 20' || list[1].theme !== 'show') return fail('edit: ' + JSON.stringify(list));
  console.log('edited  ', JSON.stringify(list[1]));

  await js(`document.querySelector('[data-del="0"]').click()`); await wait(600);
  list = read(); if (list.length !== 1) return fail('delete: ' + JSON.stringify(list));
  const bar = await js(`!document.getElementById('undo').hidden`); if (!bar) return fail('no undo bar');
  await js(`document.getElementById('undoBtn').click()`); await wait(600);
  list = read(); if (list.length !== 2 || list[0].name !== 'Sample Exam' && list[1].name !== 'Sample Exam') return fail('undo: ' + JSON.stringify(list));
  console.log('deleted and undone: ok');

  // The widget picks up a change made by hand in a text editor
  fs.writeFileSync(eventsPath, '[ { "name": "By hand", "date": "2028-01-01 00:00" } ]'); await wait(2500);
  const shown = await getWidget().webContents.executeJavaScript('document.body.innerText');
  if (!shown.includes('By hand')) return fail('widget did not notice the edit: ' + shown);
  console.log('widget follows a hand edit: ok');
  fs.writeFileSync(eventsPath, '[{'); await wait(2500);
  const typo = await getWidget().webContents.executeJavaScript('document.body.innerText');
  if (!typo.includes('By hand') || !typo.includes('typo')) return fail('typo handling: ' + typo);
  console.log('typo keeps the last good list and says so: ok');
  console.log('SELFTEST PASSED'); app.exit(0);
};
