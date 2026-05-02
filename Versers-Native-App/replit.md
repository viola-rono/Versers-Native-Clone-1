# Versers — Social Media + Messaging Mobile App

## Overview

Versers is a full-featured social media and direct messaging mobile app built with Expo React Native and Supabase as the backend. It features a dark violet-themed UI, real-time chat, social feed, user discovery, and profile management.

## Architecture

- **Framework**: Expo SDK 54 with Expo Router (file-based routing)
- **Backend**: Supabase (Auth, Realtime, Storage, PostgreSQL)
- **UI Theme**: Dark mode, primary color `#8B5CF6` (violet), background `#0A0A0F`
- **Navigation**: 5-tab layout (Chat, Explore, Post, Feed, Profile)

## Directory Structure

```
artifacts/versers/
├── app/
│   ├── _layout.tsx              # Root layout with AuthProvider, QueryClient, GestureHandler
│   ├── index.tsx                # Auth redirect logic
│   ├── (auth)/
│   │   ├── _layout.tsx          # Auth stack
│   │   ├── index.tsx            # Welcome screen
│   │   ├── sign-in.tsx          # Email/password sign-in
│   │   ├── sign-up.tsx          # Email/password sign-up
│   │   ├── verify-otp.tsx       # OTP verification
│   │   └── setup-profile.tsx    # 3-step profile creation
│   ├── (tabs)/
│   │   ├── _layout.tsx          # 5-tab navigation
│   │   ├── feed.tsx             # Social feed with likes/comments/saves
│   │   ├── chat.tsx             # Conversations list
│   │   ├── explore.tsx          # User discovery
│   │   ├── create.tsx           # Post creation
│   │   └── profile.tsx          # Own profile with post grid
│   ├── chat/[id].tsx            # Real-time chat with typing indicators
│   ├── profile/[id].tsx         # Other user's profile
│   ├── notifications.tsx        # Notification center
│   ├── settings/index.tsx       # Settings screen
│   ├── edit-profile.tsx         # Profile editing modal
│   └── new-chat.tsx             # New conversation modal
├── components/
│   ├── Avatar.tsx
│   ├── PostCard.tsx
│   ├── UserCard.tsx
│   ├── MessageBubble.tsx
│   ├── ErrorBoundary.tsx
│   └── ErrorFallback.tsx
├── contexts/
│   └── AuthContext.tsx           # Auth state: session, profile, signIn/Out, refreshProfile
├── hooks/
│   └── useColors.ts             # Theme-aware color tokens
├── lib/
│   ├── supabase.ts              # Supabase client (AsyncStorage persistence)
│   └── types.ts                 # TypeScript interfaces
├── constants/
│   └── colors.ts                # Design tokens (dark + light palettes)
└── assets/images/icon.png       # App icon (purple V logo)
```

## Supabase Tables Used

- `profiles` — user profiles (username, full_name, bio, avatar_url, location, followers_count, following_count)
- `posts` — social posts (content, media_urls, background_color, likes_count, comments_count, saves_count)
- `post_likes`, `post_saves`, `post_reposts` — engagement actions
- `comments` — post comments with threading support
- `conversations` — DM conversations
- `conversation_participants` — who is in each conversation
- `messages` — chat messages with status (sent/delivered/read)
- `typing_indicators` — real-time typing state
- `follows` — follow relationships
- `notifications` — in-app notifications
- Storage buckets: `avatars`, `post-media`

## Environment Variables

- `EXPO_PUBLIC_SUPABASE_URL` — Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key

## Push Notifications

- **`lib/notifications.ts`** — Core service: Android channel setup, `registerForPushNotificationsAsync()`, `sendPushNotification()`, `buildNotificationPayload()` for each notification type
- **`hooks/usePushNotifications.ts`** — Hook that registers the Expo push token on login, saves it to `profiles.push_token`, sets `Notifications.setNotificationHandler` for foreground display, and handles notification taps to navigate to the right screen
- **`components/NotificationBadge.tsx`** — Realtime unread count badge (subscribes to `notifications` table changes via Supabase Realtime)
- **Triggers**:
  - **Like**: `PostCard.toggleLike` → sends push to post owner + inserts `notifications` row
  - **Follow**: `UserCard.toggleFollow` → sends push to followed user + inserts `notifications` row
  - **Message**: `chat/[id].sendMessage` → sends push to recipient (uses `push_token` from their profile)
- **Android channels**: `social` (HIGH importance, violet light), `messages` (MAX importance), `general` (DEFAULT)
- **Notification tap routing**: like/comment/repost → feed, follow → actor's profile, message → conversation

## Running the App

The app runs via the "Start application" workflow on port 24201. Scan the QR code in the workflow logs with Expo Go, or open the web version via the preview pane.

## Key Design Decisions

- Always dark theme (no light mode toggle at the OS level)
- `useColors()` hook returns design tokens, supports both dark/light palettes
- `AuthProvider` handles session persistence via `@react-native-async-storage/async-storage`
- Chat uses Supabase Realtime subscriptions (`postgres_changes`) for live updates
- Post grid uses `(screen_width - 3) / 3` per cell for a perfect 3-column layout
- Tab bar uses `expo-blur` on iOS for a frosted glass effect
