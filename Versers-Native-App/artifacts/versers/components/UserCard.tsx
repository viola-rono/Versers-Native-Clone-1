import { useRouter } from "expo-router";
import React, { memo, useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { Profile } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "./Avatar";
import { buildNotificationPayload, sendPushNotification } from "@/lib/notifications";

interface UserCardProps {
  profile: Profile;
  isFollowing?: boolean;
  onFollowChange?: () => void;
  compact?: boolean;
}

function UserCardComponent({ profile, isFollowing: initFollowing = false, onFollowChange, compact }: UserCardProps) {
  const colors = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const [following, setFollowing] = useState(initFollowing);
  const [loading, setLoading] = useState(false);

  const toggleFollow = async () => {
    if (!user || loading) return;
    setLoading(true);
    if (following) {
      setFollowing(false);
      await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", profile.id);
    } else {
      setFollowing(true);
      await supabase.from("follows").insert({ follower_id: user.id, following_id: profile.id });

      const { data: actorProfile } = await supabase
        .from("profiles")
        .select("full_name, username")
        .eq("id", user.id)
        .single();
      const actorName = actorProfile?.full_name ?? actorProfile?.username ?? "Someone";

      if (profile.push_token) {
        sendPushNotification(
          buildNotificationPayload("follow", actorName, profile.push_token, { actorId: user.id })
        );
      }

      supabase.from("notifications").insert({
        user_id: profile.id,
        type: "follow",
        title: "New Follower",
        body: `${actorName} started following you`,
        data: { actor_id: user.id },
        is_read: false,
      }).then(() => {});
    }
    onFollowChange?.();
    setLoading(false);
  };

  if (compact) {
    return (
      <TouchableOpacity
        style={[styles.compactCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => router.push(`/profile/${profile.id}`)}
        activeOpacity={0.8}
      >
        <Avatar uri={profile.avatar_url} size={56} />
        <Text style={[styles.compactName, { color: colors.foreground }]} numberOfLines={1} selectable={false}>
          {profile.full_name ?? profile.username}
        </Text>
        <Text style={[styles.compactUsername, { color: colors.mutedForeground }]} numberOfLines={1} selectable={false}>
          @{profile.username}
        </Text>
        <TouchableOpacity
          style={[styles.followBtn, { backgroundColor: following ? colors.secondary : colors.primary }]}
          onPress={toggleFollow}
          activeOpacity={0.8}
        >
          <Text style={[styles.followBtnText, { color: following ? colors.foreground : colors.primaryForeground }]} selectable={false}>
            {following ? "Following" : "Follow"}
          </Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[styles.card, { borderBottomColor: colors.border }]}
      onPress={() => router.push(`/profile/${profile.id}`)}
      activeOpacity={0.8}
    >
      <Avatar uri={profile.avatar_url} size={48} />
      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1} selectable={false}>
            {profile.full_name ?? profile.username}
          </Text>
          {profile.is_verified && (
            <Feather name="check-circle" size={13} color={colors.verified} style={{ marginLeft: 4 }} />
          )}
        </View>
        <Text style={[styles.username, { color: colors.mutedForeground }]} numberOfLines={1} selectable={false}>
          @{profile.username}
          {profile.bio ? ` · ${profile.bio.slice(0, 30)}${profile.bio.length > 30 ? "…" : ""}` : ""}
        </Text>
        <Text style={[styles.stats, { color: colors.mutedForeground }]} selectable={false}>
          {profile.followers_count} followers
        </Text>
      </View>
      {user?.id !== profile.id && (
        <TouchableOpacity
          style={[styles.followBtn, { backgroundColor: following ? colors.secondary : colors.primary }]}
          onPress={toggleFollow}
          activeOpacity={0.8}
        >
          <Text style={[styles.followBtnText, { color: following ? colors.foreground : colors.primaryForeground }]} selectable={false}>
            {following ? "Following" : "Follow"}
          </Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

export const UserCard = memo(UserCardComponent);

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  name: {
    fontSize: 15,
    fontWeight: "600",
  },
  username: {
    fontSize: 13,
    marginTop: 1,
  },
  stats: {
    fontSize: 12,
    marginTop: 2,
  },
  followBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
  },
  followBtnText: {
    fontSize: 13,
    fontWeight: "600",
  },
  compactCard: {
    width: 120,
    padding: 12,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    marginRight: 10,
    gap: 4,
  },
  compactName: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 4,
  },
  compactUsername: {
    fontSize: 11,
    textAlign: "center",
  },
});
