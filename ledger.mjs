export const categories = ['Stay', 'Food', 'Transport', 'Activities', 'Shopping', 'Other'];
export const modes = ['Car / cab', 'Bus', 'Train', 'Flight', 'Bike / two-wheeler', 'Walking'];
export const currencies = ['INR', 'USD', 'EUR', 'GBP', 'JPY'];
export const precision = currency => currency === 'JPY' ? 0 : 2;

export function amountInUnits(value, currency) {
  const places = precision(currency);
  const parts = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!parts || (parts[2]?.length ?? 0) > places) throw Error('Enter a valid currency amount.');
  return Number(parts[1]) * 10 ** places + Number((parts[2] || '').padEnd(places, '0'));
}

export function eligible(member, date) {
  return date >= member.joined && (!member.left || date < member.left);
}

export function split(total, ids, exact, currency) {
  if (!ids.length || new Set(ids).size !== ids.length) throw Error('Select distinct participants.');
  const base = Math.floor(total / ids.length);
  const shares = ids.map((id, i) => ({
    id, units: exact ? amountInUnits(exact[id], currency) : base + Number(i < total % ids.length)
  }));
  if (shares.reduce((sum, share) => sum + share.units, 0) !== total) throw Error('Exact shares must add up to the expense total.');
  return shares;
}

// A zero-sum partition with k groups needs at most n-k payments.
// Every settlement induces zero-sum connected groups, giving the matching lower bound.
export function settle(rows) {
  const active = rows.filter(row => row.net);
  const n = active.length;
  const optimal = n <= 16;
  let groups = [active];
  if (optimal && n) {
    const size = 1 << n;
    const sum = new Float64Array(size);
    const best = new Uint8Array(size);
    const previous = new Int32Array(size);
    for (let mask = 1; mask < size; mask++) {
      const low = mask & -mask;
      sum[mask] = sum[mask ^ low] + active[31 - Math.clz32(low)].net;
      for (let bits = mask; bits; bits &= bits - 1) {
        const parent = mask ^ (bits & -bits);
        if (!previous[mask] || best[parent] > best[mask]) {
          best[mask] = best[parent];
          previous[mask] = parent + 1;
        }
      }
      if (!sum[mask]) best[mask]++;
    }
    groups = [];
    let group = [];
    for (let mask = size - 1; mask;) {
      const parent = previous[mask] - 1;
      group.push(active[31 - Math.clz32(mask ^ parent)]);
      if (!sum[parent]) {
        groups.push(group);
        group = [];
      }
      mask = parent;
    }
  }
  const payments = [];
  for (const group of groups) {
    const creditors = group.filter(row => row.net > 0).map(row => ({id: row.id, units: row.net}));
    const debtors = group.filter(row => row.net < 0).map(row => ({id: row.id, units: -row.net}));
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const debtor = debtors[i], creditor = creditors[j];
      const units = Math.min(debtor.units, creditor.units);
      payments.push({from: debtor.id, to: creditor.id, units});
      debtor.units -= units;
      creditor.units -= units;
      if (!debtor.units) i++;
      if (!creditor.units) j++;
    }
  }
  return {payments, optimal};
}

export function analyze(trip) {
  const balances = new Map(trip.members.map(({id, name}) => [id, {id, name, paid: 0, consumed: 0, net: 0}]));
  const category = Object.fromEntries(categories.map(name => [name, 0]));
  const days = {};
  let total = 0;
  for (const expense of trip.expenses) {
    total += expense.units;
    category[expense.category] += expense.units;
    days[expense.day] = (days[expense.day] || 0) + expense.units;
    balances.get(expense.payer).paid += expense.units;
    for (const share of expense.shares) balances.get(share.id).consumed += share.units;
  }
  const rows = [...balances.values()];
  for (const row of rows) row.net = row.paid - row.consumed;
  return {total, rows, category, days, ...(trip.closed ? settle(rows) : {})};
}
