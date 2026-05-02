import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import { Post } from "@/lib/types";
import { PostCard } from "@/components/PostCard";
import { NotificationBadge } from "@/components/NotificationBadge";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";

export default function FeedScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const router = useRouter();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPosts = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("posts")
      .select(`*, profiles(id, username, full_name, avatar_url, is_verified)`)
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .limit(30);

    if (data) {
      const likedIds = await supabase
        .from("likes")
        .select("post_id")
        .eq("user_id", user.id);
      const savedIds = await supabase
        .from("saves")
        .select("post_id")
        .eq("user_id", user.id);

      const likedSet = new Set(likedIds.data?.map((l) => l.post_id) ?? []);
      const savedSet = new Set(savedIds.data?.map((s) => s.post_id) ?? []);

      setPosts(
        data.map((p) => ({
          ...p,
          is_liked: likedSet.has(p.id),
          is_saved: savedSet.has(p.id),
        }))
      );
    }
    setLoading(false);
    setRefreshing(false);
  }, [user]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchPosts();
  };

  const renderEmpty = () => (
    <View style={styles.emptyState}>
      <Feather name="film" size={40} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No posts yet</Text>
      <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
        Follow people to see their posts here
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.logo, { color: colors.foreground }]}>versers</Text>
        <TouchableOpacity onPress={() => router.push("/notifications")} style={{ position: "relative" }}>
          <Feather name="bell" size={22} color={colors.foreground} />
          <NotificationBadge size={16} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <PostCard post={item} onUpdate={fetchPosts} />}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews
          maxToRenderPerBatch={5}
          windowSize={7}
          initialNumToRender={8}
          updateCellsBatchingPeriod={50}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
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
  logo: {
    fontSize: 24,
    fontWeight: "800",
    letterSpacing: -1,
  },
  loadingState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    paddingTop: 12,
    paddingBottom: 100,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  emptyText: {
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 40,
  },
});
