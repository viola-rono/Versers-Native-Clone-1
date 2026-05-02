# Versers — React Native / Expo App

## Project Overview
Versers is a social media + direct messaging mobile app built with Expo SDK 54 and Supabase. It features posts/feed, real-time chat, notifications, followers, profiles, and full permission management.

## Architecture
- **Framework:** Expo SDK 54, React Native 0.81.5, Expo Router (file-based routing)
- **Backend:** Supabase (auth, realtime, database, storage)
- **State:** React Query (@tanstack/react-query)
- **UI:** Custom dark-themed design with `constants/colors.ts`, `expo-image`, Feather icons

## Key Environment Variables
- `EXPO_PUBLIC_SUPABASE_URL` — Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon key

## File Structure
```
app/
  _layout.tsx          — Root layout with QueryClient, AuthProvider, GestureHandler
  index.tsx            — Entry: checks T&C acceptance → auth → profile → feed
  terms.tsx            — Terms & Conditions gate screen (blocking, scroll-to-bottom + checkbox)
  (auth)/              — Auth screens: login, register, OTP, forgot-password, setup-profile
  (tabs)/              — Main tabs: feed, chat, explore, profile
  chat/[id].tsx        — Direct message screen with realtime, message status, long-press actions
  profile/[id].tsx     — User profile with followers/following counts
  notifications.tsx    — Realtime notifications list
  settings/index.tsx   — Settings: account, permissions, privacy, notifications, help & legal
  followers/[userId].tsx — Followers/Following list
  edit-profile.tsx     — Edit profile modal
  new-chat.tsx         — New conversation modal

components/
  PostCard.tsx         — Feed post card (React.memo, expo-image with blurhash placeholder)
  MessageBubble.tsx    — Chat bubble (React.memo, double-tick status icons, reply/edit)
  UserCard.tsx         — User list card (React.memo, follow/unfollow)
  Avatar.tsx           — User avatar with online indicator
  AutolinkText.tsx     — Text with clickable links/mentions
  ErrorBoundary.tsx    — Catches render errors gracefully

hooks/
  useAuth.ts           — Auth context consumer
  useColors.ts         — Color palette hook
  usePermissions.ts    — All 7 permission types with rationale alerts
  usePushNotifications.ts — Expo push token registration

lib/
  supabase.ts          — Supabase client
  types.ts             — TypeScript types (Profile, Post, Message, Conversation, etc.)
  security.ts          — Input sanitization, validation, masking utilities
  termsText.ts         — Full 15-section Terms & Privacy legal text (v1.0.0)
  notifications.ts     — Push notification helpers

contexts/
  AuthContext.tsx       — Session, profile, user state; signOut

constants/
  colors.ts            — Dark-theme color palette (primary purple, online green, verified blue)
```

## Features Implemented

### Authentication
- Email/password login & registration
- 8-digit OTP verification with success/fail states
- Forgot password flow
- Profile setup on first login
- Biometric check (expo-local-authentication) available for sensitive flows

### Terms & Conditions Gate
- Blocking screen on first launch (`app/terms.tsx`)
- 15-section legal document with Privacy Policy embedded
- Scroll-to-bottom detection required before checkbox activates
- AsyncStorage key: `@versers_terms_accepted`
- Accessible as read-only from Settings → Help & Legal

### Permissions (7 types)
All in `hooks/usePermissions.ts`:
- **Camera** — via `expo-image-picker`
- **Microphone** — via `expo-image-picker`
- **Photo Library / Storage** — via `expo-image-picker`
- **Location** — via `expo-location`
- **Contacts** — via `expo-contacts`
- **Notifications** — via `expo-notifications`
- **Biometric** — via `expo-local-authentication`

Each shows a rationale Alert before the native system dialog. If denied, directs to device Settings.

### Performance (60fps target)
- `React.memo` on `PostCard`, `MessageBubble`, `UserCard`
- `expo-image` with `blurhash` placeholders (200ms fade transition)
- FlatList: `removeClippedSubviews`, `maxToRenderPerBatch`, `windowSize`, `initialNumToRender`
- React Compiler enabled (`reactCompiler: true`)

### Security
- `lib/security.ts`: `sanitizeText`, `sanitizeUsername`, `sanitizeDisplayName`, `sanitizeBio`, `sanitizeMessageContent`
- `isValidEmail`, `isValidUsername`, `isValidPassword` validators
- `maskSensitiveValue` to prevent token logging
- `hasSqlInjection` detection

### Chat (real-time)
- Supabase realtime subscription per conversation
- Message status: pending → sent → delivered → seen
- Double-tick delivery/seen indicators (blue when seen)
- Long-press context menu: Copy, Reply, Edit, Delete, Forward
- Online presence indicator on avatar

### Feed & Social
- Posts with media (expo-image blurhash), likes, comments, saves, shares
- Follow/unfollow with push notification on follow
- Verified badge (`colors.verified`)
- Notifications: likes, follows, comments (realtime)

## Installed Packages (key additions)
- `expo-local-authentication` ~17.0.8 — biometric auth
- `expo-contacts` ~15.0.11 — contacts permission
- `expo-clipboard` ~8.0.8 — clipboard in chat (replaces deprecated react-native Clipboard)

## iOS Info.plist Permissions
Camera, Microphone, Photo Library, Photo Library Add, Location When In Use, Contacts, Face ID

## Android Permissions
CAMERA, RECORD_AUDIO, READ/WRITE_EXTERNAL_STORAGE, READ_MEDIA_IMAGES/VIDEO, FINE/COARSE_LOCATION, READ_CONTACTS, POST_NOTIFICATIONS, USE_BIOMETRIC, USE_FINGERPRINT
