import { amountInUnits, analyze, categories, currencies, eligible, modes, split } from './ledger.mjs';

const random = size => {
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
const secret = () => random(24);
const id = () => random(9);
const hash = async value => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
};
const now = () => new Date().toISOString();
function fail(status, message) {
  throw Object.assign(Error(message), {status});
}

function label(value, limit = 80) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > limit) throw Error('Enter text between 1 and ' + limit + ' characters.');
  return text;
}

function time(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) throw Error('Enter a valid date and time.');
  const date = new Date(value);
  if (!Number.isFinite(+date) || date.toISOString() !== value) throw Error('Enter a valid date and time.');
  return value;
}

function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) throw Error('Enter a valid date.');
  time(value + 'T00:00:00.000Z');
  return value;
}

function settings(body) {
  const start = day(body.start), end = day(body.end);
  if (start > end) throw Error('The end date must follow the start date.');
  if (!currencies.includes(body.currency)) throw Error('Choose an available currency.');
  return {name: label(body.name), start, end, currency: body.currency,
    budget: body.budget ? amountInUnits(body.budget, body.currency) : 0};
}

function stop(name) {
  return {id: id(), name: label(name), arrival: '', departure: '', notes: '', mode: modes[0]};
}

async function member(name, role, joined = now()) {
  const token = secret();
  return {token, record: {id: id(), name: label(name), role, joined, left: '', key: await hash(token)}};
}

async function newTrip(body, demo, store) {
  const data = demo ? {name: 'Rajasthan Trip', start: '2026-12-01', end: '2026-12-06', currency: 'INR', budget: '18000',
    origin: 'Delhi', destination: 'Udaipur', person: 'Aman'} : body;
  const admin = await member(data.person, 'admin', demo ? '2026-12-01T00:00:00.000Z' : now());
  const trip = {...settings(data), code: secret(), demo, closed: false, members: [admin.record],
    stops: [stop(data.origin), stop(data.destination)], expenses: []};
  if (demo) {
    for (const name of ['Riya', 'Karan', 'Neha']) {
      trip.members.push((await member(name, 'member', name === 'Neha' ? '2026-12-04T00:00:00.000Z' : admin.record.joined)).record);
    }
    trip.stops.splice(1, 0, ...['Jaipur', 'Ajmer', 'Pushkar'].map(stop));
    trip.stops.forEach((item, i) => {
      item.mode = ['Train', 'Car / cab', 'Car / cab', 'Bus', 'Walking'][i];
      item.distance = [280, 135, 15, 280, 0][i];
      item.estimate = [240000, 220000, 60000, 200000, 0][i];
    });
    for (const [title, units, category, when, payer, fixed] of [
      ['Jaipur hotel booking', 900000, 'Stay', '2026-12-01', 0, true],
      ['Dinner in Jaipur', 240000, 'Food', '2026-12-02', 1, false],
      ['Scooter rental', 120000, 'Transport', '2026-12-04', 2, false]
    ]) {
      const date = when + 'T12:00:00.000Z';
      trip.expenses.push({id: id(), title, units, category, date, day: when, payer: trip.members[payer].id,
        fixed, shares: split(units, trip.members.filter(person => eligible(person, date)).map(person => person.id), null, 'INR')});
    }
  }
  await store.insert(trip.code, JSON.stringify(trip));
  return {token: admin.token, code: trip.code};
}

function view(trip, actor, version) {
  return {...trip, version, actor: actor.id,
    members: trip.members.map(({key, claim, ...fields}) => ({...fields, pendingClaim: Boolean(claim)})), report: analyze(trip)};
}

function route(stops, existing, currency) {
  if (!Array.isArray(stops) || stops.length < 2 || stops.length > 150) throw Error('A route needs 2 to 150 stops.');
  const seen = new Set();
  return stops.map((item, index) => {
    const stopId = existing.some(previous => previous.id === item.id) ? item.id : id();
    if (seen.has(stopId)) throw Error('Duplicate stop.');
    seen.add(stopId);
    const arrival = item.arrival ? time(item.arrival) : '', departure = item.departure ? time(item.departure) : '';
    if (arrival && departure && arrival > departure) throw Error('Departure must follow arrival.');
    if (!modes.includes(item.mode)) throw Error('Select a travel mode.');
    const hasLeg = index < stops.length - 1;
    const distance = hasLeg && item.distance ? Number(item.distance) : 0;
    if (!Number.isFinite(distance) || distance < 0 || distance > 25000) throw Error('Enter a distance from 0 to 25,000 km.');
    const estimate = hasLeg && item.estimate ? amountInUnits(item.estimate, currency) : 0;
    return {id: stopId, name: label(item.name), arrival, departure, distance, estimate,
      notes: String(item.notes || '').trim().slice(0, 1000), mode: item.mode};
  });
}

function expense(trip, actor, body) {
  const units = amountInUnits(body.amount, trip.currency);
  if (!units) throw Error('An expense must be greater than zero.');
  const date = time(body.date);
  if (!categories.includes(body.category)) throw Error('Select an expense category.');
  if (!trip.members.some(person => person.id === body.payer)) throw Error('Select who paid.');
  if (!Array.isArray(body.people) || !body.people.every(personId => trip.members.some(person =>
    person.id === personId && (eligible(person, date) || (actor.role === 'admin' && body.override === true))))) {
    throw Error('Only an admin can explicitly include members outside their participation dates.');
  }
  if (!['equal', 'exact'].includes(body.split)) throw Error('Choose a split type.');
  if (body.split === 'exact' && (!body.exact || typeof body.exact !== 'object')) throw Error('Enter exact shares.');
  return {id: id(), title: label(body.title, 120), category: body.category, date, day: day(body.day),
    units, payer: body.payer, fixed: body.fixed === true,
    shares: split(units, body.people, body.split === 'exact' ? body.exact : null, trip.currency)};
}

function change(trip, actor, body) {
  if (trip.closed) fail(409, 'This trip is closed.');
  if (actor.left && actor.left <= now()) fail(403, 'Inactive members have read-only access.');
  switch (body.action) {
    case 'route': trip.stops = route(body.stops, trip.stops, trip.currency); break;
    case 'expense':
      if (trip.expenses.length >= 10000) fail(409, 'This trip has reached its expense limit.');
      trip.expenses.push(expense(trip, actor, body));
      break;
    case 'settings':
    case 'departure':
    case 'close':
      if (actor.role !== 'admin') fail(403, 'Only the trip admin can do this.');
      if (body.action === 'close') trip.closed = true;
      if (body.action === 'settings') {
        const data = settings(body);
        if (data.currency !== trip.currency && (trip.expenses.length || trip.stops.some(stop => stop.estimate))) {
          throw Error('Currency cannot change after an expense or a travel estimate has been recorded.');
        }
        Object.assign(trip, data);
      }
      if (body.action === 'departure') {
        const person = trip.members.find(item => item.id === body.person && item.role === 'member');
        if (!person) throw Error('Select a trip member.');
        const left = body.left ? time(body.left) : '';
        if (left && left < person.joined) throw Error('Departure cannot precede the member’s join time.');
        const departureStop = trip.stops.find(item => item.id === body.stop);
        if (left && body.stop && !departureStop && body.stop !== person.leftStop?.id) throw Error('Select a stop on this trip.');
        person.left = left;
        person.leftStop = left && body.stop ? (departureStop ? {id:departureStop.id, name:departureStop.name} : person.leftStop) : null;
      }
      break;
    default: fail(404, 'Unknown trip action.');
  }
}


export const securityHeaders = {
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"
};

async function json(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) fail(415, 'Send a JSON request.');
  if (!request.body) fail(400, 'Request body is missing.');
  const reader = request.body.getReader();
  let size = 0;
  const chunks = [];
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 200000) {
      void reader.cancel();
      fail(413, 'Request is too large.');
    }
    chunks.push(value);
  }
  const body = await new Response(new Blob(chunks)).json();
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('Invalid request.');
  return body;
}

function send(status, data) {
  return Response.json(data, {status, headers:{...securityHeaders, 'Cache-Control':'no-store'}});
}

export async function handle(request, store) {
  try {
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && path === '/health') return send(200, {ok: true});
    const body = request.method === 'POST' ? await json(request) : {};
    if (request.method === 'POST' && ['/api/trips', '/api/demo'].includes(path)) {
      return send(201, await newTrip(body, path === '/api/demo', store));
    }
    const match = /^\/api\/trips\/([\w-]{32})(\/join|\/claim)?$/.exec(path);
    if (!match) fail(404, 'Page not found.');
    const [, code, join] = match;
    const row = await store.lookup(code);
    if (!row) fail(404, 'Trip code not found.');
    const trip = JSON.parse(row.payload);
    if (join === '/claim' && request.method === 'POST') {
      if (typeof body.token !== 'string' || !/^[\w-]{32}$/.test(body.token)) fail(400, 'Enter a valid member invitation.');
      const digest = await hash(body.token);
      const claimed = trip.members.find(person => person.claim === digest);
      if (!claimed) fail(410, 'This personal invitation is expired or has already been used. Ask the admin for help.');
      const token = secret();
      claimed.key = await hash(token);
      delete claimed.claim;
      if (!await store.update(JSON.stringify(trip), code, row.version)) fail(409, 'The trip changed. Open the invitation again.');
      return send(201, {code, token});
    }
    if (join === '/join' && request.method === 'POST') {
      if (trip.closed) fail(409, 'This trip is closed.');
      if (trip.members.length >= 150) fail(409, 'This trip has reached its member limit.');
      const person = await member(body.person, 'member');
      trip.members.push(person.record);
      if (!await store.update(JSON.stringify(trip), code, row.version)) fail(409, 'Trip changed. Try joining again.');
      return send(201, {code, token: person.token});
    }
    if (join) fail(405, 'Method not allowed.');
    const token = /^Bearer ([\w-]{32})$/.exec(request.headers.get('authorization') || '')?.[1];
    const key = token && await hash(token);
    const actor = key && trip.members.find(person => person.key === key);
    if (!actor) fail(403, 'Join the trip to see its data.');
    if (request.method === 'GET') return send(200, view(trip, actor, row.version));
    if (request.method !== 'POST') fail(405, 'Method not allowed.');
    if (body.version !== row.version) fail(409, 'Someone updated the trip. Refresh and retry your edit.');
    if (body.action === 'add-member' || body.action === 'renew-claim') {
      if (actor.role !== 'admin') fail(403, 'Only the trip admin can assign a personal invitation.');
      if (trip.closed) fail(409, 'This trip is closed.');
      const token = secret();
      const claim = await hash(token);
      if (body.action === 'add-member') {
        if (trip.members.length >= 150) fail(409, 'This trip has reached its member limit.');
        trip.members.push({id:id(), name:label(body.person), role:'member', joined:now(), left:'', key:'', claim});
      } else {
        const pending = trip.members.find(person => person.id === body.person && person.claim);
        if (!pending) fail(409, 'This traveler has already claimed their place.');
        pending.claim = claim;
      }
      if (!await store.update(JSON.stringify(trip), code, row.version)) fail(409, 'Someone updated the trip. Refresh and retry your edit.');
      return send(200, {...view(trip, actor, row.version + 1), claimToken:token});
    }
    change(trip, actor, body);
    if (!await store.update(JSON.stringify(trip), code, row.version)) fail(409, 'Someone updated the trip. Refresh and retry your edit.');
    return send(200, view(trip, actor, row.version + 1));
  } catch (error) {
    if (error.status) return send(error.status, {error:error.message});
    if (error instanceof SyntaxError || error.constructor === Error && error.name === 'Error' && !error.code && !String(error.message).startsWith('D1_')) {
      return send(400, {error:error.message});
    }
    console.error(error);
    return send(500, {error:'The trip service is unavailable. Try again.'});
  }
}
