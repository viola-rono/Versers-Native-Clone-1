import React, { memo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { Message } from "@/lib/types";
import { AutolinkText } from "./AutolinkText";

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  onLongPress?: (message: Message) => void;
}

function DoubleCheck({ status }: { status: string }) {
  const colors = useColors();
  const color = status === "seen" ? "#60A5FA" : colors.mutedForeground;
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Feather name="check" size={11} color={color} />
      <Feather name="check" size={11} color={color} style={{ marginLeft: -5 }} />
    </View>
  );
}

function StatusIcon({ status, isMine }: { status: string; isMine: boolean }) {
  const colors = useColors();
  if (!isMine) return null;
  switch (status) {
    case "pending":
      return <Feather name="clock" size={11} color={colors.mutedForeground} />;
    case "sent":
      return <Feather name="check" size={11} color={colors.mutedForeground} />;
    case "delivered":
      return <DoubleCheck status="delivered" />;
    case "seen":
      return <DoubleCheck status="seen" />;
    default:
      return null;
  }
}

function MessageBubbleComponent({ message, isMine, onLongPress }: MessageBubbleProps) {
  const colors = useColors();

  const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const textColor = isMine ? colors.primaryForeground : colors.foreground;
  const timeColor = isMine ? "rgba(255,255,255,0.55)" : colors.mutedForeground;
  const linkColor = isMine ? "rgba(255,255,255,0.9)" : colors.primary;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onLongPress={() => onLongPress?.(message)}
      delayLongPress={350}
      style={[styles.container, isMine ? styles.myContainer : styles.theirContainer]}
    >
      {message.reply_message && (
        <View
          style={[
            styles.replyBox,
            {
              borderLeftColor: colors.primary,
              backgroundColor: isMine ? "rgba(0,0,0,0.15)" : colors.secondary,
            },
          ]}
        >
          <Text
            style={[styles.replyText, { color: isMine ? "rgba(255,255,255,0.7)" : colors.mutedForeground }]}
            numberOfLines={1}
            selectable={false}
          >
            {message.reply_message.content}
          </Text>
        </View>
      )}

      {message.is_edited && (
        <Text
          style={[styles.editedLabel, { color: isMine ? "rgba(255,255,255,0.5)" : colors.mutedForeground }]}
          selectable={false}
        >
          edited
        </Text>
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
          <AutolinkText
            text={message.content}
            style={[styles.text, { color: textColor }]}
            linkStyle={{ color: linkColor }}
          />
        ) : null}
        <View style={styles.meta}>
          <Text style={[styles.time, { color: timeColor }]} selectable={false}>
            {formatTime(message.created_at)}
          </Text>
          <StatusIcon status={message.status} isMine={isMine} />
        </View>
      </View>
    </TouchableOpacity>
  );
}

export const MessageBubble = memo(MessageBubbleComponent);

const styles = StyleSheet.create({
  container: {
    maxWidth: "78%",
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
  myBubble: { borderBottomRightRadius: 4 },
  theirBubble: { borderBottomLeftRadius: 4 },
  text: { fontSize: 15, lineHeight: 21 },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 3,
    gap: 4,
  },
  time: { fontSize: 10 },
  replyBox: {
    borderLeftWidth: 3,
    paddingLeft: 8,
    paddingVertical: 4,
    marginBottom: 4,
    borderRadius: 6,
    paddingRight: 8,
  },
  replyText: { fontSize: 12 },
  editedLabel: { fontSize: 10, marginBottom: 2, marginHorizontal: 4 },
});
