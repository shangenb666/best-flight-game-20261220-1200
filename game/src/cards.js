// Decision cards and settlement. Mid-sortie the strip radios three offers;
// prices decay by the second, each card previews its settlement line by
// line, and picking one applies exactly what the preview said. The end of
// a sortie settles the same way: named credits, named debits, and the
// part-level damage ledger with repair prices.

import { PARTS, SEVERITIES } from './config.js';

export function partState(wear) {
  if (wear >= 1) return SEVERITIES[2];
  if (wear >= 0.67) return SEVERITIES[1];
  if (wear >= 0.34) return SEVERITIES[0];
  return null;
}

export function repairPrice(part, wear) {
  const state = partState(wear);
  if (!state) return Math.round(part.price * wear * 0.5);
  return Math.round(part.price * state.repair);
}

// Total repair bill if the bird came home right now — the number that
// makes a pilot nurse a cracked radiator instead of firewalling it.
export function repairBill(plane) {
  return PARTS.reduce(
    (sum, part) => sum + repairPrice(part, plane.damage[part.id] || 0),
    0,
  );
}

export function damageRows(plane) {
  return PARTS
    .map((part) => ({ part, wear: plane.damage[part.id] || 0 }))
    .filter((row) => row.wear > 0.04)
    .sort((a, b) => b.wear - a.wear)
    .map((row) => ({
      name: row.part.name,
      state: (partState(row.wear)?.name || 'worn').toUpperCase(),
      wear: Math.round(row.wear * 100),
      repair: repairPrice(row.part, row.wear),
    }));
}

// Three offers built from the bird's actual state: the worst part wants a
// swap, fuel wants topping, and the crew always has a gamble.
export function makeCards(state) {
  const { plane, mission } = state;
  const worst = PARTS
    .map((part) => ({ part, wear: plane.damage[part.id] || 0 }))
    .sort((a, b) => b.wear - a.wear)[0];
  const swapPrice = Math.round(worst.part.price * 1.15);
  const fuelPrice = Math.round((100 - plane.fuel) * 1.4) + 20;
  const gamble = Math.round(mission.pay * 0.35);
  return [
    {
      kind: 'part swap',
      title: `Swap the ${worst.part.name.toLowerCase()} at the strip`,
      body: worst.wear > 0.04
        ? `It is ${Math.round(worst.wear * 100)}% worn. A fresh one flies like new; the old one goes in the ledger.`
        : 'It is holding, for now. A fresh one buys margin for the heavy climbs.',
      price: swapPrice,
      decay: 3,
      expires: 45,
      preview: [
        { label: 'part + fitting', amount: -swapPrice },
        { label: 'avoided failure risk', amount: Math.round(swapPrice * 0.4) },
      ],
      apply: (s) => { s.plane.damage[worst.part.id] = 0; },
    },
    {
      kind: 'fuel + foam',
      title: 'Top the fuel, foam the tank',
      body: 'Full fuel and a foamed load: the next drop sticks to the fire instead of running off it.',
      price: fuelPrice,
      decay: 2,
      expires: 45,
      preview: [
        { label: 'fuel + foam charge', amount: -fuelPrice },
        { label: 'drop effectiveness', amount: 60 },
      ],
      apply: (s) => { s.plane.fuel = 100; s.foam = true; },
    },
    {
      kind: 'crew gamble',
      title: 'Double-or-nothing on the next head',
      body: 'The ground crew backs you. Drown the next fire head with one drop and the pot is yours.',
      price: gamble,
      decay: 4,
      expires: 45,
      preview: [
        { label: 'stake held by crew', amount: -gamble },
        { label: 'pot if one-drop kill', amount: gamble * 2 },
      ],
      apply: (s) => { s.gamble = gamble; },
    },
  ];
}

export function settleSortie(state, outcome) {
  const { mission, plane } = state;
  const lines = [];
  if (outcome === 'won') lines.push({ label: `${mission.name} — contract paid`, amount: mission.pay });
  else lines.push({ label: `${mission.name} — contract unpaid`, amount: 0 });
  lines.push({ label: `fire heads drowned × ${state.firesOut}`, amount: state.firesOut * 45 });
  lines.push({ label: `full tanks scooped × ${state.scoops}`, amount: state.scoops * 18 });
  lines.push({ label: `rings threaded × ${state.ringsTaken}`, amount: state.ringsTaken * 30 });
  lines.push({ label: 'fuel burned', amount: -Math.round((100 - plane.fuel) * 1.4) });
  if (state.gambleWon) lines.push({ label: 'crew gamble — pot won', amount: state.gambleWon * 2 });
  if (state.gambleLost) lines.push({ label: 'crew gamble — stake lost', amount: -state.gambleLost });
  for (const row of damageRows(plane)) {
    lines.push({ label: `${row.name.toLowerCase()} repair (${row.state.toLowerCase()})`, amount: -row.repair });
  }
  if (plane.crashed) lines.push({ label: 'airframe recovery from the valley', amount: -260 });
  return {
    title: outcome === 'won' ? 'SORTIE SETTLED — CONTRACT KEPT' : 'SORTIE SETTLED — CONTRACT LOST',
    subtitle: `${plane.craft.name} · ${mission.name} · ${state.ground} · bank $${state.bank}`,
    lines,
    parts: damageRows(plane).length
      ? damageRows(plane)
      : [{ name: 'All 14 parts', state: 'SOUND', wear: 0, repair: 0 }],
  };
}
