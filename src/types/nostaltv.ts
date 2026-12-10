export type UserRole = 'user' | 'moderator' | 'admin';

export interface Profile {
  id: string;
  email: string;
  login?: string | null;
  full_name: string;
  avatar_url?: string | null;
  role: UserRole;
  preferred_quality: 'auto' | '1080p' | '720p' | '480p';
  notifications_enabled: boolean;
  bio: string;
  created_at: string;
  updated_at: string;
}

export interface Channel {
  id: string;
  channel_number: number;
  name: string;
  slug: string;
  category: string;
  description: string;
  stream_url: string | null;
  poster_url: string | null;
  provider_name?: string;
  is_live: boolean;
  is_featured: boolean;
  active?: boolean;
  sort_order?: number;
  created_at: string;
  updated_at: string;
}

export interface LiveStreamConfig {
  id: string;
  title: string;
  description: string;
  stream_url: string | null;
  poster_url: string | null;
  active: boolean;
  chat_enabled: boolean;
  updated_at: string;
}

export interface ChannelSchedule {
  id: string;
  channel_id: string;
  title: string;
  description: string;
  category: string;
  start_time: string;
  end_time: string;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  source_provider: string;
  external_url: string | null;
  image_url: string | null;
  is_published: boolean;
  published_at: string;
  created_at: string;
}

export interface AlertItem {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'urgent';
  alert_type: 'system' | 'broadcast' | 'community' | 'custom_message';
  target_scope: 'all' | 'subscribers' | 'channel';
  channel_id: string | null;
  image_url?: string | null;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export type MemorialCategory = 'musica' | 'livro' | 'arquivo' | 'video' | 'documento' | 'software';

export interface RetroMemorialItem {
  id: string;
  owner_login?: string;
  title: string;
  slug: string;
  category: MemorialCategory;
  era_year: number | null;
  origin: string;
  description: string;
  readme_content?: string;
  license: string;
  visibility?: 'public' | 'private';
  storage_path: string | null;
  file_url: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  checksum_sha256: string | null;
  stars_count?: number;
  status: 'pending' | 'approved' | 'rejected';
  moderation_notes: string;
  author_id: string | null;
  created_at: string;
  updated_at: string;
  profiles?: { full_name: string; email?: string; login?: string | null } | null;
}

export interface RetroMemorialContribution {
  id: string;
  item_id: string;
  contributor_id: string | null;
  commit_hash: string;
  change_type: 'create' | 'metadata_edit' | 'restoration' | 'transcription';
  summary: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'merged' | 'rejected';
  reviewed_at: string | null;
  created_at: string;
  profiles?: { full_name: string; email?: string; login?: string | null } | null;
  retromemorial_items?: { title: string; owner_login?: string; slug?: string } | null;
}

export interface RetroMemorialReport {
  id: string;
  item_id: string;
  reporter_id: string | null;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
  retromemorial_items?: { title: string; owner_login?: string; slug?: string } | null;
  profiles?: { full_name: string; email?: string } | null;
}

export interface IntegrationProvider {
  id: string;
  provider_key: string;
  provider_type: 'news_api' | 'notifications_webhook' | 'push_service';
  display_name: string;
  endpoint_url: string;
  is_enabled: boolean;
  last_sync_at: string | null;
  updated_at: string;
}

export interface AdminStats {
  totalUsers: number;
  totalChannels: number;
  liveChannels: number;
  activeAlerts: number;
  publishedNews: number;
  approvedMemorialItems: number;
  pendingModeration: number;
  openReports?: number;
}
