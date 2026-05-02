import { useLocalSearchParams, useRouter } from "expo-router";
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
import { Profile } from "@/lib/types";
import { UserCard } from "@/components/UserCard";
import { useAuth } from "@/contexts/AuthContext";

export default function FollowersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { userId, type } = useLocalSearchParams<{ userId: string; type: "followers" | "following" }>();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [myFollowing, setMyFollowing] = useState<Set<string>>(new Set());

  const isFollowers = type !== "following";
  const title = isFollowers ? "Followers" : "Following";

  const fetchData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);

    if (isFollowers) {
      const { data } = await supabase
        .from("follows")
        .select("follower_id, profiles:follower_id(*)")
        .eq("following_id", userId);
      const list = (data ?? []).map((r) => r.profiles).filter(Boolean) as unknown as Profile[];
      setProfiles(list);
    } else {
      const { data } = await supabase
        .from("follows")
        .select("following_id, profiles:following_id(*)")
        .eq("follower_id", userId);
      const list = (data ?? []).map((r) => r.profiles).filter(Boolean) as unknown as Profile[];
      setProfiles(list);
    }

    if (user) {
      const { data: myFollows } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", user.id);
      setMyFollowing(new Set((myFollows ?? []).map((f) => f.following_id)));
    }

    setLoading(false);
  }, [userId, isFollowers, user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>{title}</Text>
        <View style={{ width: 34 }} />
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <UserCard
              profile={item}
              isFollowing={myFollowing.has(item.id)}
              onFollowChange={fetchData}
            />
          )}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="users" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                No {title.toLowerCase()} yet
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
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { flex: 1, fontSize: 18, fontWeight: "700", textAlign: "center" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 18, fontWeight: "700" },
});
