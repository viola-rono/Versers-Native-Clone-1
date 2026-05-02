export interface Profile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  location: string | null;
  is_verified: boolean;
  followers_count: number;
  following_count: number;
  posts_count: number;
  push_token: string | null;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string | null;
  media_urls: string[] | null;
  media_type: string | null;
  background_color: string | null;
  aspect_ratio: string;
  likes_count: number;
  comments_count: number;
  reposts_count: number;
  saves_count: number;
  visibility: string;
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  is_liked?: boolean;
  is_saved?: boolean;
  is_reposted?: boolean;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  likes_count: number;
  created_at: string;
  profiles?: Profile;
  replies?: Comment[];
  is_liked?: boolean;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  media_urls: string[] | null;
  message_type: string;
  status: string;
  reply_to: string | null;
  is_edited?: boolean;
  created_at: string;
  profiles?: Profile;
  reply_message?: Message;
}

export interface Conversation {
  id: string;
  type: string;
  title: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  participants?: Profile[];
  last_message?: Message;
  unread_count?: number;
  other_user?: Profile;
}

export interface Follow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}
