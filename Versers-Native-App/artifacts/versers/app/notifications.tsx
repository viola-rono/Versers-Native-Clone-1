import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import { Notification } from "@/lib/types";
import { useAuth } from "@/contexts/AuthContext";

const notifIcon = (type: string) => {
  switch (type) {
    case "like": return "heart";
    case "comment": return "message-circle";
    case "follow": return "user-plus";
    case "mention": return "at-sign";
    case "repost": return "repeat";
    case "message": return "message-square";
    default: return "bell";
  }
};

const notifColor = (type: string) => {
  switch (type) {
    case "like": return "#EF4444";
    case "comment": return "#3B82F6";
    case "follow": return "#8B5CF6";
    case "mention": return "#F59E0B";
    case "repost": return "#22C55E";
    case "message": return "#06B6D4";
    default: return "#6B7280";
  }
};

export default function NotificationsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(60);
    setNotifications(data ?? []);
    setLoading(false);
  }, [user]);

  const markAllRead = useCallback(async () => {
    if (!user) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }, [user]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setNotifications((prev) => [payload.new as Notification, ...prev]);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  useEffect(() => {
    if (!loading && user) {
      const unread = notifications.some((n) => !n.is_read);
      if (unread) markAllRead();
    }
  }, [loading, notifications, user, markAllRead]);

  const formatTime = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  const handleNotifPress = (item: Notification) => {
    if (!item.is_read) {
      supabase.from("notifications").update({ is_read: true }).eq("id", item.id).then(() => {
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
        );
      });
    }
    const data = item.data as Record<string, string> | null;
    if (item.type === "message" && data?.conversationId) {
      router.push(`/chat/${data.conversationId}`);
    } else if ((item.type === "like" || item.type === "comment" || item.type === "repost") && data?.postId) {
      router.push("/(tabs)/feed");
    } else if (item.type === "follow" && data?.actor_id) {
      router.push(`/profile/${data.actor_id}`);
    }
  };

  const renderItem = ({ item }: { item: Notification }) => (
    <TouchableOpacity
      style={[
        styles.notifItem,
        {
          backgroundColor: item.is_read ? colors.background : `${colors.primary}10`,
          borderBottomColor: colors.border,
        },
      ]}
      onPress={() => handleNotifPress(item)}
      activeOpacity={0.75}
    >
      <View style={[styles.notifIcon, { backgroundColor: `${notifColor(item.type)}20` }]}>
        <Feather name={notifIcon(item.type) as any} size={18} color={notifColor(item.type)} />
      </View>
      <View style={styles.notifContent}>
        <Text style={[styles.notifTitle, { color: colors.foreground }]} selectable={false}>{item.title}</Text>
        <Text style={[styles.notifBody, { color: colors.mutedForeground }]} numberOfLines={2} selectable={false}>
          {item.body}
        </Text>
        <Text style={[styles.notifTime, { color: colors.mutedForeground }]} selectable={false}>
          {formatTime(item.created_at)}
        </Text>
      </View>
      {!item.is_read && (
        <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
      )}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]} selectable={false}>Notifications</Text>
        <TouchableOpacity onPress={markAllRead}>
          <Text style={[styles.markRead, { color: colors.primary }]} selectable={false}>Mark all read</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="bell-off" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]} selectable={false}>No notifications</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]} selectable={false}>
                Activity from followers will appear here
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18, fontWeight: "700" },
  markRead: { fontSize: 13, fontWeight: "500" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  notifItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  notifIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  notifContent: { flex: 1 },
  notifTitle: { fontSize: 14, fontWeight: "600" },
  notifBody: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  notifTime: { fontSize: 11, marginTop: 5 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6, flexShrink: 0 },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700" },
  emptyText: { fontSize: 14, textAlign: "center", paddingHorizontal: 40 },
});
