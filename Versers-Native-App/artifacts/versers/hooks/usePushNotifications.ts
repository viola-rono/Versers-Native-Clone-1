import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";
import { registerForPushNotificationsAsync, setupNotificationChannels } from "@/lib/notifications";

export interface NotificationData {
  type: string;
  postId?: string;
  conversationId?: string;
  actorId?: string;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function usePushNotifications(userId: string | undefined) {
  const router = useRouter();
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<string>("undetermined");
  const notificationListener = useRef<Notifications.EventSubscription | null>(null);
  const responseListener = useRef<Notifications.EventSubscription | null>(null);

  useEffect(() => {
    if (!userId) return;

    setupNotificationChannels();

    registerForPushNotificationsAsync().then(async (token) => {
      if (!token) {
        setPermissionStatus("denied");
        return;
      }
      setPermissionStatus("granted");
      setExpoPushToken(token);

      await supabase
        .from("profiles")
        .update({ push_token: token })
        .eq("id", userId);
    });

    notificationListener.current = Notifications.addNotificationReceivedListener(
      (_notification) => {
      }
    );

    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as NotificationData;
        handleNotificationNavigation(data, router);
      }
    );

    return () => {
      if (notificationListener.current) {
        notificationListener.current.remove();
      }
      if (responseListener.current) {
        responseListener.current.remove();
      }
    };
  }, [userId, router]);

  return { expoPushToken, permissionStatus };
}

function handleNotificationNavigation(
  data: NotificationData,
  router: ReturnType<typeof useRouter>
) {
  if (!data?.type) return;

  switch (data.type) {
    case "message":
      if (data.conversationId) {
        router.push(`/chat/${data.conversationId}`);
      }
      break;
    case "like":
    case "comment":
    case "repost":
    case "mention":
      if (data.postId) {
        router.push(`/(tabs)/feed`);
      }
      break;
    case "follow":
      if (data.actorId) {
        router.push(`/profile/${data.actorId}`);
      }
      break;
    default:
      router.push("/notifications");
  }
}

export async function getRecipientToken(userId: string): Promise<string | null> {
  const { data } = await supabase
    .from("profiles")
    .select("push_token")
    .eq("id", userId)
    .single();
  return data?.push_token ?? null;
}
