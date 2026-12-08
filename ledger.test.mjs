import {test} from 'node:test';
import assert from 'node:assert/strict';
import {amountInUnits, eligible, split, settle, analyze} from './ledger.mjs';

test('equal shares distribute leftover minor units and exact splits must add up', () => {
  assert.deepEqual(split(10001, ['a', 'b', 'c'], null, 'INR').map(share => share.units), [3334, 3334, 3333]);
  assert.deepEqual(split(101, ['a', 'b'], {a:'0.50', b:'0.51'}, 'INR').map(share => share.units), [50,51]);
  assert.throws(() => split(101, ['a','b'], {a:'0.50',b:'0.50'}, 'INR'), /add up/);
  assert.throws(() => amountInUnits('1.01', 'JPY'), /valid currency/);
});

test('participation includes the join instant and excludes the exit instant', () => {
  const person = {joined:'2026-12-03T00:00:00.000Z', left:'2026-12-05T00:00:00.000Z'};
  assert.equal(eligible(person,'2026-12-02T23:59:59.999Z'), false);
  assert.equal(eligible(person,person.joined), true);
  assert.equal(eligible(person,'2026-12-04T15:00:00.000Z'), true);
  assert.equal(eligible(person,person.left), false);
});

test('the settlement finds independent zero-sum groups and clears every balance', () => {
  const rows = [8,7,5,-12,-8].map((net,i) => ({id:String(i),net}));
  const result = settle(rows);
  assert.equal(result.optimal, true);
  assert.equal(result.payments.length, 3);
  const residual = new Map(rows.map(({id,net}) => [id, net]));
  for (const {from,to,units} of result.payments) {
    residual.set(from, residual.get(from) + units);
    residual.set(to, residual.get(to) - units);
  }
  assert.ok([...residual.values()].every(value => value === 0));
});

test('circular debts cancel and a payer’s own share creates no self-payment', () => {
  const members = ['a','b','c'].map(id => ({id,name:id}));
  const expenses = members.map(({id},i) => ({
    units:100, payer:id, day:'2026-12-04', category:'Food',
    shares:[{id,units:50},{id:members[(i+1)%3].id,units:50}]
  }));
  const report = analyze({members, expenses, closed:true});
  assert.equal(report.total,300);
  assert.deepEqual(report.rows.map(row => row.net),[0,0,0]);
  assert.deepEqual(report.payments,[]);
});
