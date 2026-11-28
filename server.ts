import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const ASSETS_DIR = path.resolve(DATA_DIR, 'assets');
const BACKUPS_DIR = path.resolve(DATA_DIR, 'backups');
const STORE_FILE = path.resolve(DATA_DIR, 'folio_store.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  avatarColor: string;
  createdAt: number;
}

interface StoredAssetMeta {
  id: string;
  ownerId: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: number;
}

interface ShareRecord {
  token: string;
  ownerId: string;
  notebookId: string;
  permission: 'editor' | 'viewer';
  createdAt: number;
}

interface StoreSchema {
  users: StoredUser[];
  workspaces: Record<string, any>;
  assets: Record<string, StoredAssetMeta>;
  shares: Record<string, ShareRecord>;
}

function loadStore(): StoreSchema {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        workspaces: parsed.workspaces && typeof parsed.workspaces === 'object' ? parsed.workspaces : {},
        assets: parsed.assets && typeof parsed.assets === 'object' ? parsed.assets : {},
        shares: parsed.shares && typeof parsed.shares === 'object' ? parsed.shares : {},
      };
    }
  } catch (err) {
    console.error('Failed to read store, initializing fresh store:', err);
  }
  return { users: [], workspaces: {}, assets: {}, shares: {} };
}

let store: StoreSchema = loadStore();

function saveStoreAtomic() {
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function hashPassword(password: string, salt?: string) {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signToken(payload: { userId: string; email: string; exp: number }): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): { userId: string; email: string } | null {
  try {
    const [data, sig] = token.split('.');
    if (!data || !sig) return null;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8'));
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) return null;
    return { userId: String(parsed.userId), email: String(parsed.email) };
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: { userId: string; email: string };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }
  const userExists = store.users.some((u) => u.id === verified.userId);
  if (!userExists) {
    res.status(401).json({ error: 'Account not found' });
    return;
  }
  req.authUser = verified;
  next();
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/mp4',
]);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '40mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'folio', timestamp: Date.now() });
  });

  // Auth: Register
  app.post('/api/auth/register', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (
      !name ||
      name.length > 120 ||
      !email ||
      email.length > 254 ||
      !email.includes('@') ||
      password.length < 6 ||
      password.length > 128
    ) {
      res.status(400).json({ error: 'Valid name, email, and password (6–128 chars) are required.' });
      return;
    }

    if (store.users.some((u) => u.email === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const palette = ['#1E3A8A', '#9A3412', '#14532D', '#2B2F36', '#4338CA'];
    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      name,
      email,
      passwordHash: hash,
      salt,
      avatarColor: palette[store.users.length % palette.length],
      createdAt: Date.now(),
    };
    store.users.push(newUser);
    if (req.body?.initialWorkspace && typeof req.body.initialWorkspace === 'object') {
      store.workspaces[newUser.id] = req.body.initialWorkspace;
    }
    saveStoreAtomic();

    const token = signToken({ userId: newUser.id, email: newUser.email, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 });
    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        avatarColor: newUser.avatarColor,
        createdAt: newUser.createdAt,
      },
    });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || email.length > 254 || !password || password.length > 128) {
      res.status(400).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = store.users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ userId: user.id, email: user.email, exp: Date.now() + 1000 * 60 * 60 * 24 * 14 });
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        createdAt: user.createdAt,
      },
    });
  });

  // Auth: Me
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const user = store.users.find((u) => u.id === req.authUser?.userId);
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        createdAt: user.createdAt,
      },
    });
  });

  // Workspace sync: GET
  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const workspace = store.workspaces[userId] || null;
    res.json({ workspace });
  });

  // Workspace sync: PUT with optimistic concurrency check
  app.put('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const incoming = req.body?.workspace;
    const baseVersion = typeof req.body?.baseVersion === 'number' ? req.body.baseVersion : null;
    const force = Boolean(req.body?.force);

    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Invalid workspace payload' });
      return;
    }

    const existing = store.workspaces[userId];
    if (existing && baseVersion !== null && !force && typeof existing.version === 'number' && existing.version > baseVersion) {
      res.status(409).json({
        error: 'Sync conflict detected',
        serverWorkspace: existing,
        serverVersion: existing.version,
      });
      return;
    }

    const nextVersion = existing && typeof existing.version === 'number' ? Math.max(existing.version + 1, (incoming.version || 0) + 1) : (incoming.version || 1);
    const saved = {
      ...incoming,
      version: nextVersion,
      updatedAt: Date.now(),
    };
    store.workspaces[userId] = saved;
    saveStoreAtomic();
    res.json({ ok: true, version: saved.version, updatedAt: saved.updatedAt });
  });

  // Automatic & manual backups
  app.post('/api/backups', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const workspace = store.workspaces[userId];
    if (!workspace) {
      res.status(404).json({ error: 'No workspace saved on server yet' });
      return;
    }
    const backupId = `bkp_${userId}_${Date.now()}.json`;
    const resolved = path.resolve(BACKUPS_DIR, backupId);
    if (!resolved.startsWith(BACKUPS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid backup path' });
      return;
    }
    fs.writeFileSync(resolved, JSON.stringify({ createdAt: Date.now(), userId, workspace }, null, 2), 'utf-8');
    res.status(201).json({ id: backupId, createdAt: Date.now() });
  });

  app.get('/api/backups', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const prefix = `bkp_${userId}_`;
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, 20)
      .map((f) => {
        const stat = fs.statSync(path.join(BACKUPS_DIR, f));
        return { id: f, size: stat.size, createdAt: stat.mtimeMs };
      });
    res.json({ backups: files });
  });

  app.post('/api/backups/:id/restore', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const backupId = path.basename(String(req.params.id || ''));
    if (!/^bkp_usr_[a-f0-9]+_\d+\.json$/.test(backupId) || !backupId.startsWith(`bkp_${userId}_`)) {
      res.status(403).json({ error: 'Forbidden backup access' });
      return;
    }
    const resolved = path.resolve(BACKUPS_DIR, backupId);
    if (!resolved.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Backup not found' });
      return;
    }
    const parsed = JSON.parse(fs.readFileSync(resolved, 'utf-8'));
    if (parsed.workspace) {
      store.workspaces[userId] = { ...parsed.workspace, updatedAt: Date.now(), version: (parsed.workspace.version || 1) + 1 };
      saveStoreAtomic();
    }
    res.json({ workspace: store.workspaces[userId] });
  });

  // Account-level storage management
  app.get('/api/storage/stats', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const ws = store.workspaces[userId];
    const workspaceBytes = ws ? Buffer.byteLength(JSON.stringify(ws), 'utf-8') : 0;
    const userAssets = Object.values(store.assets).filter((a) => a.ownerId === userId);
    const assetBytes = userAssets.reduce((sum, a) => sum + a.size, 0);
    res.json({
      workspaceBytes,
      assetBytes,
      totalBytes: workspaceBytes + assetBytes,
      assetCount: userAssets.length,
      notebookCount: Array.isArray(ws?.notebooks) ? ws.notebooks.length : 0,
      pageCount: Array.isArray(ws?.pages) ? ws.pages.length : 0,
    });
  });

  // Assets: Upload base64 binary safely (PDF, image, audio)
  app.post('/api/assets', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const fileName = path.basename(String(req.body?.fileName || 'asset'));
    const mimeType = String(req.body?.mimeType || '');
    const dataBase64 = String(req.body?.dataBase64 || '');

    if (!ALLOWED_MIME_TYPES.has(mimeType) || !dataBase64) {
      res.status(400).json({ error: 'Unsupported asset type or missing data' });
      return;
    }

    const buffer = Buffer.from(dataBase64, 'base64');
    if (buffer.byteLength > 25 * 1024 * 1024) {
      res.status(413).json({ error: 'Asset exceeds 25 MB limit' });
      return;
    }

    const id = `ast_${crypto.randomBytes(10).toString('hex')}`;
    const resolved = path.resolve(ASSETS_DIR, id);
    if (!resolved.startsWith(ASSETS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid asset path' });
      return;
    }

    fs.writeFileSync(resolved, buffer);
    store.assets[id] = {
      id,
      ownerId: userId,
      fileName,
      mimeType,
      size: buffer.byteLength,
      createdAt: Date.now(),
    };
    saveStoreAtomic();

    res.status(201).json({ asset: store.assets[id] });
  });

  app.get('/api/assets/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = path.basename(String(req.params.id || ''));
    if (!/^ast_[a-f0-9]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid asset ID' });
      return;
    }
    const meta = store.assets[id];
    if (!meta || meta.ownerId !== req.authUser!.userId) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }
    const resolved = path.resolve(ASSETS_DIR, id);
    if (!resolved.startsWith(ASSETS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Asset binary missing' });
      return;
    }
    res.setHeader('Content-Type', meta.mimeType);
    res.sendFile(resolved);
  });

  // Collaborative sharing endpoints
  app.post('/api/collaborate/share', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.authUser!.userId;
    const notebookId = String(req.body?.notebookId || '').trim();
    const permission = req.body?.permission === 'viewer' ? 'viewer' : 'editor';
    if (!notebookId) {
      res.status(400).json({ error: 'notebookId required' });
      return;
    }
    const ownerWs = store.workspaces[userId];
    const ownsNotebook = Array.isArray(ownerWs?.notebooks) && ownerWs.notebooks.some((n: any) => n.id === notebookId);
    if (!ownsNotebook) {
      res.status(403).json({ error: 'Notebook not found in your workspace' });
      return;
    }
    const token = `sh_${crypto.randomBytes(8).toString('hex')}`;
    store.shares[token] = {
      token,
      ownerId: userId,
      notebookId,
      permission,
      createdAt: Date.now(),
    };
    saveStoreAtomic();
    res.status(201).json({ shareToken: token, permission });
  });

  app.get('/api/shared/:token', (req, res) => {
    const token = String(req.params.token || '');
    const record = store.shares[token];
    if (!record) {
      res.status(404).json({ error: 'Shared notebook link not found' });
      return;
    }
    const ownerWs = store.workspaces[record.ownerId];
    if (!ownerWs) {
      res.status(404).json({ error: 'Owner workspace unavailable' });
      return;
    }
    const notebook = (ownerWs.notebooks || []).find((n: any) => n.id === record.notebookId);
    const sections = (ownerWs.sections || []).filter((s: any) => s.notebookId === record.notebookId);
    const pages = (ownerWs.pages || []).filter((p: any) => p.notebookId === record.notebookId);
    if (!notebook) {
      res.status(404).json({ error: 'Shared notebook not found' });
      return;
    }
    res.json({
      permission: record.permission,
      notebook,
      sections,
      pages,
    });
  });

  // Create HTTP server & attach WebSocket real-time collaboration engine
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  interface PeerClient {
    ws: WebSocket;
    peerId: string;
    name: string;
    color: string;
    roomId: string;
    cursor?: { x: number; y: number; pageId: string };
  }

  const rooms = new Map<string, Set<PeerClient>>();

  function broadcastRoom(roomId: string, payload: any, excludePeerId?: string) {
    const peers = rooms.get(roomId);
    if (!peers) return;
    const msg = JSON.stringify(payload);
    for (const peer of peers) {
      if (peer.peerId !== excludePeerId && peer.ws.readyState === WebSocket.OPEN) {
        peer.ws.send(msg);
      }
    }
  }

  function broadcastPresence(roomId: string) {
    const peers = rooms.get(roomId);
    if (!peers) return;
    const list = Array.from(peers).map((p) => ({
      peerId: p.peerId,
      name: p.name,
      color: p.color,
      cursor: p.cursor,
    }));
    broadcastRoom(roomId, { type: 'presence:list', peers: list });
  }

  wss.on('connection', (ws) => {
    let client: PeerClient | null = null;

    ws.on('message', (raw) => {
      try {
        const rawStr = raw.toString();
        if (rawStr.length > 2 * 1024 * 1024) return;
        const msg = JSON.parse(rawStr);
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'room:join') {
          if (client && rooms.has(client.roomId)) {
            rooms.get(client.roomId)!.delete(client);
            broadcastPresence(client.roomId);
          }
          const roomId = String(msg.roomId || 'default').slice(0, 64);
          client = {
            ws,
            peerId: String(msg.peerId || crypto.randomBytes(4).toString('hex')).slice(0, 48),
            name: String(msg.name || 'Collaborator').slice(0, 64),
            color: String(msg.color || '#1E3A8A').slice(0, 24),
            roomId,
          };
          if (!rooms.has(roomId)) rooms.set(roomId, new Set());
          rooms.get(roomId)!.add(client);
          broadcastPresence(roomId);
          return;
        }

        if (!client) return;

        if (msg.type === 'cursor:move') {
          client.cursor = msg.cursor;
          broadcastRoom(
            client.roomId,
            { type: 'cursor:move', peerId: client.peerId, name: client.name, color: client.color, cursor: msg.cursor },
            client.peerId
          );
          return;
        }

        if (
          msg.type === 'stroke:add' ||
          msg.type === 'stroke:delete' ||
          msg.type === 'element:upsert' ||
          msg.type === 'element:delete' ||
          msg.type === 'page:update' ||
          msg.type === 'comment:add'
        ) {
          broadcastRoom(client.roomId, { ...msg, senderId: client.peerId }, client.peerId);
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      if (client && rooms.has(client.roomId)) {
        rooms.get(client.roomId)!.delete(client);
        broadcastPresence(client.roomId);
        if (rooms.get(client.roomId)!.size === 0) {
          rooms.delete(client.roomId);
        }
      }
    });
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FOLIO server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
