import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import { Post, Profile } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/contexts/AuthContext";

const { width } = Dimensions.get("window");
const GRID_SIZE = (width - 3) / 3;

export default function ProfileDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [following, setFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id || !user) return;
    const [profileRes, postsRes, followRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", id).single(),
      supabase.from("posts").select("*").eq("user_id", id).eq("visibility", "public").order("created_at", { ascending: false }),
      supabase.from("follows").select("id").eq("follower_id", user.id).eq("following_id", id).maybeSingle(),
    ]);
    setProfile(profileRes.data);
    setPosts(postsRes.data ?? []);
    setFollowing(!!followRes.data);
    setLoading(false);
  }, [id, user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const toggleFollow = async () => {
    if (!user || !id || followLoading) return;
    setFollowLoading(true);
    if (following) {
      setFollowing(false);
      await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", id);
    } else {
      setFollowing(true);
      await supabase.from("follows").insert({ follower_id: user.id, following_id: id });
    }
    setFollowLoading(false);
  };

  const startChat = async () => {
    if (!user || !id) return;
    const { data: existing } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);

    const myConvIds = existing?.map((e) => e.conversation_id) ?? [];
    if (myConvIds.length > 0) {
      const { data: shared } = await supabase
        .from("conversation_participants")
        .select("conversation_id")
        .eq("user_id", id)
        .in("conversation_id", myConvIds);
      if (shared?.[0]) {
        router.push(`/chat/${shared[0].conversation_id}`);
        return;
      }
    }

    const { data: conv } = await supabase
      .from("conversations")
      .insert({ type: "direct", created_by: user.id })
      .select()
      .single();

    if (conv) {
      await supabase.from("conversation_participants").insert([
        { conversation_id: conv.id, user_id: user.id },
        { conversation_id: conv.id, user_id: id },
      ]);
      router.push(`/chat/${conv.id}`);
    }
  };

  const statCount = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n.toString();
  };

  if (loading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const isOwnProfile = user?.id === id;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
          @{profile?.username}
        </Text>
        <TouchableOpacity>
          <Feather name="more-horizontal" size={22} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 80 }}>
        <View style={[styles.profileSection, { borderBottomColor: colors.border }]}>
          <Avatar uri={profile?.avatar_url} size={88} />
          <Text style={[styles.name, { color: colors.foreground }]}>
            {profile?.full_name ?? profile?.username}
          </Text>
          {profile?.is_verified && (
            <View style={styles.verifiedRow}>
              <Feather name="check-circle" size={14} color={colors.verified} />
              <Text style={[styles.verifiedText, { color: colors.verified }]}>Verified</Text>
            </View>
          )}
          {profile?.bio ? (
            <Text style={[styles.bio, { color: colors.mutedForeground }]}>{profile.bio}</Text>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>{statCount(posts.length)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Posts</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>{statCount(profile?.followers_count ?? 0)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Followers</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]}>{statCount(profile?.following_count ?? 0)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Following</Text>
            </View>
          </View>

          {!isOwnProfile && (
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.followBtn, { backgroundColor: following ? colors.secondary : colors.primary }]}
                onPress={toggleFollow}
                disabled={followLoading}
              >
                {followLoading ? (
                  <ActivityIndicator color={following ? colors.foreground : colors.primaryForeground} size="small" />
                ) : (
                  <Text style={[styles.followBtnText, { color: following ? colors.foreground : colors.primaryForeground }]}>
                    {following ? "Following" : "Follow"}
                  </Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.messageBtn, { borderColor: colors.border }]}
                onPress={startChat}
              >
                <Feather name="message-circle" size={18} color={colors.foreground} />
                <Text style={[styles.messageBtnText, { color: colors.foreground }]}>Message</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {posts.length > 0 ? (
          <View style={styles.grid}>
            {posts.map((post) => (
              <TouchableOpacity
                key={post.id}
                style={[styles.gridItem, { backgroundColor: post.background_color ?? colors.secondary }]}
              >
                {post.media_urls?.[0] ? (
                  <Image source={{ uri: post.media_urls[0] }} style={styles.gridImage} resizeMode="cover" />
                ) : (
                  <Text style={styles.gridText} numberOfLines={4}>{post.content}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={styles.noPosts}>
            <Feather name="grid" size={36} color={colors.mutedForeground} />
            <Text style={[styles.noPostsText, { color: colors.mutedForeground }]}>No posts yet</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 17, fontWeight: "700", flex: 1, textAlign: "center" },
  profileSection: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  name: { fontSize: 20, fontWeight: "700", marginTop: 8 },
  verifiedRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  verifiedText: { fontSize: 13, fontWeight: "500" },
  bio: { fontSize: 14, textAlign: "center", lineHeight: 20, paddingHorizontal: 20 },
  statsRow: { flexDirection: "row", alignItems: "center", marginTop: 12, gap: 24 },
  stat: { alignItems: "center", gap: 2 },
  statNum: { fontSize: 18, fontWeight: "800" },
  statLabel: { fontSize: 12 },
  statDivider: { width: 1, height: 28 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12, width: "100%" },
  followBtn: { flex: 1, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  followBtnText: { fontSize: 14, fontWeight: "700" },
  messageBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
  },
  messageBtnText: { fontSize: 14, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 1.5 },
  gridItem: { width: GRID_SIZE, height: GRID_SIZE, alignItems: "center", justifyContent: "center", padding: 8 },
  gridImage: { width: "100%", height: "100%" },
  gridText: { color: "white", fontSize: 12, textAlign: "center" },
  noPosts: { alignItems: "center", paddingTop: 60, gap: 12 },
  noPostsText: { fontSize: 16 },
});
