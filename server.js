// Read-only: this program never sends messages.
import http from 'node:http';
import fs from 'node:fs';
import makeWASocket, { useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, normalizeMessageContent } from 'baileys';
import QRCode from 'qrcode';
import { exec } from 'node:child_process';
import pino from 'pino';
import { groupFor } from './groups.js';

const PORT = 3000, FILE = 'data/live.jsonl';
fs.mkdirSync('data', { recursive: true });
const messages = [], ids = new Set(), names = {}, subjects = {};
if (fs.existsSync(FILE)) for (const line of fs.readFileSync(FILE, 'utf8').split('\n')) {
  try { const m = JSON.parse(line); messages.push(m); ids.add(m.id); } catch {}
}
let connected = false, qrImage = null, current = null;

const phone = (...jids) => {
  const j = jids.find(x => x && x.endsWith('@s.whatsapp.net'));
  return j ? '+' + j.split('@')[0].split(':')[0] : null;
};
const textOf = message => {
  const c = normalizeMessageContent(message);
  if (!c) return '';
  return c.conversation || c.extendedTextMessage?.text || c.imageMessage?.caption || c.videoMessage?.caption
    || c.documentMessage?.fileName || (c.imageMessage ? '[Image]' : '');
};

async function save(sock, m) {
  const jid = m.key.remoteJid;
  if (!jid?.endsWith('@g.us') || ids.has(m.key.id)) return;
  subjects[jid] ||= (await sock.groupMetadata(jid)).subject;
  const group = groupFor(subjects[jid]);
  const text = textOf(m.message);
  if (!group || !text || ids.has(m.key.id)) return;
  const sender = m.key.participant || m.participant;
  const num = phone(m.key.participantAlt, sender);
  const who = [m.pushName, num].filter(Boolean).join(' ') || 'Unknown';
  names[sender] = who;
  const ctx = Object.values(normalizeMessageContent(m.message)).find(v => v?.contextInfo)?.contextInfo;
  const q = ctx?.quotedMessage
    ? { who: names[ctx.participant] || phone(ctx.participant) || 'Unknown', text: textOf(ctx.quotedMessage) } : null;
  const d = new Date(Number(m.messageTimestamp) * 1000);
  const row = { id: m.key.id, group, who, text, q,
    date: d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    time: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) };
  ids.add(row.id);
  messages.push(row);
  fs.appendFileSync(FILE, JSON.stringify(row) + '\n');
}

async function connect() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ auth: state, version, logger: pino({ level: 'silent' }), markOnlineOnConnect: false, syncFullHistory: true });
  current = sock;
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', ({ connection, qr, lastDisconnect }) => {
    if (qr) QRCode.toDataURL(qr, { margin: 2, width: 280 }).then(u => { qrImage = u; });
    if (connection === 'open') { connected = true; qrImage = null; console.log('Connected'); }
    if (connection === 'close') {
      connected = false;
      if (lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut)
        fs.rmSync('auth', { recursive: true, force: true });
      setTimeout(start, 3000);
    }
  });
  const saveAll = async list => {
    for (const m of list) await save(sock, m).catch(() => {});
  };
  sock.ev.on('messaging-history.set', ({ messages: list }) => saveAll(list));
  sock.ev.on('messages.upsert', ({ messages: list }) => saveAll(list));
}
const start = () => connect().catch(e => { console.log('Connection failed:', e.message); setTimeout(start, 10000); });

http.createServer((req, res) => {
  // Only this PC may read the data
  if (!/^(localhost|127\.0\.0\.1):3000$/.test(req.headers.host || '')) return res.writeHead(403).end();
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/live') {
    const after = Number(url.searchParams.get('after')) || 0;
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ connected, qr: qrImage, total: messages.length, messages: messages.slice(after) }));
  }
  if (url.pathname === '/logout' && req.method === 'POST') {
    if (req.headers.origin !== 'http://' + req.headers.host) return res.writeHead(403).end();
    Promise.resolve(current?.logout()).catch(() => {});
    messages.length = 0; ids.clear(); connected = false;
    fs.rmSync(FILE, { force: true });
    return res.writeHead(204).end();
  }
  if (url.pathname !== '/') return res.writeHead(404).end();
  const html = fs.readFileSync('page.html', 'utf8');
  const script = '<script>' + fs.readFileSync('live-client.js', 'utf8') + '</script>';
  const i = html.lastIndexOf('</body>');
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(html.slice(0, i) + script + html.slice(i));
}).listen(PORT, '127.0.0.1', () => {
  console.log('RC-DC Trace is running. Keep this window open.');
  if (process.platform === 'win32') exec('start "" http://localhost:' + PORT);
});

start();
