// The artwork behind each card, drawn on a canvas. A port of the Mac version's drawing code, in design pixels
// (a card is 290 x 184 at normal size).
(function () {
  const TAU = Math.PI * 2, rad = d => d * Math.PI / 180;

  function drawArt(ctx, theme, when, w, h, k, dpr) {
    ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    (ART[theme.id] || month)(ctx, w, h, theme, when);
    if (theme.id === 'show') { // the ticket's two bites
      ctx.globalCompositeOperation = 'destination-out';
      for (const y of [0, h]) { ctx.beginPath(); ctx.arc(w - 78, y, 8, 0, TAU); ctx.fill(); }
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  // ---- helpers ----
  const fill = (g, c) => { g.fillStyle = c; g.fill(); };
  function circle(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, TAU); fill(g, c); }
  function rrect(g, x, y, w, h, r, keepPath) {
    r = Math.min(r || 0, w / 2, h / 2);
    if (!keepPath) g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function box(g, x, y, w, h, c, r) { rrect(g, x, y, w, h, r); fill(g, c); }
  function poly(g, pts, c) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); fill(g, c); }
  function stroke(g, c, lw, cap) { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = cap || 'butt'; g.stroke(); }
  function line(g, x1, y1, x2, y2, c, lw, cap) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); stroke(g, c, lw, cap); }

  // ---- exam: a squared notebook page at night, with a pencil underlining the days left ----
  function pencil(g, tx, ty, angle) {
    g.save(); g.translate(tx, ty); g.rotate(rad(angle));
    const r = 14, wood = -36;
    box(g, -r, -520, r * 2, 520 + wood, '#FFB81F');
    box(g, -r, -520, 8, 520 + wood, '#FFD566');
    box(g, r - 8, -520, 8, 520 + wood, '#E08A00');
    g.beginPath(); g.moveTo(-r, wood - 1);
    for (let i = 0; i < 3; i++) { const a = -r + i * r * 2 / 3, b = a + r * 2 / 3; g.quadraticCurveTo((a + b) / 2, wood - 12, b, wood - 1); }
    g.lineTo(0, 0); g.closePath(); fill(g, '#F6DDB3');
    poly(g, [[-4.7, -12], [4.7, -12], [0, 0]], '#FF6A4D');
    g.restore();
  }
  function notebook(g, w, h) {
    for (let x = 11; x < w; x += 11) line(g, x, 0, x, h, '#1B4261', 0.7);
    for (let y = 8; y < h; y += 11) line(g, 0, y, w, y, '#1B4261', 0.7);
    line(g, 22, 0, 22, h, '#FF6A4D', 1.6);
    const tipX = w - 60, tipY = h - 46;
    g.beginPath(); g.moveTo(33, h - 43); g.bezierCurveTo(w * 0.33, h - 51, w * 0.55, h - 38, tipX, tipY);
    stroke(g, '#FF6A4D', 3.2, 'round');
    pencil(g, tipX, tipY, 24);
  }

  // ---- birthday: a wrapped present ----
  function present(g, w, h) {
    const print = '#A80F3D', gold = '#FFC02E', shade = '#E39A0B', deep = '#B87400';
    for (let row = 0; row < 7; row++) for (let col = 0; col < 11; col++) {
      const x = col * 30 + (row % 2 === 0 ? 8 : 23), y = row * 29 + 10;
      g.save(); g.translate(x, y); g.rotate(rad((row * 47 + col * 71) % 180));
      switch ((row + col * 2) % 3) {
        case 0: circle(g, 0, 0, 3.4, print); break;
        case 1: box(g, -6, -1.8, 12, 3.6, print, 1.8); break;
        default: poly(g, [[-4.5, 4], [4.5, 4], [0, -4.5]], print);
      }
      g.restore();
    }
    const x = w - 66, y = 74;
    box(g, x - 14, 0, 28, h, gold); box(g, x - 14, 0, 4, h, shade); box(g, x + 10, 0, 4, h, shade);
    for (const side of [-1, 1]) {
      const p = (dx, dy) => [x + dx * side, y + dy];
      let a;
      g.beginPath(); g.moveTo(...p(2, 2)); a = p(26, 26); g.quadraticCurveTo(...a, ...p(34, 66));
      g.lineTo(...p(38, 50)); g.lineTo(...p(52, 54)); g.quadraticCurveTo(...p(38, 12), ...p(6, -4)); g.closePath(); fill(g, shade);
      g.beginPath(); g.moveTo(...p(0, 0)); g.bezierCurveTo(...p(14, -30), ...p(34, -48), ...p(52, -34));
      g.bezierCurveTo(...p(66, -16), ...p(44, 16), ...p(0, 4)); g.closePath(); fill(g, gold);
      g.beginPath(); g.moveTo(...p(12, -5)); g.bezierCurveTo(...p(22, -22), ...p(36, -34), ...p(45, -26));
      g.bezierCurveTo(...p(52, -12), ...p(32, 2), ...p(12, -5)); g.closePath(); fill(g, deep);
    }
    box(g, x - 11, y - 12, 22, 24, gold, 7);
    box(g, x - 4, y - 8, 2.5, 16, shade, 1.2); box(g, x + 2, y - 8, 2.5, 16, shade, 1.2);
  }

  // ---- new year ----
  function fireworks(g, w, h) {
    const gold = '#E3B65B', cream = '#F6EBCF', red = '#D9583B';
    function burst(x, y, r, rays, c) {
      for (let i = 0; i < rays; i++) {
        const a = i / rays * TAU, long = i % 2 === 0, e = long ? r : r * 0.68;
        const p = d => [x + Math.cos(a) * d, y + Math.sin(a) * d];
        const [x1, y1] = p(r * 0.24), [x2, y2] = p(e - 5), [tx, ty] = p(e);
        line(g, x1, y1, x2, y2, c, long ? 2 : 1.2, 'round');
        circle(g, tx, ty, long ? 2.2 : 1.4, c);
      }
    }
    burst(w - 72, 70, 54, 24, gold); burst(w - 25, 136, 27, 16, cream); burst(w - 108, 143, 20, 14, red);
  }

  // ---- travel: an airmail envelope ----
  function airmail(g, w, h, theme, when) {
    const red = '#C8372D', blue = '#1F4E8C', b = 9;
    g.save();
    g.beginPath(); g.rect(0, 0, w, h); rrect(g, b, b, w - b * 2, h - b * 2, 15, true); g.clip('evenodd');
    let i = 0;
    for (let x = -h; x < w + h; x += 18, i++) poly(g, [[x, 0], [x + 10, 0], [x + 10 - h, h], [x - h, h]], i % 2 === 0 ? red : blue);
    g.restore();
    const sx = w - 84, sy = 23, sw = 60, sh = 72;
    box(g, sx, sy, sw, sh, '#E2D9BF');
    for (let i = 0; i <= 10; i++) for (const y of [sy, sy + sh]) circle(g, sx + i * 6, y, 1.8, theme.paper);
    for (let i = 0; i <= 12; i++) for (const x of [sx, sx + sw]) circle(g, x, sy + i * 6, 1.8, theme.paper);
    g.save(); g.beginPath(); g.rect(sx + 6, sy + 6, sw - 12, sh - 12); g.clip();
    box(g, sx, sy, sw, sh, '#F0B44C');
    circle(g, sx + 40, sy + 24, 8, red);
    poly(g, [[sx, sy + 60], [sx + 22, sy + 24], [sx + 46, sy + 60]], '#2F6F73');
    poly(g, [[sx + 22, sy + 24], [sx + 16, sy + 34], [sx + 21, sy + 31], [sx + 25, sy + 35], [sx + 29, sy + 34.5]], theme.paper);
    poly(g, [[sx + 24, sy + 60], [sx + 44, sy + 36], [sx + 64, sy + 60]], '#245457');
    box(g, sx, sy + 54, sw, 20, blue);
    g.restore();
    const px = sx - 2, py = sy + 72, ink = 'rgba(29,43,58,0.75)';
    for (const r of [22, 16]) { g.beginPath(); g.arc(px, py, r, 0, TAU); stroke(g, ink, 1.3); }
    const p = window.Core.istParts(when);
    g.fillStyle = theme.text; g.font = '700 8.5px Jost'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${p.d} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][p.mo - 1]}`, px, py + 0.5);
    for (let i = 0; i < 4; i++) {
      const y = py - 11 + i * 7;
      g.beginPath(); g.moveTo(px + 23, y);
      for (let k = 0; k < 3; k++) { const x = px + 23 + k * 18; g.bezierCurveTo(x + 6, y - 5, x + 12, y + 5, x + 18, y); }
      stroke(g, ink, 1.3);
    }
  }

  // ---- deadline: warning tape ----
  function tape(g, w, h, theme) {
    function strip(cx, cy, angle, base, bar) {
      g.save(); g.translate(cx, cy); g.rotate(rad(angle));
      g.beginPath(); g.rect(-320, -15, 640, 30); g.clip();
      box(g, -320, -15, 640, 30, base);
      for (let x = -340; x < 340; x += 34) poly(g, [[x, 15], [x + 17, 15], [x + 34, -15], [x + 17, -15]], bar);
      g.restore();
    }
    strip(w - 42, h / 2, 62, '#FFFFFF', theme.text); strip(w - 30, h / 2, -52, '#FFFFFF', '#D7301F');
  }

  // ---- festival: marigold garland and a diya ----
  function garland(g, w, h, theme) {
    const orange = '#F08A12', yellow = '#F7C52B', leaf = '#3F7A3A';
    const swags = Math.max(4, Math.round(w / 72)), span = w / swags;
    for (let s = 0; s < swags; s++) for (let i = 0; i <= 8; i++) {
      const t = i / 8, x = (s + t) * span, y = 3 + 4 * t * (1 - t) * 21;
      circle(g, x, y, 5.6, i % 2 === 0 ? orange : yellow); circle(g, x, y, 2, i % 2 === 0 ? yellow : orange);
    }
    for (let s = 1; s < swags; s++) { const x = s * span; poly(g, [[x - 5, 8], [x + 5, 8], [x, 25]], leaf); }
    const x = w - 60, y = h - 44;
    g.beginPath(); g.moveTo(x - 42, y - 3); g.quadraticCurveTo(x, y + 9, x + 42, y - 3); g.quadraticCurveTo(x, y + 54, x - 42, y - 3); fill(g, '#C9572B');
    for (let i = -2; i <= 2; i++) circle(g, x + i * 11, y + 12 - i * i * 1.4, 2.3, yellow);
    function flame(s, c) {
      g.beginPath(); g.moveTo(x, y + 2 - 52 * s);
      g.bezierCurveTo(x + 8 * s, y - 30 * s, x + 26 * s, y + 2, x, y + 2);
      g.bezierCurveTo(x - 26 * s, y + 2, x - 8 * s, y - 30 * s, x, y + 2 - 52 * s); fill(g, c);
    }
    flame(1, orange); flame(0.62, yellow); flame(0.3, theme.text);
  }

  // ---- match and cricket: the ground ----
  function mow(g, w, h) { for (let i = 0; i < 10; i += 2) box(g, i * w / 10, 0, w / 10, h, '#256236'); }
  function pitch(g, w, h) {
    mow(g, w, h);
    const chalk = 'rgba(255,255,255,0.9)', m = h / 2;
    rrect(g, -30, 8, w + 22, h - 16, 16); stroke(g, chalk, 2);
    g.beginPath(); g.rect(w - 70, m - 56, 62, 112); stroke(g, chalk, 2);
    g.beginPath(); g.rect(w - 32, m - 27, 24, 54); stroke(g, chalk, 2);
    circle(g, w - 50, m, 2.5, chalk);
    g.beginPath(); g.arc(w - 50, m, 34, rad(126), rad(234), false); stroke(g, chalk, 2);
  }
  function oval(g, w, h) {
    mow(g, w, h);
    const cx = w - 70, m = h / 2;
    g.save(); g.setLineDash([7, 5]); g.beginPath(); g.ellipse(cx, m, 58, 80, 0, 0, TAU); stroke(g, '#fff', 2); g.restore();
    box(g, cx - 13, m - 50, 26, 100, '#D9B77E');
    for (const s of [-1, 1]) {
      const y = m + 38 * s; line(g, cx - 13, y, cx + 13, y, '#fff', 1.5);
      for (let i = -1; i <= 1; i++) circle(g, cx + i * 4, y + 5 * s, 1.5, '#3B2414');
    }
    circle(g, cx + 27, m + 20, 6, '#B3261E');
    g.save(); g.setLineDash([1.5, 1.5]); line(g, cx + 23, m + 16, cx + 31, m + 24, '#fff', 1.2); g.restore();
  }

  // ---- show: a ticket ----
  function ticket(g, w, h, theme) {
    const x = w - 78;
    box(g, x, 0, 78, h, '#F9E3C4');
    g.save(); g.setLineDash([4, 4]); line(g, x, 12, x, h - 10, theme.text, 1.5); g.restore();
    const bars = [3, 1, 2, 4, 1, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 2, 4, 1, 2, 3, 1, 1, 4, 2, 3, 1, 2, 1, 4, 2];
    let y = 20;
    bars.forEach((b, i) => {
      if (!(y + b < h - 20)) return;
      if (i % 2 === 0) box(g, w - 34, y, 20, b * 1.7, theme.text);
      y += b * 1.7 + (i % 2 === 0 ? 0 : 0.6);
    });
    g.save(); g.translate(x + 23, h / 2); g.rotate(rad(-90));
    g.fillStyle = theme.text; g.font = '800 19px "Roboto Slab"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Admit one', 0, 0); g.restore();
  }

  // ---- everything else: the event's own month, with its day ringed ----
  function month(g, w, h, theme, when) {
    const red = '#D3321F';
    box(g, 0, 0, w, 36, red);
    const p = window.Core.istParts(when);
    const count = new Date(Date.UTC(p.y, p.mo, 0)).getUTCDate();
    const offset = (new Date(Date.UTC(p.y, p.mo - 1, 1)).getUTCDay() + 6) % 7; // weeks start on Monday
    const x0 = w - 119, y0 = 62;
    g.font = '600 11px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let d = 1; d <= count; d++) {
      const i = d - 1 + offset, px = x0 + (i % 7) * 16.5, py = y0 + Math.floor(i / 7) * 18;
      if (d === p.d) circle(g, px, py, 8.5, red);
      g.fillStyle = d === p.d ? '#fff' : i % 7 === 6 ? red : theme.text;
      g.fillText(String(d), px, py + 0.5);
    }
  }

  const ART = { exam: notebook, birthday: present, newyear: fireworks, travel: airmail, deadline: tape, festival: garland,
                match: pitch, cricket: oval, show: ticket, calendar: month };
  window.drawArt = drawArt;
})();
