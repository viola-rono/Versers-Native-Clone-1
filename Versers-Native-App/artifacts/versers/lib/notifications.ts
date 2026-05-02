import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";

export const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

export type NotificationType =
  | "like"
  | "comment"
  | "follow"
  | "message"
  | "mention"
  | "repost";

export interface PushPayload {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: "default" | null;
  badge?: number;
  channelId?: string;
  priority?: "default" | "normal" | "high";
}

export const ANDROID_CHANNELS = [
  {
    id: "social",
    name: "Social Activity",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 100, 200, 100],
    lightColor: "#8B5CF6",
    sound: "default",
  },
  {
    id: "messages",
    name: "Messages",
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250],
    lightColor: "#8B5CF6",
    sound: "default",
  },
  {
    id: "general",
    name: "General",
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: "default",
  },
] as const;

export async function setupNotificationChannels() {
  if (Platform.OS !== "android") return;
  for (const channel of ANDROID_CHANNELS) {
    await Notifications.setNotificationChannelAsync(channel.id, {
      name: channel.name,
      importance: channel.importance,
      vibrationPattern: "vibrationPattern" in channel ? channel.vibrationPattern : undefined,
      lightColor: "lightColor" in channel ? channel.lightColor : undefined,
    });
  }
}

export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!Device.isDevice) {
    return null;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return null;
  }

  try {
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const token = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    return token.data;
  } catch {
    return null;
  }
}

export async function sendPushNotification(payload: PushPayload): Promise<boolean> {
  try {
    const response = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...payload,
        sound: payload.sound ?? "default",
        priority: payload.priority ?? "high",
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function sendBatchPushNotifications(
  payloads: PushPayload[]
): Promise<void> {
  if (!payloads.length) return;
  try {
    await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payloads),
    });
  } catch {}
}

export function buildNotificationPayload(
  type: NotificationType,
  actorName: string,
  targetToken: string,
  extra?: {
    postId?: string;
    conversationId?: string;
    actorId?: string;
    messagePreview?: string;
    commentPreview?: string;
  }
): PushPayload {
  const channelId = type === "message" ? "messages" : "social";

  switch (type) {
    case "like":
      return {
        to: targetToken,
        title: "New Like",
        body: `${actorName} liked your post`,
        data: { type, postId: extra?.postId, actorId: extra?.actorId },
        channelId,
      };
    case "comment":
      return {
        to: targetToken,
        title: "New Comment",
        body: extra?.commentPreview
          ? `${actorName}: ${extra.commentPreview}`
          : `${actorName} commented on your post`,
        data: { type, postId: extra?.postId, actorId: extra?.actorId },
        channelId,
      };
    case "follow":
      return {
        to: targetToken,
        title: "New Follower",
        body: `${actorName} started following you`,
        data: { type, actorId: extra?.actorId },
        channelId,
      };
    case "repost":
      return {
        to: targetToken,
        title: "Post Reposted",
        body: `${actorName} reposted your post`,
        data: { type, postId: extra?.postId, actorId: extra?.actorId },
        channelId,
      };
    case "mention":
      return {
        to: targetToken,
        title: "You were mentioned",
        body: `${actorName} mentioned you in a post`,
        data: { type, postId: extra?.postId, actorId: extra?.actorId },
        channelId,
      };
    case "message":
      return {
        to: targetToken,
        title: actorName,
        body: extra?.messagePreview ?? "Sent you a message",
        data: { type, conversationId: extra?.conversationId, actorId: extra?.actorId },
        channelId,
        priority: "high",
      };
    default:
      return {
        to: targetToken,
        title: "Versers",
        body: "You have a new notification",
        data: { type },
        channelId: "general",
      };
  }
}
