import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { memo, useState } from "react";
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { Post } from "@/lib/types";
import { Avatar } from "./Avatar";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { buildNotificationPayload, sendPushNotification } from "@/lib/notifications";

const { width } = Dimensions.get("window");

interface PostCardProps {
  post: Post;
  onUpdate?: () => void;
}

const BLURHASH = "L6PZfSi_.AyE_3t7t7R**0o#DgR4";

function PostCardComponent({ post, onUpdate }: PostCardProps) {
  const colors = useColors();
  const router = useRouter();
  const { user } = useAuth();
  const [liked, setLiked] = useState(post.is_liked ?? false);
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [saved, setSaved] = useState(post.is_saved ?? false);

  const formatTime = (ts: string) => {
    const diff = Date.now() - new Date(ts).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return "now";
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    return `${Math.floor(h / 24)}d`;
  };

  const toggleLike = async () => {
    if (!user) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (liked) {
      setLiked(false);
      setLikesCount((c) => c - 1);
      await supabase.from("likes").delete().eq("post_id", post.id).eq("user_id", user.id);
    } else {
      setLiked(true);
      setLikesCount((c) => c + 1);
      await supabase.from("likes").insert({ post_id: post.id, user_id: user.id });

      if (post.user_id !== user.id) {
        const [actorRes, ownerRes] = await Promise.all([
          supabase.from("profiles").select("full_name, username").eq("id", user.id).single(),
          supabase.from("profiles").select("push_token").eq("id", post.user_id).single(),
        ]);
        const actorName = actorRes.data?.full_name ?? actorRes.data?.username ?? "Someone";

        if (ownerRes.data?.push_token) {
          sendPushNotification(
            buildNotificationPayload("like", actorName, ownerRes.data.push_token, {
              postId: post.id,
              actorId: user.id,
            })
          );
        }

        supabase.from("notifications").insert({
          user_id: post.user_id,
          type: "like",
          title: "New Like",
          body: `${actorName} liked your post`,
          data: { post_id: post.id, actor_id: user.id },
          is_read: false,
        }).then(() => {});
      }
    }
  };

  const toggleSave = async () => {
    if (!user) return;
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (saved) {
      setSaved(false);
      await supabase.from("saves").delete().eq("post_id", post.id).eq("user_id", user.id);
    } else {
      setSaved(true);
      await supabase.from("saves").insert({ post_id: post.id, user_id: user.id });
    }
  };

  const profile = post.profiles;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.userInfo}
          onPress={() => router.push(`/profile/${post.user_id}`)}
          activeOpacity={0.8}
        >
          <Avatar uri={profile?.avatar_url} size={38} />
          <View style={{ marginLeft: 10 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.name, { color: colors.foreground }]} selectable={false}>
                {profile?.full_name ?? profile?.username ?? "User"}
              </Text>
              {profile?.is_verified && (
                <Feather name="check-circle" size={13} color={colors.verified} style={{ marginLeft: 4 }} />
              )}
            </View>
            <Text style={[styles.time, { color: colors.mutedForeground }]} selectable={false}>
              @{profile?.username} · {formatTime(post.created_at)}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity>
          <Feather name="more-horizontal" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      {post.content ? (
        <Text style={[styles.content, { color: colors.foreground }]} selectable={false}>{post.content}</Text>
      ) : null}

      {post.media_urls && post.media_urls.length > 0 && (
        <View style={[styles.media, { backgroundColor: post.background_color ?? colors.secondary }]}>
          <Image
            source={{ uri: post.media_urls[0] }}
            style={styles.mediaImage}
            contentFit="cover"
            placeholder={{ blurhash: BLURHASH }}
            transition={200}
            recyclingKey={post.media_urls[0]}
          />
        </View>
      )}

      <View style={styles.actions}>
        <TouchableOpacity style={styles.action} onPress={toggleLike} activeOpacity={0.7}>
          <Feather
            name={liked ? "heart" : "heart"}
            size={20}
            color={liked ? "#EF4444" : colors.mutedForeground}
          />
          <Text style={[styles.actionCount, { color: liked ? "#EF4444" : colors.mutedForeground }]} selectable={false}>
            {likesCount > 0 ? likesCount : ""}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.action} activeOpacity={0.7}>
          <Feather name="message-circle" size={20} color={colors.mutedForeground} />
          <Text style={[styles.actionCount, { color: colors.mutedForeground }]} selectable={false}>
            {post.comments_count > 0 ? post.comments_count : ""}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.action} activeOpacity={0.7}>
          <Feather name="repeat" size={20} color={colors.mutedForeground} />
          <Text style={[styles.actionCount, { color: colors.mutedForeground }]} selectable={false}>
            {post.reposts_count > 0 ? post.reposts_count : ""}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.action} onPress={toggleSave} activeOpacity={0.7}>
          <Feather
            name="bookmark"
            size={20}
            color={saved ? colors.primary : colors.mutedForeground}
          />
        </TouchableOpacity>

        <TouchableOpacity style={styles.action} activeOpacity={0.7}>
          <Feather name="share-2" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export const PostCard = memo(PostCardComponent);

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 10,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  name: {
    fontSize: 15,
    fontWeight: "600",
  },
  time: {
    fontSize: 12,
    marginTop: 1,
  },
  content: {
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  media: {
    width: "100%",
    aspectRatio: 1,
  },
  mediaImage: {
    width: "100%",
    height: "100%",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 20,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  actionCount: {
    fontSize: 13,
    fontWeight: "500",
  },
});
