import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Platform,
  ScrollView,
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
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/Avatar";
import { NotificationBadge } from "@/components/NotificationBadge";

const { width } = Dimensions.get("window");
const GRID_SIZE = (width - 3) / 3;

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, refreshProfile, signOut } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPosts = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("posts")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setPosts(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: signOut },
    ]);
  };

  const changeAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0] || !user?.id) return;
    try {
      const response = await fetch(result.assets[0].uri);
      const blob = await response.blob();
      const path = `${user.id}/avatar.jpg`;
      await supabase.storage.from("avatars").upload(path, blob, { upsert: true });
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", user.id);
      await refreshProfile();
    } catch {
      Alert.alert("Error", "Failed to update profile photo");
    }
  };

  const statCount = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n.toString();
  };

  const goToFollowers = () => {
    if (!user) return;
    router.push({ pathname: "/followers/[userId]", params: { userId: user.id, type: "followers" } });
  };

  const goToFollowing = () => {
    if (!user) return;
    router.push({ pathname: "/followers/[userId]", params: { userId: user.id, type: "following" } });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]} selectable={false}>
          @{profile?.username ?? "profile"}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity style={{ marginRight: 16, position: "relative" }} onPress={() => router.push("/notifications")}>
            <Feather name="bell" size={22} color={colors.foreground} />
            <NotificationBadge size={15} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push("/settings")}>
            <Feather name="settings" size={22} color={colors.foreground} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <View style={[styles.profileSection, { borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={changeAvatar} style={styles.avatarWrap}>
            <Avatar uri={profile?.avatar_url} size={90} />
            <View style={[styles.editBadge, { backgroundColor: colors.primary }]}>
              <Feather name="camera" size={12} color="white" />
            </View>
          </TouchableOpacity>

          <Text style={[styles.displayName, { color: colors.foreground }]} selectable={false}>
            {profile?.full_name ?? profile?.username ?? "User"}
          </Text>
          {profile?.bio ? (
            <Text style={[styles.bio, { color: colors.mutedForeground }]} selectable={false}>{profile.bio}</Text>
          ) : null}
          {profile?.location ? (
            <View style={styles.locationRow}>
              <Feather name="map-pin" size={12} color={colors.mutedForeground} />
              <Text style={[styles.location, { color: colors.mutedForeground }]} selectable={false}>{profile.location}</Text>
            </View>
          ) : null}

          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: colors.foreground }]} selectable={false}>{statCount(posts.length)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]} selectable={false}>Posts</Text>
            </View>
            <View style={styles.statDivider} />
            <TouchableOpacity style={styles.stat} onPress={goToFollowers}>
              <Text style={[styles.statNum, { color: colors.foreground }]} selectable={false}>{statCount(profile?.followers_count ?? 0)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]} selectable={false}>Followers</Text>
            </TouchableOpacity>
            <View style={styles.statDivider} />
            <TouchableOpacity style={styles.stat} onPress={goToFollowing}>
              <Text style={[styles.statNum, { color: colors.foreground }]} selectable={false}>{statCount(profile?.following_count ?? 0)}</Text>
              <Text style={[styles.statLabel, { color: colors.mutedForeground }]} selectable={false}>Following</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.profileActions}>
            <TouchableOpacity
              style={[styles.editBtn, { borderColor: colors.border }]}
              onPress={() => router.push("/edit-profile")}
            >
              <Text style={[styles.editBtnText, { color: colors.foreground }]} selectable={false}>Edit Profile</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shareBtn, { borderColor: colors.border }]}
            >
              <Feather name="share-2" size={16} color={colors.foreground} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.shareBtn, { borderColor: colors.border }]}
              onPress={handleSignOut}
            >
              <Feather name="log-out" size={16} color={colors.destructive} />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.gridLoading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : posts.length === 0 ? (
          <View style={styles.emptyGrid}>
            <Feather name="grid" size={36} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]} selectable={false}>No posts yet</Text>
            <TouchableOpacity
              style={[styles.createFirstBtn, { backgroundColor: colors.primary }]}
              onPress={() => router.push("/(tabs)/create")}
            >
              <Text style={[styles.createFirstText, { color: colors.primaryForeground }]} selectable={false}>Create your first post</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.grid}>
            {posts.map((post) => (
              <TouchableOpacity key={post.id} style={[styles.gridItem, { backgroundColor: post.background_color ?? colors.secondary }]}>
                {post.media_urls?.[0] ? (
                  <Image source={{ uri: post.media_urls[0] }} style={styles.gridImage} contentFit="cover" />
                ) : (
                  <Text style={styles.gridText} numberOfLines={4} selectable={false}>{post.content}</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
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
  headerTitle: { fontSize: 17, fontWeight: "700" },
  headerActions: { flexDirection: "row", alignItems: "center" },
  profileSection: {
    alignItems: "center",
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  avatarWrap: { position: "relative" },
  editBadge: {
    position: "absolute",
    bottom: 2,
    right: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  displayName: { fontSize: 20, fontWeight: "700", marginTop: 8 },
  bio: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  location: { fontSize: 13 },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    gap: 24,
  },
  stat: { alignItems: "center", gap: 2 },
  statNum: { fontSize: 18, fontWeight: "800" },
  statLabel: { fontSize: 12 },
  statDivider: { width: 1, height: 28, backgroundColor: "#2D2D4E" },
  profileActions: { flexDirection: "row", gap: 8, marginTop: 12, width: "100%" },
  editBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  editBtnText: { fontSize: 14, fontWeight: "600" },
  shareBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  gridLoading: { padding: 40, alignItems: "center" },
  emptyGrid: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700" },
  createFirstBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20, marginTop: 8 },
  createFirstText: { fontSize: 14, fontWeight: "600" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 1.5 },
  gridItem: { width: GRID_SIZE, height: GRID_SIZE, alignItems: "center", justifyContent: "center", padding: 8 },
  gridImage: { width: "100%", height: "100%" },
  gridText: { color: "white", fontSize: 12, textAlign: "center" },
});
