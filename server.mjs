import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { handle, securityHeaders } from './api.mjs';

const file = resolve(process.env.DATA_FILE || 'data/tripsplit.sqlite');
mkdirSync(dirname(file), {recursive: true});
const db = new DatabaseSync(file);
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS trips (code TEXT PRIMARY KEY, version INTEGER NOT NULL, payload TEXT NOT NULL)');
const lookup = db.prepare('SELECT version, payload FROM trips WHERE code = ?');
const insert = db.prepare('INSERT INTO trips VALUES (?, 0, ?)');
const update = db.prepare('UPDATE trips SET version = version + 1, payload = ? WHERE code = ? AND version = ?');
const store = {
  lookup: code => lookup.get(code),
  insert: (code, payload) => insert.run(code, payload),
  update: (payload, code, version) => update.run(payload, code, version).changes
};

const asset = (name, type) => [readFileSync(new URL('./public/' + name, import.meta.url)), type];
const assets = {
  '/': asset('index.html', 'text/html; charset=utf-8'),
  '/app.js': asset('app.js', 'text/javascript; charset=utf-8'),
  '/style.css': asset('style.css', 'text/css; charset=utf-8'),
  '/friends-trip.webp': asset('friends-trip.webp', 'image/webp'),
  '/rajasthan.webp': asset('rajasthan.webp', 'image/webp'),
  '/goa-coast.webp': asset('goa-coast.webp', 'image/webp'),
  '/ladakh-lake.webp': asset('ladakh-lake.webp', 'image/webp'),
  '/munnar-tea.webp': asset('munnar-tea.webp', 'image/webp'),
  '/sikkim-ridge.webp': asset('sikkim-ridge.webp', 'image/webp'),
  '/kerala-backwaters.webp': asset('kerala-backwaters.webp', 'image/webp'),
  '/kutch-road.webp': asset('kutch-road.webp', 'image/webp')
};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && Object.hasOwn(assets, url.pathname)) {
    const [content, type] = assets[url.pathname];
    res.writeHead(200, {...securityHeaders, 'Content-Type':type});
    return res.end(content);
  }
  try {
    const body = ['GET','HEAD'].includes(req.method) ? undefined : Readable.toWeb(req);
    const request = new Request(url, {method:req.method, headers:req.headers, body, duplex:'half'});
    const response = await handle(request, store);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(400);
    res.end('Invalid request');
  }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('TripSplit is listening on port ' + (process.env.PORT || 3000)));
