const main = document.querySelector('#main');
const status = document.querySelector('#status');
const categories = ['Stay', 'Food', 'Transport', 'Activities', 'Shopping', 'Other'];
const modes = ['Car / cab', 'Bus', 'Train', 'Flight', 'Bike / two-wheeler', 'Walking'];
const currencies = ['INR', 'USD', 'EUR', 'GBP', 'JPY'];
const tabs = ['Route', 'Expenses', 'People', 'Balances'];
const tabIcons = {Route:'⌖', Expenses:'↗', People:'◎', Balances:'▤'};
const icon = symbol => '<span class="icon" aria-hidden="true">' + symbol + '</span>';
const calendarDay = value => new Intl.DateTimeFormat(undefined, {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value + 'T00:00:00Z'));
const formatDays = item => calendarDay(item.start) + ' – ' + calendarDay(item.end);
const sessions = JSON.parse(localStorage.getItem('tripsplit.sessions') || '{}');
let code, trip, tab = 'Route', draft, busy = false, timer, navigation = 0;
let formDirty = false, syncing = false, personalInvite, coverPaused = false;
const coverImages = ['/friends-trip.webp','/rajasthan.webp','/goa-coast.webp','/ladakh-lake.webp','/munnar-tea.webp','/sikkim-ridge.webp','/kerala-backwaters.webp','/kutch-road.webp'];
let coverIndex = 0, remainingCovers = coverImages.slice(1).map((_,index) => index + 1), coverPending = false;
const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const allowedCode = value => /^[\w-]{32}$/.test(value || '');
const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const local = value => {
  const date = new Date(value || Math.ceil(Date.now() / 1000) * 1000);
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
};
const utc = value => value ? new Date(value).toISOString() : '';
const display = value => value ? new Date(value).toLocaleString([], {dateStyle:'medium', timeStyle:'short'}) : '';
const money = units => new Intl.NumberFormat(undefined, {style:'currency',currency:trip.currency}).format(units / (trip.currency === 'JPY' ? 1 : 100));
const current = () => trip.members.find(person => person.id === trip.actor);
const admin = () => current().role === 'admin';
const editable = () => !trip.closed && (!current().left || current().left > new Date().toISOString());
const nameOf = id => html(trip.members.find(person => person.id === id)?.name || 'Member');
const opt = (items, value) => items.map(item => {
  const [key, title] = Array.isArray(item) ? item : [item, item];
  return '<option value="' + html(key) + '"' + (key === value ? ' selected' : '') + '>' + html(title) + '</option>';
}).join('');
const button = (action, label, extra = '') => '<button type="button" data-action="' + action + '" ' + extra + '>' + label + '</button>';
const field = (label, name, value = '', type = 'text', attrs = 'required') =>
  '<label>' + label + '<input name="' + name + '" type="' + type + '" value="' + html(value) + '" ' + attrs + (type === 'datetime-local' ? ' step="1"' : '') + '></label>';
const select = (label, name, items, value) => '<label>' + label + '<select name="' + name + '">' + opt(items, value) + '</select></label>';

function notice(message, error = false) {
  clearTimeout(timer);
  status.className = error ? 'error' : '';
  status.textContent = message;
  if (!error) timer = setTimeout(() => { status.textContent = ''; }, 4500);
}
async function api(path, data) {
  const headers = {};
  if (sessions[code]) headers.Authorization = 'Bearer ' + sessions[code].token;
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {headers, method: data ? 'POST' : 'GET', body: data ? JSON.stringify(data) : undefined});
  const payload = await response.json();
  if (!response.ok) throw Error(payload.error);
  return payload;
}
const endpoint = () => '/api/trips/' + encodeURIComponent(code);
function persist() { localStorage.setItem('tripsplit.sessions', JSON.stringify(sessions)); }
function urlFor(value, nextTab = 'Route') {
  const url = new URL('/', location.href);
  if (value) url.searchParams.set('trip', value);
  if (value && nextTab !== 'Route') url.searchParams.set('tab', nextTab);
  return url;
}
function pushPage(value, nextTab) {
  const url = urlFor(value, nextTab);
  if (url.href !== location.href) history.pushState({}, '', url);
}
async function loadPage() {
  const request = ++navigation;
  const url = new URL(location.href);
  const candidate = url.searchParams.get('trip');
  code = allowedCode(candidate) ? candidate : null;
  const section = url.searchParams.get('tab');
  tab = tabs.includes(section) ? section : 'Route';
  draft = undefined;
  formDirty = false;
  personalInvite = undefined;
  notice('');
  if (!code || !Object.hasOwn(sessions, code)) {
    trip = undefined;
    return render();
  }
  if (trip?.code === code) return render();
  trip = undefined;
  main.setAttribute('aria-busy','true');
  main.innerHTML = '<p class="loading">Loading your trip…</p>';
  try {
    const result = await api(endpoint());
    if (request !== navigation) return;
    trip = result;
    sessions[code].name = trip.name;
    persist();
    render();
  } catch (error) {
    if (request !== navigation) return;
    render();
    notice(error.message, true);
  }
}
async function openTrip(value) {
  pushPage(value, 'Route');
  await loadPage();
}
async function accept(result) {
  sessions[result.code] = {token: result.token, name: 'Trip'};
  persist();
  await openTrip(result.code);
}
function openTab(nextTab) {
  pushPage(code, nextTab);
  return loadPage();
}
async function save(action, data) {
  const savingCode = code;
  const result = await api(endpoint(), {...data, action, version: trip.version});
  if (savingCode !== code) return;
  const {claimToken, ...saved} = result;
  trip = saved;
  if (claimToken) personalInvite = urlFor(code).href + '#claim=' + claimToken;
  draft = undefined;
  formDirty = false;
  sessions[code].name = trip.name;
  persist();
  render();
  notice(claimToken ? 'Personal invite ready to share.' : 'Changes saved.');
}
function home() {
  const date = local().slice(0, 10);
  const saved = Object.entries(sessions);
  if (code && !Object.hasOwn(sessions,code) && location.hash.startsWith('#claim=')) {
    return '<section class="hero landing invite-landing"><div class="landing-content"><h1>Your seat<br><em>is saved.</em></h1>' +
      '<p>Your trip admin added you. Claim your place to see the route and your share of expenses.</p>' +
      '<div class="actions">' + button('claim','Claim my place') + '</div></div>' + coverControls() + '</section>';
  }
  if (code && !Object.hasOwn(sessions,code)) {
    return '<section class="hero landing invite-landing"><div class="landing-content"><h1>Join your<br><em>friends’ trip.</em></h1>' +
      '<p>See the shared route and chip in for the expenses you take part in.</p></div>' + coverControls() + '</section>' +
      '<section class="card invite-form"><h2>Join a trip</h2><form data-form="join"><div class="fields">' +
      field('Invite link or code','code',code) + field('Your name','person','','text','required maxlength="80" autocomplete="given-name"') +
      '</div><div class="actions"><button>Join trip</button></div></form></section>';
  }
  return '<section class="hero landing"><div class="landing-content"><h1>Less math,<br><em>more miles.</em></h1><p class="landing-subhead">Good trips. Clear splits.</p><p>Plan the route, set a budget, and split group expenses.</p><div class="actions"><a class="button-link" href="#create-trip">Create a trip</a>' +
    button('demo', 'Try the Rajasthan demo', 'class="outline"') + '</div></div>' + coverControls() + '</section><div class="grid"><section class="card" id="create-trip"><h2>Create a trip</h2><form data-form="create"><div class="fields">' +
    field('Trip name','name','','text','required maxlength="80" placeholder="Rajasthan Trip"') + field('Your name','person','','text','required maxlength="80"') +
    field('From (starting city)','origin','','text','required maxlength="80" placeholder="e.g. Delhi"') +
    field('To (final destination)','destination','','text','required maxlength="80" placeholder="e.g. Udaipur"') +
    field('Start date','start',date,'date') + field('End date','end',date,'date') + select('Currency','currency',currencies,'INR') +
    field('Approximate group budget (optional)','budget','','text','inputmode="decimal" placeholder="e.g. 18000"') +
    '</div><div class="actions"><button>Create trip</button></div></form></section><section class="card"><h2>Join a trip</h2><form data-form="join"><div class="fields">' +
    field('Invite link or code','code',code || '') + field('Your name','person','','text','required maxlength="80"') +
    '</div><div class="actions"><button>Join trip</button></div></form>' +
    (saved.length ? '<h3>Trips on this browser</h3>' + saved.map(([key, data]) => '<div class="entry">' + button('open', html(data.name), 'class="secondary" data-code="' + html(key) + '"') + '</div>').join('') : '') +
    '</section></div>';
}
const minorScale = currency => currency === 'JPY' ? 1 : 100;
const inputAmount = units => units ? String(units / minorScale(trip.currency)) : '';
function suggestedMode(distance) {
  if (!distance) return 'Enter an approximate distance for mode suggestions.';
  if (distance < 3) return 'Consider walking for a short leg if the route is safe for pedestrians.';
  if (distance < 35) return 'Compare cab or bus. A bike can suit short legs with light luggage.';
  if (distance < 300) return 'Compare train, bus, and car. A shared cab can work well for a group.';
  return 'Compare train and flight. Include airport transfers and luggage costs in your estimate.';
}

function budgetPanel() {
  const budget = trip.budget || 0;
  const actual = trip.report.total;
  const estimated = trip.stops.slice(0, -1).reduce((sum, item) => sum + (item.estimate || 0), 0);
  const portion = budget ? Math.min(100, actual / budget * 100) : 0;
  const remaining = budget - actual;
  return '<section class="card budget"><div class="row"><h2>Group budget</h2>' +
    (admin() && editable() ? button('tab','Edit budget','class="secondary" data-tab="People"') : '') +
    '</div><div class="budget-figures"><div><small>Budget</small><strong>' + (budget ? money(budget) : 'Unset') +
    '</strong></div><div><small>Travel estimate</small><strong>' + (estimated ? money(estimated) : 'Unset') +
    '</strong></div><div><small>Recorded expenses</small><strong>' + money(actual) + '</strong></div></div>' +
    (budget ? '<div class="bar" aria-hidden="true"><span style="width:' + portion + '%"></span></div><p class="' +
      (remaining < 0 ? 'negative' : 'positive') + '">' + money(Math.abs(remaining)) + (remaining < 0 ? ' over budget' : ' left in budget') + '</p>' : '') +
    '<small>Travel estimates are for planning. Recorded expenses determine what each traveler owes.</small></section>';
}
function routePanel() {
  if (draft) return '<section class="card"><h2>Edit route</h2><form data-form="route">' + draft.map((item, i) =>
    '<div class="route-editor" data-stop="' + i + '"><div class="fields">' + field(i === 0 ? 'From (starting city)' : i === draft.length - 1 ? 'To (final destination)' : 'Stop name',
      'name',item.name,'text','required maxlength="80"') +
    field('Arrival','arrival',item.arrival ? local(item.arrival) : '', 'datetime-local','') +
    field('Departure','departure',item.departure ? local(item.departure) : '', 'datetime-local','') +
    '<label class="full">Notes<textarea name="notes" maxlength="1000">' + html(item.notes) + '</textarea></label></div>' +
    (i < draft.length - 1 ? '<fieldset><legend>Travel to ' + html(draft[i+1].name || 'next stop') + '</legend><div class="fields">' +
      select('Mode of travel','mode',modes,item.mode) +
      field('Approx. distance (km)','distance',item.distance || '', 'number','min="0" max="25000" step="0.1"') +
      field('Estimated cost for the group (' + trip.currency + ')','estimate',item.estimateText ?? inputAmount(item.estimate),'text','inputmode="decimal"') +
      '</div><p class="mode-tip" data-suggestion>' + suggestedMode(Number(item.distance)) + '</p></fieldset>' : '') +
    '<div class="actions">' +
    (i > 0 ? button('up','Move up','class="secondary"') : '') + (i < draft.length - 1 ? button('down','Move down','class="secondary"') : '') +
    button('insert','Insert after','class="secondary"') + (draft.length > 2 ? button('remove','Remove','class="danger"') : '') +
    '</div></div>').join('') + '<div class="actions"><button>Save route</button>' + button('cancel','Cancel','class="secondary"') + '</div></form></section>';
  return '<section class="card itinerary"><div class="row"><div><h2>Shared itinerary</h2><p class="muted">' + trip.stops.length + ' stops · ' + (trip.stops.length - 1) + ' travel legs</p></div>' + (editable() ? button('edit','Edit route') : '') +
    '</div><ol class="timeline">' + trip.stops.map((item,i) => {
      const minutes = item.arrival && item.departure ? (Date.parse(item.departure) - Date.parse(item.arrival)) / 60000 : null;
      const duration = minutes === null ? '' : ' · ' + Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm stay';
      return '<li class="stop"><h3>' + html(item.name) + '</h3>' + (item.arrival || item.departure ?
        '<small>' + (item.arrival ? 'Arrive ' + display(item.arrival) : '') + (item.departure ? ' · Depart ' + display(item.departure) : '') + duration + '</small>' : '') +
        (item.notes ? '<p class="notes">' + html(item.notes) + '</p>' : '') +
        (i < trip.stops.length - 1 ? '<div><small class="mode">' + icon({'Train':'▰','Flight':'✈','Walking':'↟','Bus':'▣','Car / cab':'◇','Bike / two-wheeler':'◉'}[item.mode]) + html(item.mode) + ' to ' + html(trip.stops[i+1].name) + '</small>' +
          (item.distance ? '<small class="leg-detail">~' + html(item.distance) + ' km</small>' : '') +
          (item.estimate ? '<small class="leg-detail">Est. ' + money(item.estimate) + ' for group</small>' : '') + '</div>' : '') + '</li>';
    }).join('') + '</ol></section>' + budgetPanel();
}
function readRoute() {
  return [...main.querySelectorAll('[data-stop]')].map((node, i) => {
    const value = name => node.querySelector('[name="' + name + '"]')?.value || '';
    return {...draft[i], name: value('name'), arrival: utc(value('arrival')), departure: utc(value('departure')),
      notes: value('notes'), mode: value('mode') || draft[i].mode,
      distance: value('distance'), estimateText: value('estimate')};
  });
}
function expenses() {
  const people = trip.members.map(person => [person.id,person.name]);
  return '<div class="grid">' + (editable() ? '<section class="card"><h2>Add expense</h2><form data-form="expense"><div class="fields">' +
    field('Title','title','','text','required maxlength="120"') + field('Amount (' + trip.currency + ')','amount','','text','required inputmode="decimal" placeholder="0.00"') +
    select('Category','category',categories,'Food') + field('Expense date and time','when',local(),'datetime-local') +
    select('Paid by','payer',people,trip.actor) + select('Split type','split',[['equal','Equal shares'],['exact','Exact amounts']],'equal') +
    '</div><label class="check"><input type="checkbox" name="fixed">Fixed cost booked in advance</label>' +
    (admin() ? '<label class="check"><input type="checkbox" name="override">Allow members outside their participation dates</label>' : '') +
    '<fieldset><legend>Split among</legend><p class="form-help">Only travelers active at the expense time are selected by default. Uncheck anyone who skipped it.</p><div id="participants"></div></fieldset><div id="split-preview" class="split-preview" aria-live="polite"></div><button>Add expense</button></form></section>' : '') +
    '<section class="card"><h2>Expense ledger</h2>' + (trip.expenses.length ? [...trip.expenses].sort((a,b) => b.date.localeCompare(a.date)).map(item =>
      '<article class="entry"><div class="row"><strong>' + html(item.title) + '</strong><strong>' + money(item.units) + '</strong></div><small>' +
      html(item.category) + ' · ' + html(item.day) + ' · Paid by ' + nameOf(item.payer) + (item.fixed ? ' · Fixed cost' : '') + '</small>' +
      '<details><summary>Shares</summary>' + item.shares.map(share => '<div class="row"><span>' + nameOf(share.id) + '</span><span>' + money(share.units) + '</span></div>').join('') +
      '</details></article>').join('') : '<p class="muted">No expenses recorded yet.</p>') + '</section></div>';
}
function participants(reset) {
  const form = main.querySelector('[data-form=expense]');
  if (!form) return;
  const section = form.querySelector('#participants');
  const when = utc(form.elements.when.value);
  const override = form.elements.override?.checked;
  const exact = form.elements.split.value === 'exact';
  const prior = new Map([...section.querySelectorAll('[data-person]')].map(node =>
    [node.dataset.person, [node.querySelector('[name=people]').checked, node.querySelector('[name=share]')?.value || '']]));
  section.innerHTML = trip.members.map(person => {
    const inTrip = when && when >= person.joined && (!person.left || when < person.left);
    const enabled = inTrip || override;
    const previous = prior.get(person.id);
    const checked = enabled && ((!reset && previous) ? previous[0] : inTrip);
    return '<div class="entry" data-person="' + person.id + '"><label class="check"><input type="checkbox" name="people" value="' + person.id + '"' +
      (checked ? ' checked' : '') + (!enabled ? ' disabled' : '') + '>' + html(person.name) +
      (!inTrip ? ' <small>(outside participation dates)</small>' : '') + '</label>' +
      (exact && checked ? field('Share for ' + html(person.name),'share',previous?.[1],'text','required inputmode="decimal"') : '') + '</div>';
  }).join('');
}
function previewShares() {
  const form = main.querySelector('[data-form=expense]');
  if (!form) return;
  const summary = form.querySelector('#split-preview');
  const people = form.querySelectorAll('[name=people]:checked');
  const amount = form.elements.amount.value.trim();
  const places = trip.currency === 'JPY' ? 0 : 2;
  const units = value => {
    const parts = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(value);
    return parts && (parts[2]?.length || 0) <= places
      ? Number(parts[1]) * 10 ** places + Number((parts[2] || '').padEnd(places, '0')) : NaN;
  };
  const total = units(amount);
  summary.hidden = !total || !people.length;
  if (summary.hidden) return;
  if (form.elements.split.value === 'exact') {
    const shares = [...form.querySelectorAll('[name=share]')];
    const assigned = shares.reduce((sum, item) => sum + (units(item.value.trim()) || 0), 0);
    summary.textContent = assigned === total ? 'Exact shares match the total.'
      : (assigned < total ? 'Still to assign ' : 'Over by ') + money(Math.abs(total - assigned));
    return;
  }
  const each = Math.floor(total / people.length), rounded = total % people.length;
  summary.textContent = rounded
    ? rounded + ' × ' + money(each + 1) + ' and ' + (people.length - rounded) + ' × ' + money(each)
    : money(each) + ' per person';
}
function exportReport() {
  const column = value => {
    const content = String(value);
    const safe = /^[=+@-]/.test(content) && typeof value !== 'number' ? "'" + content : content;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const decimal = units => units / (trip.currency === 'JPY' ? 1 : 100);
  const person = id => trip.members.find(member => member.id === id)?.name || '';
  const report = trip.report;
  const rows = [
    ['Trip',trip.name], ['Currency',trip.currency], ['Total',decimal(report.total)], [],
    ['Traveler','Paid','Share of costs','Net balance'],
    ...report.rows.map(row => [row.name,decimal(row.paid),decimal(row.consumed),decimal(row.net)]), [],
    ['Category','Total'], ...Object.entries(report.category).map(([key,value]) => [key,decimal(value)]), [],
    ['Date','Total'], ...Object.entries(report.days).sort().map(([key,value]) => [key,decimal(value)]), [],
    ['Pay from','Pay to','Amount'], ...report.payments.map(item => [person(item.from),person(item.to),decimal(item.units)])
  ];
  const url = URL.createObjectURL(new Blob(['﻿', rows.map(row => row.map(column).join(',')).join('\r\n')], {type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tripsplit-settlement.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function peoplePanel() {
  const canManage = admin() && editable();
  return '<div class="grid"><section class="card"><div class="row"><h2>Travel group</h2>' +
    (!trip.closed ? button('invite','Copy invite link') : '') + '</div>' +
    (canManage ? '<form class="add-traveler" data-form="add-member">' +
      field('Traveler’s name','person','','text','required maxlength="80" placeholder="e.g. Tara"') +
      '<button>Add traveler</button></form>' : '') +
    (personalInvite && canManage ? '<div class="personal-invite"><strong>Personal invite for the added traveler</strong>' +
      '<label class="sr-only" for="personal-link">Personal invite link</label><input id="personal-link" type="url" readonly value="' +
      html(personalInvite) + '"><div class="actions">' + button('copy-personal','Copy personal invite','class="secondary"') +
      '</div><small>Share this link with the intended traveler. It can be used once.</small></div>' : '') +
    trip.members.map(person => {
      const left = person.left && person.left <= new Date().toISOString();
      const stops = trip.stops.map(stop => [stop.id,stop.name]);
      if (person.leftStop && !stops.some(([id]) => id === person.leftStop.id)) {
        stops.push([person.leftStop.id,person.leftStop.name + ' (former stop)']);
      }
      return '<article class="entry"><div class="row"><strong>' + html(person.name) + (person.id === trip.actor ? ' (you)' : '') +
        '</strong><div class="actions member-badges"><span class="badge">' + (person.role === 'admin' ? 'Trip admin' : 'Member') +
        '</span>' + (left ? '<span class="badge inactive">Left trip</span>' : '') +
        (person.pendingClaim ? '<span class="badge">Invite pending</span>' : '') +
        '</div></div><small>Joined ' + display(person.joined) + '</small>' +
        (person.left ? '<p class="form-help departure-note">' + (left ? 'Left' : 'Leaves') +
          (person.leftStop ? ' at <strong>' + html(person.leftStop.name) + '</strong>' : '') + ' · ' + display(person.left) + '</p>' : '') +
        (canManage && person.role === 'member' ? '<details><summary>Manage departure</summary><form data-form="departure">' +
          '<input type="hidden" name="person" value="' + person.id + '">' +
          select('Departure stop','stop',[['','Choose a stop'],...stops],person.leftStop?.id || '') +
          field('Departure time (leave blank to clear)','left',person.left ? local(person.left) : '','datetime-local','') +
          '<p class="form-help">New expenses dated at or after this time exclude this person by default. Saved shares stay as recorded.</p>' +
          '<div class="actions"><button>Save departure</button></div></form></details>' : '') +
        (canManage && person.pendingClaim ? button('renew-claim','Get new personal invite','class="secondary claim-renew" data-person="' + person.id + '"') : '') +
        '</article>';
    }).join('') + '</section>' +
    (canManage ? '<section class="card"><h2>Trip settings</h2><form data-form="settings"><div class="fields">' +
    field('Trip name','name',trip.name) + select('Currency','currency',currencies,trip.currency) +
    field('Start date','start',trip.start,'date') + field('End date','end',trip.end,'date') +
    field('Approximate group budget (' + trip.currency + ')','budget',inputAmount(trip.budget),'text','inputmode="decimal"') +
    '</div><div class="actions"><button>Save settings</button></div></form><hr><h3>Close trip</h3><p class="muted">Closing freezes the ledger and reveals settlement payments.</p>' +
    button('close','Close trip','class="danger"') + '</section>' : '') + '</div>';
}
function chart(title, entries) {
  const max = Math.max(1, ...entries.map(([, units]) => units));
  return '<section class="card"><h2>' + title + '</h2>' + (entries.length ? entries.map(([label, units]) =>
    '<div class="row"><span>' + html(label) + '</span><strong>' + money(units) + '</strong></div><div class="bar" aria-hidden="true"><span style="width:' +
    (units / max * 100) + '%"></span></div>').join('') : '<p class="muted">No spending yet.</p>') + '</section>';
}
function balances() {
  const report = trip.report;
  return '<section class="card"><h2>' + (trip.closed ? 'Final balances' : 'Running balances') +
    '</h2><div class="table-wrap"><table><thead><tr><th>Person</th><th>Paid</th><th>Share of costs</th><th>Net balance</th></tr></thead><tbody>' +
    report.rows.map(row => '<tr><td>' + html(row.name) + '</td><td>' + money(row.paid) + '</td><td>' + money(row.consumed) + '</td><td class="' +
      (row.net >= 0 ? 'positive' : 'negative') + '">' + (row.net ? (row.net > 0 ? 'Receives ' : 'Owes ') + money(Math.abs(row.net)) : 'Settled') + '</td></tr>').join('') +
    '</tbody></table></div></section>' + (trip.closed ? '<div class="grid">' + chart('Spending by category',Object.entries(report.category)) +
    chart('Daily spending',Object.entries(report.days).sort(([a],[b]) => a.localeCompare(b))) +
    '<section class="card full settlement"><div class="row"><h2>Settlement plan</h2>' + button('export','Download CSV','class="secondary"') + '</div>' + (!report.optimal ? '<p class="muted">Simplified payments for a large group.</p>' : '') +
    (report.payments.length ? report.payments.map(payment => '<div class="entry row"><span><strong>' + nameOf(payment.from) + '</strong> pays <strong>' +
      nameOf(payment.to) + '</strong></span><strong>' + money(payment.units) + '</strong></div>').join('') : '<p>Everyone is settled.</p>') + '</section></div>' : '');
}
function render() {
  main.setAttribute('aria-busy', 'false');
  if (!trip) { main.innerHTML = home(); paintCover(); return; }
  const panels = {Route: routePanel, Expenses: expenses, People: peoplePanel, Balances: balances};
  main.innerHTML = '<section class="hero trip-hero' + (trip.demo ? ' has-cover' : '') + '"><div class="hero-copy"><div class="row"><span class="badge">' +
    (trip.closed ? 'Closed' : 'Trip open') + '</span></div><h1>' + html(trip.name) + '</h1><p>' + icon('⌖') +
    'From <strong>' + html(trip.stops[0].name) + '</strong> to <strong>' + html(trip.stops.at(-1).name) + '</strong>' + '<span class="hero-separator">·</span>' + formatDays(trip) + '</p>' +
    '<div class="actions">' + (!trip.closed ? button('invite','Copy invite') : '') + button('refresh','Refresh trip','class="outline"') +
    '<small id="sync-state" class="sync-state" role="status"><span aria-hidden="true"></span> Auto-sync on</small></div></div>' + (trip.demo ? coverControls() : '') + '</section>' +
    '<div class="tiles"><div class="tile"><small>' + icon('◈') + 'Total trip cost</small><strong>' + money(trip.report.total) +
    '</strong></div><div class="tile"><small>' + icon('⌖') + 'Route stops</small><strong>' + trip.stops.length +
    '</strong></div><div class="tile"><small>' + icon('◎') + 'Travelers</small><strong>' + trip.members.length + '</strong></div></div>' +
    '<nav class="tabs" aria-label="Trip sections">' + tabs.map(item => button('tab',icon(tabIcons[item]) + item,
      'data-tab="' + item + '" aria-current="' + (item === tab) + '"')).join('') +
    '</nav>' + panels[tab]();
  if (tab === 'Expenses') { participants(true); previewShares(); }
  paintCover();
}
function coverControls() {
  return '<div class="cover-controls">' + button('next-cover','Next photo','class="outline"') +
    (!prefersReducedMotion.matches ? button('pause-cover',coverPaused ? 'Resume photos' : 'Pause photos','class="outline"') : '') + '</div>';
}
function paintCover() {
  const hero = main.querySelector('.landing, .has-cover');
  if (hero) hero.style.setProperty('--cover','url("' + coverImages[coverIndex] + '")');
}
async function nextCover() {
  if (coverPending || !main.querySelector('.cover-controls')) return;
  if (!remainingCovers.length) remainingCovers = coverImages.map((_,i) => i).filter(i => i !== coverIndex);
  const slot = Math.floor(Math.random() * remainingCovers.length);
  const target = remainingCovers[slot];
  const image = new Image();
  coverPending = true;
  try {
    image.src = coverImages[target];
    await image.decode();
    coverIndex = target;
    remainingCovers.splice(slot,1);
    paintCover();
  } catch {
    remainingCovers.splice(slot,1);
  } finally {
    coverPending = false;
  }
}
async function copyLink(value, message) {
  try { await navigator.clipboard.writeText(value); notice(message); }
  catch { window.prompt('Copy this invite link', value); }
}
async function run(work, control) {
  if (busy) return;
  busy = true;
  if (control) control.disabled = true;
  try { await work(); } catch (error) { notice(error.message, true); }
  finally { busy = false; if (control) control.disabled = false; }
}
main.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  run(async () => {
    const {action} = control.dataset;
    if (action === 'demo') return accept(await api('/api/demo', {}));
    if (action === 'open') return openTrip(control.dataset.code);
    if (action === 'export') return exportReport();
    if (action === 'next-cover') return nextCover();
    if (action === 'pause-cover') {
      coverPaused = !coverPaused;
      control.textContent = coverPaused ? 'Resume photos' : 'Pause photos';
      return;
    }
    if (action === 'invite') return copyLink(urlFor(code).href, 'Invite link copied.');
    if (action === 'copy-personal') return copyLink(personalInvite,'Personal invite copied.');
    if (action === 'renew-claim') return save('renew-claim',{person:control.dataset.person});
    if (action === 'claim') {
      const token = new URLSearchParams(location.hash.slice(1)).get('claim');
      const result = await api(endpoint() + '/claim',{token});
      history.replaceState({},'',urlFor(code));
      return accept(result);
    }
    if (action === 'refresh') {
      if ((draft || formDirty) && !confirm('Discard your unsaved changes?')) return;
      const page = navigation;
      const refreshed = await api(endpoint());
      if (page !== navigation) return;
      trip = refreshed;
      draft = undefined;
      formDirty = false;
      render();
      return notice('Trip refreshed.');
    }
    if (action === 'close') {
      if (confirm('Close this trip and freeze the expense ledger?')) {
        await save('close', {});
        if (trip?.closed) await openTab('Balances');
      }
      return;
    }
    if (action === 'tab' && control.dataset.tab !== tab) return openTab(control.dataset.tab);
    if (action === 'tab') return;
    if (action === 'edit') draft = structuredClone(trip.stops);
    if (action === 'cancel') { draft = undefined; formDirty = false; }
    if (['up','down','insert','remove'].includes(action)) {
      const i = Number(control.closest('[data-stop]').dataset.stop);
      draft = readRoute();
      const destinations = new Map(draft.map((item,index) => [item,draft[index+1]]));
      if (action === 'remove') draft.splice(i, 1);
      else if (action === 'insert') draft.splice(i + 1, 0, {name:'', arrival:'', departure:'', notes:'', mode:modes[0]});
      else {
        const next = i + (action === 'up' ? -1 : 1);
        [draft[i], draft[next]] = [draft[next], draft[i]];
      }
      draft.forEach((item,index) => {
        if (destinations.get(item) !== draft[index+1]) {
          Object.assign(item,{mode:modes[0], distance:'', estimate:0, estimateText:''});
        }
      });
    }
    render();
  },control);
});
main.addEventListener('change', event => {
  if (event.target.closest('form')) formDirty = true;
  const name = event.target.name;
  if (event.target.closest('[data-form=expense]') && ['when','split','override','people'].includes(name)) {
    participants(name === 'when');
    previewShares();
  }
});
main.addEventListener('input', event => {
  if (event.target.closest('form')) formDirty = true;
  if (event.target.closest('[data-form=expense]') && ['amount','share'].includes(event.target.name)) previewShares();
  if (event.target.name === 'distance') {
    event.target.closest('fieldset').querySelector('[data-suggestion]').textContent = suggestedMode(Number(event.target.value));
  }
});
main.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.target;
  run(async () => {
    const values = Object.fromEntries(new FormData(form));
    switch (form.dataset.form) {
      case 'create': return accept(await api('/api/trips', values));
      case 'join': {
        let invite = values.code.trim();
        if (/^https?:/.test(invite)) invite = new URL(invite).searchParams.get('trip') || '';
        if (!/^[\w-]{32}$/.test(invite)) throw Error('Enter a valid invite link or code.');
        if (sessions[invite]) return openTrip(invite);
        return accept(await api('/api/trips/' + invite + '/join', {person:values.person}));
      }
      case 'route': return save('route', {stops:readRoute().map(({estimateText,...item}) => ({...item,estimate:estimateText}))});
      case 'expense': {
        const people = new FormData(form).getAll('people');
        const exact = Object.fromEntries([...form.querySelectorAll('[data-person]')].filter(node => people.includes(node.dataset.person))
          .map(node => [node.dataset.person, node.querySelector('[name=share]')?.value]));
        return save('expense',{...values, people, exact, date:utc(values.when), day:values.when.slice(0,10),
          fixed:form.elements.fixed.checked, override:form.elements.override?.checked || false});
      }
      case 'settings': return save('settings', values);
      case 'add-member': return save('add-member',values);
      case 'departure':
        if (values.left && !values.stop) throw Error('Choose the stop where this traveler left.');
        return save('departure',{...values,left:utc(values.left)});
    }
  },form.querySelector('button[type=submit], button:not([type])'));
});
document.querySelector('#overview').addEventListener('click', () => openTrip(null));
document.querySelector('.brand').addEventListener('click', event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  void openTrip(null);
});
async function syncTrip() {
  if (!trip || busy || syncing || document.hidden) return;
  syncing = true;
  const page = navigation;
  try {
    const updated = await api(endpoint());
    if (page !== navigation || busy || updated.version < trip.version) return;
    const indicator = document.querySelector('#sync-state');
    if (updated.version === trip.version) {
      if (indicator && indicator.classList.contains('sync-paused')) renderSyncState('Auto-sync on');
      return;
    }
    const editing = draft || formDirty || document.activeElement?.closest('form') ||
      main.querySelector('details[open]');
    if (editing) {
      renderSyncState('Updates ready', true);
      return;
    }
    const focusedTab = document.activeElement?.dataset.tab;
    trip = updated;
    render();
    if (focusedTab) main.querySelector('[aria-current=true]')?.focus({preventScroll:true});
    renderSyncState('Just synced');
  } catch {
    if (page === navigation) renderSyncState('Sync paused · retrying', true);
  } finally {
    syncing = false;
  }
}
function renderSyncState(message, paused = false) {
  const indicator = document.querySelector('#sync-state');
  if (!indicator) return;
  indicator.classList.toggle('sync-paused', paused);
  if (indicator.lastChild.nodeValue !== ' ' + message) indicator.lastChild.nodeValue = ' ' + message;
}
window.addEventListener('popstate', loadPage);
window.addEventListener('online', syncTrip);
document.addEventListener('visibilitychange', syncTrip);
setInterval(syncTrip, 4000);
setInterval(() => { if (!coverPaused && !prefersReducedMotion.matches && !document.hidden) void nextCover(); }, 7500);
void loadPage();


