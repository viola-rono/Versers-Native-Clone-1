import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { Message } from "@/lib/types";

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  showAvatar?: boolean;
}

export function MessageBubble({ message, isMine }: MessageBubbleProps) {
  const colors = useColors();

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const getStatusIcon = () => {
    if (!isMine) return null;
    switch (message.status) {
      case "pending":
        return <Feather name="clock" size={12} color={colors.mutedForeground} />;
      case "sent":
        return <Feather name="check" size={12} color={colors.mutedForeground} />;
      case "delivered":
        return <Feather name="check-circle" size={12} color={colors.mutedForeground} />;
      case "seen":
        return <Feather name="check-circle" size={12} color="#60A5FA" />;
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, isMine ? styles.myContainer : styles.theirContainer]}>
      {message.reply_message && (
        <View style={[styles.replyBox, { borderLeftColor: colors.primary, backgroundColor: colors.secondary }]}>
          <Text style={[styles.replyText, { color: colors.mutedForeground }]} numberOfLines={1}>
            {message.reply_message.content}
          </Text>
        </View>
      )}
      <View
        style={[
          styles.bubble,
          isMine
            ? [styles.myBubble, { backgroundColor: colors.primary }]
            : [styles.theirBubble, { backgroundColor: colors.secondary }],
        ]}
      >
        {message.content ? (
          <Text style={[styles.text, { color: isMine ? colors.primaryForeground : colors.foreground }]}>
            {message.content}
          </Text>
        ) : null}
        <View style={styles.meta}>
          <Text style={[styles.time, { color: isMine ? "rgba(255,255,255,0.6)" : colors.mutedForeground }]}>
            {formatTime(message.created_at)}
          </Text>
          {getStatusIcon()}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    maxWidth: "75%",
    marginVertical: 2,
    marginHorizontal: 12,
  },
  myContainer: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  theirContainer: {
    alignSelf: "flex-start",
    alignItems: "flex-start",
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  myBubble: {
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    borderBottomLeftRadius: 4,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 3,
    gap: 4,
  },
  time: {
    fontSize: 10,
  },
  replyBox: {
    borderLeftWidth: 3,
    paddingLeft: 8,
    paddingVertical: 4,
    marginBottom: 4,
    borderRadius: 6,
    paddingRight: 8,
  },
  replyText: {
    fontSize: 12,
  },
});
