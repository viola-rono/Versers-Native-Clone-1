import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import { Conversation } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/contexts/AuthContext";

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const fetchConversations = useCallback(async () => {
    if (!user) return;
    const { data: participations } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);

    if (!participations?.length) {
      setConversations([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const convIds = participations.map((p) => p.conversation_id);
    const { data: convs } = await supabase
      .from("conversations")
      .select("*")
      .in("id", convIds)
      .order("updated_at", { ascending: false });

    if (convs) {
      const enriched = await Promise.all(
        convs.map(async (conv) => {
          const { data: participants } = await supabase
            .from("conversation_participants")
            .select("profiles(*)")
            .eq("conversation_id", conv.id)
            .neq("user_id", user.id);

          const { data: messages } = await supabase
            .from("messages")
            .select("*")
            .eq("conversation_id", conv.id)
            .order("created_at", { ascending: false })
            .limit(1);

          const otherUser = participants?.[0]?.profiles as unknown as typeof conversations[0]["other_user"];
          return {
            ...conv,
            other_user: otherUser,
            last_message: messages?.[0],
          } as Conversation;
        })
      );
      setConversations(enriched);
    }
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useEffect(() => {
    fetchConversations();
    const channel = supabase
      .channel("conversations_changes")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, fetchConversations)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchConversations]);

  const filtered = conversations.filter((c) => {
    const name = c.other_user?.full_name ?? c.other_user?.username ?? "";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  const formatTime = (ts: string | undefined) => {
    if (!ts) return "";
    const diff = Date.now() - new Date(ts).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return "now";
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
  };

  const renderItem = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      style={[styles.convItem, { borderBottomColor: colors.border }]}
      onPress={() => router.push(`/chat/${item.id}`)}
      activeOpacity={0.7}
    >
      <Avatar uri={item.other_user?.avatar_url} size={52} />
      <View style={styles.convInfo}>
        <View style={styles.convRow}>
          <Text style={[styles.convName, { color: colors.foreground }]} numberOfLines={1}>
            {item.other_user?.full_name ?? item.other_user?.username ?? "Unknown"}
          </Text>
          <Text style={[styles.convTime, { color: colors.mutedForeground }]}>
            {formatTime(item.last_message?.created_at)}
          </Text>
        </View>
        <Text style={[styles.convPreview, { color: colors.mutedForeground }]} numberOfLines={1}>
          {item.last_message?.content ?? "Start a conversation"}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Messages</Text>
        <TouchableOpacity onPress={() => router.push("/new-chat")}>
          <Feather name="edit" size={22} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <View style={[styles.searchWrap, { backgroundColor: colors.secondary }]}>
        <Feather name="search" size={16} color={colors.mutedForeground} />
        <TextInput
          style={[styles.searchInput, { color: colors.foreground }]}
          placeholder="Search messages..."
          placeholderTextColor={colors.mutedForeground}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={10}
          initialNumToRender={15}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchConversations(); }} tintColor={colors.primary} />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="message-circle" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No messages</Text>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                Start a conversation with someone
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
  title: { fontSize: 22, fontWeight: "800", letterSpacing: -0.5 },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 12,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  convItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  convInfo: { flex: 1, marginLeft: 12 },
  convRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  convName: { fontSize: 15, fontWeight: "600", flex: 1, marginRight: 8 },
  convTime: { fontSize: 12 },
  convPreview: { fontSize: 13, marginTop: 2 },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700" },
  emptyText: { fontSize: 14, textAlign: "center", paddingHorizontal: 40 },
});
