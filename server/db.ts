import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_PATH = path.join(DATA_DIR, 'nostaltv.db');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads', 'retromemorial');

let dbInstance: DatabaseSync | null = null;

function ensureDirectories(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      login TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      avatar_url TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
      preferred_quality TEXT NOT NULL DEFAULT 'auto' CHECK (preferred_quality IN ('auto', '1080p', '720p', '480p')),
      notifications_enabled INTEGER NOT NULL DEFAULT 1,
      bio TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS channels (
      id TEXT PRIMARY KEY,
      channel_number INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL DEFAULT 'Canais Abertos',
      description TEXT NOT NULL DEFAULT '',
      stream_url TEXT,
      poster_url TEXT,
      provider_name TEXT NOT NULL DEFAULT 'NostalTV',
      is_live INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS live_streams (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      stream_url TEXT,
      poster_url TEXT,
      active INTEGER NOT NULL DEFAULT 0,
      chat_enabled INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Transmissão',
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_schedules_channel_id ON schedules(channel_id);
    CREATE INDEX IF NOT EXISTS idx_schedules_start_time ON schedules(start_time);

    CREATE TABLE IF NOT EXISTS news_items (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Editorial',
      source_provider TEXT NOT NULL DEFAULT 'editorial',
      external_url TEXT,
      image_url TEXT,
      is_published INTEGER NOT NULL DEFAULT 1,
      published_at TEXT NOT NULL,
      author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_news_published_at ON news_items(published_at);

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'urgent')),
      alert_type TEXT NOT NULL DEFAULT 'system' CHECK (alert_type IN ('system', 'broadcast', 'community', 'custom_message')),
      target_scope TEXT NOT NULL DEFAULT 'all' CHECK (target_scope IN ('all', 'subscribers', 'channel')),
      channel_id TEXT REFERENCES channels(id) ON DELETE SET NULL,
      image_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_alerts_created_at ON alerts(created_at);

    CREATE TABLE IF NOT EXISTS retromemorial_items (
      id TEXT PRIMARY KEY,
      owner_login TEXT NOT NULL,
      title TEXT NOT NULL,
      slug TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('musica', 'livro', 'arquivo', 'video', 'documento', 'software')),
      era_year INTEGER,
      origin TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      readme_content TEXT NOT NULL DEFAULT '',
      license TEXT NOT NULL DEFAULT 'Domínio Público / Preservação',
      visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
      storage_path TEXT,
      file_url TEXT,
      file_size_bytes INTEGER,
      mime_type TEXT,
      checksum_sha256 TEXT,
      stars_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      moderation_notes TEXT NOT NULL DEFAULT '',
      author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (owner_login, slug)
    );

    CREATE INDEX IF NOT EXISTS idx_retro_items_status ON retromemorial_items(status);
    CREATE INDEX IF NOT EXISTS idx_retro_items_owner ON retromemorial_items(owner_login);

    CREATE TABLE IF NOT EXISTS retromemorial_contributions (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES retromemorial_items(id) ON DELETE CASCADE,
      contributor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      commit_hash TEXT NOT NULL,
      change_type TEXT NOT NULL DEFAULT 'metadata_edit' CHECK (change_type IN ('create', 'metadata_edit', 'restoration', 'transcription')),
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'merged', 'rejected')),
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_retro_contribs_item ON retromemorial_contributions(item_id);

    CREATE TABLE IF NOT EXISTS retromemorial_reports (
      id TEXT PRIMARY KEY,
      item_id TEXT NOT NULL REFERENCES retromemorial_items(id) ON DELETE CASCADE,
      reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS retromemorial_stars (
      item_id TEXT NOT NULL REFERENCES retromemorial_items(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (item_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS integration_providers (
      id TEXT PRIMARY KEY,
      provider_key TEXT NOT NULL UNIQUE,
      provider_type TEXT NOT NULL CHECK (provider_type IN ('news_api', 'notifications_webhook', 'push_service')),
      display_name TEXT NOT NULL,
      endpoint_url TEXT NOT NULL DEFAULT '',
      is_enabled INTEGER NOT NULL DEFAULT 0,
      last_sync_at TEXT,
      updated_at TEXT NOT NULL
    );
  `);
}

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    ensureDirectories();
    dbInstance = new DatabaseSync(DB_PATH);
    initializeSchema(dbInstance);
  }
  return dbInstance;
}

export function serializeUser(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    email: String(row.email),
    login: row.login ? String(row.login) : null,
    full_name: String(row.full_name || ''),
    avatar_url: row.avatar_url ? String(row.avatar_url) : null,
    role: String(row.role || 'user'),
    preferred_quality: String(row.preferred_quality || 'auto'),
    notifications_enabled: Boolean(row.notifications_enabled),
    bio: String(row.bio || ''),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function serializeChannel(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    channel_number: Number(row.channel_number),
    name: String(row.name),
    slug: String(row.slug),
    category: String(row.category),
    description: String(row.description || ''),
    stream_url: row.stream_url ? String(row.stream_url) : null,
    poster_url: row.poster_url ? String(row.poster_url) : null,
    provider_name: row.provider_name ? String(row.provider_name) : 'NostalTV',
    is_live: Boolean(row.is_live),
    is_featured: Boolean(row.is_featured),
    active: Boolean(row.active),
    sort_order: Number(row.sort_order || 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function serializeLiveStream(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description || ''),
    stream_url: row.stream_url ? String(row.stream_url) : null,
    poster_url: row.poster_url ? String(row.poster_url) : null,
    active: Boolean(row.active),
    chat_enabled: Boolean(row.chat_enabled),
    updated_at: String(row.updated_at),
  };
}

export function serializeNews(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title),
    summary: String(row.summary || ''),
    content: String(row.content),
    category: String(row.category),
    source_provider: String(row.source_provider || 'editorial'),
    external_url: row.external_url ? String(row.external_url) : null,
    image_url: row.image_url ? String(row.image_url) : null,
    is_published: Boolean(row.is_published),
    published_at: String(row.published_at),
    created_at: String(row.created_at),
  };
}

export function serializeAlert(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    severity: String(row.severity || 'info'),
    alert_type: String(row.alert_type || 'system'),
    target_scope: String(row.target_scope || 'all'),
    channel_id: row.channel_id ? String(row.channel_id) : null,
    image_url: row.image_url ? String(row.image_url) : null,
    is_active: Boolean(row.is_active),
    expires_at: row.expires_at ? String(row.expires_at) : null,
    created_at: String(row.created_at),
  };
}

export function serializeRetroItem(row: Record<string, unknown>) {
  const authorName = row.author_full_name ? String(row.author_full_name) : '';
  const authorLogin = row.author_login ? String(row.author_login) : (row.owner_login ? String(row.owner_login) : null);
  const authorEmail = row.author_email ? String(row.author_email) : undefined;
  return {
    id: String(row.id),
    owner_login: String(row.owner_login),
    title: String(row.title),
    slug: String(row.slug),
    category: String(row.category),
    era_year: row.era_year !== null && row.era_year !== undefined ? Number(row.era_year) : null,
    origin: String(row.origin || ''),
    description: String(row.description),
    readme_content: String(row.readme_content || ''),
    license: String(row.license || 'Domínio Público / Preservação'),
    visibility: String(row.visibility || 'public'),
    storage_path: row.storage_path ? String(row.storage_path) : null,
    file_url: row.file_url ? String(row.file_url) : null,
    file_size_bytes: row.file_size_bytes !== null && row.file_size_bytes !== undefined ? Number(row.file_size_bytes) : null,
    mime_type: row.mime_type ? String(row.mime_type) : null,
    checksum_sha256: row.checksum_sha256 ? String(row.checksum_sha256) : null,
    stars_count: Number(row.stars_count || 0),
    status: String(row.status || 'pending'),
    moderation_notes: String(row.moderation_notes || ''),
    author_id: row.author_id ? String(row.author_id) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    profiles: authorName || authorLogin
      ? {
          full_name: authorName || authorLogin || 'Colaborador',
          login: authorLogin,
          ...(authorEmail ? { email: authorEmail } : {}),
        }
      : null,
  };
}

export function serializeContribution(row: Record<string, unknown>) {
  let payload: Record<string, unknown> = {};
  if (typeof row.payload_json === 'string' && row.payload_json) {
    try {
      payload = JSON.parse(row.payload_json) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }
  const contributorName = row.contributor_full_name ? String(row.contributor_full_name) : '';
  const contributorLogin = row.contributor_login ? String(row.contributor_login) : null;
  const contributorEmail = row.contributor_email ? String(row.contributor_email) : undefined;
  const itemTitle = row.item_title ? String(row.item_title) : '';

  return {
    id: String(row.id),
    item_id: String(row.item_id),
    contributor_id: row.contributor_id ? String(row.contributor_id) : null,
    commit_hash: String(row.commit_hash),
    change_type: String(row.change_type),
    summary: String(row.summary),
    payload,
    status: String(row.status),
    reviewed_at: row.reviewed_at ? String(row.reviewed_at) : null,
    created_at: String(row.created_at),
    profiles: contributorName || contributorLogin
      ? {
          full_name: contributorName || contributorLogin || 'Colaborador',
          login: contributorLogin,
          ...(contributorEmail ? { email: contributorEmail } : {}),
        }
      : null,
    retromemorial_items: itemTitle
      ? {
          title: itemTitle,
          owner_login: row.item_owner_login ? String(row.item_owner_login) : undefined,
          slug: row.item_slug ? String(row.item_slug) : undefined,
        }
      : null,
  };
}

export function serializeReport(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    item_id: String(row.item_id),
    reporter_id: row.reporter_id ? String(row.reporter_id) : null,
    reason: String(row.reason),
    details: String(row.details || ''),
    status: String(row.status || 'open'),
    created_at: String(row.created_at),
    retromemorial_items: row.item_title
      ? {
          title: String(row.item_title),
          owner_login: row.item_owner_login ? String(row.item_owner_login) : undefined,
          slug: row.item_slug ? String(row.item_slug) : undefined,
        }
      : null,
    profiles: row.reporter_full_name || row.reporter_email
      ? {
          full_name: String(row.reporter_full_name || ''),
          email: row.reporter_email ? String(row.reporter_email) : undefined,
        }
      : null,
  };
}

export function serializeIntegration(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    provider_key: String(row.provider_key),
    provider_type: String(row.provider_type),
    display_name: String(row.display_name),
    endpoint_url: String(row.endpoint_url || ''),
    is_enabled: Boolean(row.is_enabled),
    last_sync_at: row.last_sync_at ? String(row.last_sync_at) : null,
    updated_at: String(row.updated_at),
  };
}
