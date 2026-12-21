// HUD and panels: compass, altitude/speed/heading tapes, tank and fuel,
// the part-level damage ledger, decision cards with countdown prices, and
// the line-by-line settlement. The bottom strip carries the content volume
// on every frame, cover included.

import { BANNER, MECHANISM, PARTS } from './config.js';
import { stallSpeed, massFactor, climbMargin, clamp } from './flight.js';
import { roundRect } from './render.js';

const INK = '#f4f8fb';
const DIM = 'rgba(220,235,245,0.75)';
const PANEL = 'rgba(13,26,36,0.78)';
const ACCENT = '#ffd34d';
const WATER = '#57d7ff';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

export function headingDeg(plane) {
  return ((plane.heading * 180) / Math.PI % 360 + 360) % 360;
}

export function drawHud(ctx, w, h, state) {
  const { plane, mission, wind } = state;
  drawCompass(ctx, w, plane);
  drawBanner(ctx, w, state);
  drawTapes(ctx, w, h, state);
  drawTankPanel(ctx, w, h, state);
  drawObjective(ctx, w, state);
  drawBottomStrip(ctx, w, h, state);
  if (plane.stalled) flash(ctx, w, h, 'STALL — NOSE DOWN, ADD POWER', '#ff6a55');
  else if (plane.scooping) flash(ctx, w, h, `SCOOPING… ${Math.round(plane.water)} / ${plane.craft.tank} L`, WATER);
  else if (state.message) flash(ctx, w, h, state.message, ACCENT);
  if (state.cards) drawDecisionCards(ctx, w, h, state);
  if (state.ledger) drawLedger(ctx, w, h, state);
  if (state.screen === 'hangar') drawHangar(ctx, w, h, state);
  void mission;
  void wind;
}

function drawCompass(ctx, w, plane) {
  const cx = w / 2;
  const deg = headingDeg(plane);
  panel(ctx, cx - 170, 12, 340, 40);
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const value = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (d - (deg % 15)) * 2.55;
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[value];
    ctx.fillStyle = label ? ACCENT : DIM;
    ctx.font = label ? '700 15px system-ui' : '11px system-ui';
    ctx.fillText(label || String(value), x, 38);
  }
  ctx.fillStyle = '#ff6a55';
  ctx.beginPath();
  ctx.moveTo(cx - 7, 14); ctx.lineTo(cx + 7, 14); ctx.lineTo(cx, 24);
  ctx.closePath(); ctx.fill();
}

function drawBanner(ctx, w, state) {
  ctx.textAlign = 'left';
  panel(ctx, 14, 12, 452, 64);
  ctx.fillStyle = ACCENT;
  ctx.font = '800 25px system-ui';
  ctx.fillText('EMBER SCOOP', 28, 42);
  ctx.fillStyle = INK;
  ctx.font = '600 11px system-ui';
  ctx.fillText(MECHANISM, 28, 64);
  ctx.textAlign = 'right';
  panel(ctx, w - 300, 12, 286, 64);
  ctx.fillStyle = INK;
  ctx.font = '700 15px system-ui';
  ctx.fillText(state.plane.craft.name.toUpperCase(), w - 28, 38);
  ctx.fillStyle = DIM;
  ctx.font = '12.5px system-ui';
  ctx.fillText(`${state.mission.name} · ${state.ground}`, w - 28, 60);
}

function tape(ctx, x, y, label, value, unit, frac, color) {
  panel(ctx, x, y, 158, 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui';
  ctx.fillText(label, x + 12, y + 19);
  ctx.fillStyle = INK;
  ctx.font = '800 25px system-ui';
  ctx.fillText(value, x + 12, y + 47);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui';
  ctx.fillText(unit, x + 12 + ctx.measureText(value).width + 34, y + 47);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x + 12, y + 53, 134, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x + 12, y + 53, 134 * clamp(frac, 0, 1), 4);
}

function drawTapes(ctx, w, h, state) {
  const { plane } = state;
  const altFt = Math.round(plane.alt * 3.281);
  const knots = Math.round(plane.speed * 1.944);
  tape(ctx, 14, h - 196, 'ALTITUDE', altFt.toLocaleString('en-US'), 'FT', plane.alt / 1400, ACCENT);
  tape(ctx, 14, h - 126, 'AIRSPEED', String(knots), 'KT', plane.speed / 130,
    plane.stalled ? '#ff6a55' : WATER);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '600 11.5px system-ui';
  ctx.fillText(
    `HDG ${String(Math.round(headingDeg(plane))).padStart(3, '0')}° · STALL ${Math.round(stallSpeed(plane) * 1.944)} KT · ×${massFactor(plane).toFixed(2)} MASS · CLIMB ${climbMargin(plane) >= 0 ? '+' : ''}${climbMargin(plane).toFixed(1)}`,
    16, h - 204,
  );
  void w;
}

function drawTankPanel(ctx, w, h, state) {
  const { plane } = state;
  const x = w - 244;
  const y = h - 196;
  panel(ctx, x, y, 230, 132);
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui';
  ctx.fillText('BELLY TANK', x + 14, y + 20);
  ctx.fillStyle = INK;
  ctx.font = '800 24px system-ui';
  ctx.fillText(`${Math.round(plane.water)} / ${plane.craft.tank} L`, x + 14, y + 48);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 14, y + 56, 202, 14, 6); ctx.fill();
  ctx.fillStyle = WATER;
  roundRect(ctx, x + 14, y + 56, 202 * (plane.water / plane.craft.tank), 14, 6); ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui';
  ctx.fillText(`FUEL ${Math.round(plane.fuel)}%   THROTTLE ${Math.round(plane.throttle * 100)}%`, x + 14, y + 92);
  ctx.fillText(`WIND ${state.wind >= 0 ? '→' : '←'} ${Math.abs(state.wind)} KT   HEAT ${Math.round(plane.heat * 100)}%`, x + 14, y + 112);
  // Part-level damage ledger, worst three parts, always on screen.
  const hurt = PARTS
    .map((part) => ({ part, wear: plane.damage[part.id] || 0 }))
    .filter((row) => row.wear > 0.04)
    .sort((a, b) => b.wear - a.wear)
    .slice(0, 3);
  if (hurt.length) {
    const ledgerH = 30 + hurt.length * 19;
    const ledgerY = y - ledgerH - 8;
    panel(ctx, x, ledgerY, 230, ledgerH);
    ctx.fillStyle = '#ff9a7a';
    ctx.font = '700 11px system-ui';
    ctx.fillText('DAMAGE LEDGER', x + 14, ledgerY + 19);
    ctx.font = '600 12px system-ui';
    hurt.forEach((row, i) => {
      const stateName = row.wear >= 1 ? 'FAILED' : row.wear >= 0.67 ? 'CRACKED' : row.wear >= 0.34 ? 'SCORCHED' : 'WORN';
      ctx.fillStyle = INK;
      ctx.fillText(`${row.part.name} — ${stateName} ${Math.round(row.wear * 100)}%`, x + 14, ledgerY + 38 + i * 19);
    });
  }
}

function drawObjective(ctx, w, state) {
  const done = state.progress;
  const need = state.mission.need;
  ctx.textAlign = 'center';
  panel(ctx, w / 2 - 250, 60, 500, 44);
  ctx.fillStyle = INK;
  ctx.font = '700 15px system-ui';
  const goalWord = { fires: 'FIRE HEADS OUT', scoops: 'FULL TANKS SCOOPED', rings: 'RINGS THREADED' }[state.mission.goal];
  ctx.fillText(`${goalWord}  ${done} / ${need}   ·   PAY $${state.mission.pay}   ·   ${formatClock(state.clock)} LEFT`, w / 2, 88);
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawBottomStrip(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(10,20,28,0.88)';
  ctx.fillRect(0, h - 52, w, 52);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '800 16.5px system-ui';
  ctx.fillText(BANNER, w / 2, h - 30);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui';
  ctx.fillText(
    '←→ bank · ↑↓ pitch · W/S throttle · SPACE drop · skim lake to scoop · B brake · C camera · 1–3 cards',
    w / 2, h - 11,
  );
  void state;
}

function flash(ctx, w, h, text, color) {
  ctx.textAlign = 'center';
  ctx.font = '800 21px system-ui';
  const tw = ctx.measureText(text).width + 44;
  panel(ctx, w / 2 - tw / 2, h * 0.2, tw, 42);
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h * 0.2 + 29);
}

// Decision cards: three offers, prices counting down, each with its
// settlement preview spelled out line by line before you commit.
export function drawDecisionCards(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(8,16,24,0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '800 27px system-ui';
  ctx.fillText('RADIO FROM THE STRIP — PICK ONE', w / 2, h * 0.17);
  ctx.font = '600 14px system-ui';
  ctx.fillStyle = DIM;
  ctx.fillText('Prices move while you dither. The preview is the settlement, line by line.', w / 2, h * 0.17 + 26);
  const cardW = Math.min(330, w * 0.29);
  const cardH = 300;
  const y = h * 0.24;
  state.cards.forEach((card, i) => {
    const x = w / 2 + (i - 1) * (cardW + 22) - cardW / 2;
    ctx.fillStyle = 'rgba(16,34,48,0.95)';
    roundRect(ctx, x, y, cardW, cardH, 14); ctx.fill();
    ctx.strokeStyle = i === state.cardFocus ? ACCENT : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = i === state.cardFocus ? 3 : 1.4;
    roundRect(ctx, x, y, cardW, cardH, 14); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = ACCENT;
    ctx.font = '800 13px system-ui';
    ctx.fillText(`[${i + 1}]  ${card.kind.toUpperCase()}`, x + 18, y + 32);
    ctx.fillStyle = INK;
    ctx.font = '800 21px system-ui';
    wrapText(ctx, card.title, x + 18, y + 62, cardW - 36, 25);
    ctx.font = '600 13.5px system-ui';
    ctx.fillStyle = DIM;
    wrapText(ctx, card.body, x + 18, y + 118, cardW - 36, 19);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(x + 18, y + 186);
    ctx.lineTo(x + cardW - 18, y + 186);
    ctx.stroke();
    ctx.font = '600 13px ui-monospace, monospace';
    card.preview.forEach((line, li) => {
      ctx.fillStyle = line.amount < 0 ? '#ff9a7a' : '#a8e6b8';
      ctx.fillText(line.label, x + 18, y + 210 + li * 20);
      ctx.textAlign = 'right';
      ctx.fillText(`${line.amount < 0 ? '−' : '+'}$${Math.abs(line.amount)}`, x + cardW - 18, y + 210 + li * 20);
      ctx.textAlign = 'left';
    });
    const price = Math.max(0, Math.round(card.price - state.cardClock * card.decay));
    ctx.fillStyle = ACCENT;
    ctx.font = '800 24px system-ui';
    ctx.fillText(`$${price}`, x + 18, y + cardH - 18);
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui';
    ctx.textAlign = 'right';
    ctx.fillText(`falls $${card.decay}/s · ${Math.max(0, Math.round(card.expires - state.cardClock))}s left`, x + cardW - 18, y + cardH - 18);
    ctx.textAlign = 'left';
  });
}

// Settlement: every credit and debit named, plus the part ledger.
export function drawLedger(ctx, w, h, state) {
  const ledger = state.ledger;
  ctx.fillStyle = 'rgba(8,16,24,0.5)';
  ctx.fillRect(0, 0, w, h);
  const pw = Math.min(620, w * 0.62);
  const ph = Math.min(520, h * 0.78);
  const x = w / 2 - pw / 2;
  const y = h / 2 - ph / 2;
  ctx.fillStyle = 'rgba(14,30,42,0.97)';
  roundRect(ctx, x, y, pw, ph, 16); ctx.fill();
  ctx.strokeStyle = ACCENT;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, pw, ph, 16); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = ACCENT;
  ctx.font = '800 24px system-ui';
  ctx.fillText(ledger.title, x + 30, y + 44);
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui';
  ctx.fillText(ledger.subtitle, x + 30, y + 68);
  ctx.font = '600 14.5px ui-monospace, monospace';
  let ly = y + 104;
  for (const line of ledger.lines) {
    ctx.fillStyle = line.amount < 0 ? '#ff9a7a' : '#a8e6b8';
    ctx.fillText(line.label, x + 30, ly);
    ctx.textAlign = 'right';
    ctx.fillText(`${line.amount < 0 ? '−' : '+'}$${Math.abs(line.amount)}`, x + pw - 30, ly);
    ctx.textAlign = 'left';
    ly += 24;
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.moveTo(x + 30, ly - 12);
  ctx.lineTo(x + pw - 30, ly - 12);
  ctx.stroke();
  const total = ledger.lines.reduce((sum, line) => sum + line.amount, 0);
  ctx.fillStyle = INK;
  ctx.font = '800 19px ui-monospace, monospace';
  ctx.fillText('SETTLEMENT', x + 30, ly + 16);
  ctx.textAlign = 'right';
  ctx.fillText(`${total < 0 ? '−' : '+'}$${Math.abs(total)}`, x + pw - 30, ly + 16);
  ctx.textAlign = 'left';
  ly += 52;
  ctx.fillStyle = '#ff9a7a';
  ctx.font = '700 12px system-ui';
  ctx.fillText('PART-LEVEL DAMAGE LEDGER', x + 30, ly);
  ly += 20;
  ctx.font = '600 13px ui-monospace, monospace';
  for (const row of ledger.parts) {
    ctx.fillStyle = INK;
    ctx.fillText(`${row.name} — ${row.state} ${row.wear}%`, x + 30, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = DIM;
    ctx.fillText(`repair $${row.repair}`, x + pw - 30, ly);
    ctx.textAlign = 'left';
    ly += 20;
  }
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui';
  ctx.fillText('ENTER — next sortie from the board', x + 30, y + ph - 22);
}

export function drawHangar(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(8,16,24,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = ACCENT;
  ctx.font = '800 34px system-ui';
  ctx.fillText('EMBER SCOOP', w / 2, h * 0.16);
  ctx.fillStyle = INK;
  ctx.font = '600 16px system-ui';
  ctx.fillText(MECHANISM, w / 2, h * 0.16 + 30);
  ctx.fillStyle = DIM;
  ctx.font = '600 13.5px system-ui';
  ctx.fillText(state.mission.brief, w / 2, h * 0.16 + 56);
  const cardW = Math.min(196, w * 0.145);
  state.fleet.forEach((craft, i) => {
    const x = w / 2 + (i - 2.5) * (cardW + 14) - cardW / 2;
    const y = h * 0.3;
    ctx.fillStyle = 'rgba(16,34,48,0.95)';
    roundRect(ctx, x, y, cardW, 190, 12); ctx.fill();
    ctx.strokeStyle = i === state.craftIndex ? ACCENT : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = i === state.craftIndex ? 3 : 1.2;
    roundRect(ctx, x, y, cardW, 190, 12); ctx.stroke();
    ctx.fillStyle = craft.paint;
    ctx.beginPath();
    ctx.ellipse(x + cardW / 2, y + 52, cardW * 0.38, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = craft.trim;
    ctx.beginPath();
    ctx.ellipse(x + cardW / 2, y + 44, 13, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.font = '800 16px system-ui';
    ctx.fillText(craft.name, x + cardW / 2, y + 96);
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui';
    ctx.fillText(craft.role, x + cardW / 2, y + 116);
    ctx.fillText(`tank ${craft.tank} L`, x + cardW / 2, y + 140);
    ctx.fillText(`power ×${craft.power} · wing ×${craft.wing}`, x + cardW / 2, y + 160);
    ctx.fillStyle = ACCENT;
    ctx.font = '800 13px system-ui';
    ctx.fillText(`[${i + 1}]`, x + cardW / 2, y + 182);
  });
  ctx.fillStyle = INK;
  ctx.font = '700 16px system-ui';
  ctx.fillText('Pick a bird (1–6), then ENTER to roll. Skim low over the lake to fill the tank.', w / 2, h * 0.3 + 232);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let ly = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, ly);
      line = word;
      ly += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}
