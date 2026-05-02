import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useColors } from "@/hooks/useColors";
import { supabase } from "@/lib/supabase";
import { Message, Profile, Conversation } from "@/lib/types";
import { MessageBubble } from "@/components/MessageBubble";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/contexts/AuthContext";
import { buildNotificationPayload, sendPushNotification } from "@/lib/notifications";

export default function ChatDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [otherUser, setOtherUser] = useState<Profile | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isOtherOnline, setIsOtherOnline] = useState(false);

  const [actionMessage, setActionMessage] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [replyMessage, setReplyMessage] = useState<Message | null>(null);
  const [showForwardSheet, setShowForwardSheet] = useState(false);
  const [forwardMessage, setForwardMessage] = useState<Message | null>(null);
  const [myConversations, setMyConversations] = useState<Conversation[]>([]);

  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<TextInput>(null);

  const markMessagesAsSeen = useCallback(async () => {
    if (!id || !user) return;
    await supabase
      .from("messages")
      .update({ status: "seen" })
      .eq("conversation_id", id)
      .neq("sender_id", user.id)
      .in("status", ["sent", "delivered"]);
  }, [id, user]);

  const fetchMessages = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase
      .from("messages")
      .select("*, profiles:sender_id(id, username, full_name, avatar_url)")
      .eq("conversation_id", id)
      .order("created_at", { ascending: false })
      .limit(60);
    setMessages(data ?? []);
    setLoading(false);
    await markMessagesAsSeen();
  }, [id, markMessagesAsSeen]);

  const fetchOtherUser = useCallback(async () => {
    if (!id || !user) return;
    const { data } = await supabase
      .from("conversation_participants")
      .select("profiles(id, username, full_name, avatar_url, push_token)")
      .eq("conversation_id", id)
      .neq("user_id", user.id)
      .single();
    if (data?.profiles) setOtherUser(data.profiles as unknown as Profile);
  }, [id, user]);

  const fetchMyConversations = useCallback(async () => {
    if (!user) return;
    const { data: participations } = await supabase
      .from("conversation_participants")
      .select("conversation_id")
      .eq("user_id", user.id);
    if (!participations?.length) return;
    const convIds = participations.map((p) => p.conversation_id).filter((cid) => cid !== id);
    const { data: convs } = await supabase
      .from("conversations")
      .select("*")
      .in("id", convIds)
      .order("updated_at", { ascending: false })
      .limit(20);
    if (!convs) return;
    const enriched = await Promise.all(
      convs.map(async (conv) => {
        const { data: participants } = await supabase
          .from("conversation_participants")
          .select("profiles(*)")
          .eq("conversation_id", conv.id)
          .neq("user_id", user.id);
        const otherU = participants?.[0]?.profiles as unknown as Profile | undefined;
        return { ...conv, other_user: otherU } as Conversation;
      })
    );
    setMyConversations(enriched);
  }, [user, id]);

  useEffect(() => {
    fetchMessages();
    fetchOtherUser();
    fetchMyConversations();

    const presenceChannel = supabase.channel(`presence:chat:${id}`, {
      config: { presence: { key: user?.id ?? "anon" } },
    });
    presenceChannel
      .on("presence", { event: "sync" }, () => {
        const state = presenceChannel.presenceState<{ user_id: string }>();
        const onlineIds = new Set(
          Object.values(state)
            .flat()
            .map((p) => p.user_id)
        );
        setIsOtherOnline(otherUser ? onlineIds.has(otherUser.id) : false);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED" && user) {
          await presenceChannel.track({ user_id: user.id });
        }
      });

    const msgChannel = supabase
      .channel(`chat:${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        async (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [newMsg, ...prev];
          });
          if (newMsg.sender_id !== user?.id) {
            await supabase.from("messages").update({ status: "seen" }).eq("id", newMsg.id);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        (payload) => {
          setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "typing_indicators", filter: `conversation_id=eq.${id}` },
        (payload) => {
          if (payload.new.user_id !== user?.id) {
            setIsTyping(payload.new.is_typing);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(presenceChannel);
      supabase.removeChannel(msgChannel);
    };
  }, [id, fetchMessages, fetchOtherUser, fetchMyConversations, user, otherUser?.id]);

  useEffect(() => {
    if (otherUser) {
      const presenceChannel = supabase.channel(`presence:chat:${id}`);
      const state = presenceChannel.presenceState<{ user_id: string }>();
      const onlineIds = new Set(Object.values(state).flat().map((p) => p.user_id));
      setIsOtherOnline(onlineIds.has(otherUser.id));
    }
  }, [otherUser, id]);

  const updateTyping = async (typing: boolean) => {
    if (!user || !id) return;
    await supabase.from("typing_indicators").upsert({
      conversation_id: id,
      user_id: user.id,
      is_typing: typing,
      updated_at: new Date().toISOString(),
    });
  };

  const handleTextChange = (value: string) => {
    setText(value);
    updateTyping(true);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => updateTyping(false), 2000);
  };

  const sendMessage = async () => {
    const content = text.trim();
    if (!content || !user || !id) return;
    setText("");
    setSending(true);
    updateTyping(false);

    if (editingMessage) {
      await supabase.from("messages").update({ content, is_edited: true }).eq("id", editingMessage.id);
      setEditingMessage(null);
      setSending(false);
      return;
    }

    const tempId = `temp-${Date.now()}`;
    const tempMessage: Message = {
      id: tempId,
      conversation_id: id,
      sender_id: user.id,
      content,
      media_urls: null,
      message_type: "text",
      status: "pending",
      reply_to: replyMessage?.id ?? null,
      created_at: new Date().toISOString(),
      reply_message: replyMessage ?? undefined,
    };
    setMessages((prev) => [tempMessage, ...prev]);
    setReplyMessage(null);

    const { data, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: id,
        sender_id: user.id,
        content,
        message_type: "text",
        status: "sent",
        reply_to: tempMessage.reply_to,
      })
      .select()
      .single();

    if (!error && data) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...data, reply_message: replyMessage ?? undefined } : m)));
      await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", id);

      if (otherUser?.push_token) {
        const { data: myProfile } = await supabase
          .from("profiles")
          .select("full_name, username")
          .eq("id", user.id)
          .single();
        const senderName = myProfile?.full_name ?? myProfile?.username ?? "Someone";
        const preview = content.length > 60 ? content.slice(0, 57) + "…" : content;
        sendPushNotification(
          buildNotificationPayload("message", senderName, otherUser.push_token, {
            conversationId: id,
            actorId: user.id,
            messagePreview: preview,
          })
        );
      }
    }
    setSending(false);
  };

  const handleLongPress = (message: Message) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActionMessage(message);
  };

  const handleCopy = () => {
    if (actionMessage?.content) {
      Clipboard.setStringAsync(actionMessage.content);
    }
    setActionMessage(null);
  };

  const handleEdit = () => {
    if (!actionMessage) return;
    setEditingMessage(actionMessage);
    setText(actionMessage.content ?? "");
    setActionMessage(null);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleReply = () => {
    if (!actionMessage) return;
    setReplyMessage(actionMessage);
    setActionMessage(null);
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const handleDelete = () => {
    if (!actionMessage) return;
    Alert.alert(
      "Delete message",
      "This will remove the message for everyone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await supabase.from("messages").delete().eq("id", actionMessage.id);
            setMessages((prev) => prev.filter((m) => m.id !== actionMessage.id));
          },
        },
      ]
    );
    setActionMessage(null);
  };

  const handleForward = () => {
    setForwardMessage(actionMessage);
    setActionMessage(null);
    setShowForwardSheet(true);
  };

  const doForward = async (targetConvId: string) => {
    if (!forwardMessage || !user) return;
    setShowForwardSheet(false);
    await supabase.from("messages").insert({
      conversation_id: targetConvId,
      sender_id: user.id,
      content: forwardMessage.content,
      message_type: "text",
      status: "sent",
    });
    await supabase.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", targetConvId);
    setForwardMessage(null);
  };

  const isMine = (msg: Message) => msg.sender_id === user?.id;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ position: "relative" }}>
          <Avatar uri={otherUser?.avatar_url} size={36} />
          {isOtherOnline && (
            <View style={[styles.onlineDot, { backgroundColor: colors.online, borderColor: colors.background }]} />
          )}
        </View>
        <View style={styles.headerInfo}>
          <Text style={[styles.headerName, { color: colors.foreground }]} numberOfLines={1} selectable={false}>
            {otherUser?.full_name ?? otherUser?.username ?? "Chat"}
          </Text>
          {isTyping ? (
            <Text style={[styles.typingText, { color: colors.primary }]} selectable={false}>typing…</Text>
          ) : (
            <Text style={[styles.headerStatus, { color: isOtherOnline ? colors.online : colors.mutedForeground }]} selectable={false}>
              {isOtherOnline ? "● Online" : `@${otherUser?.username ?? ""}`}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={() => router.push(`/profile/${otherUser?.id}`)}>
          <Feather name="more-vertical" size={22} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={0}>
        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <FlatList
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                isMine={isMine(item)}
                onLongPress={handleLongPress}
              />
            )}
            inverted
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.messageList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]} selectable={false}>
                  Say hello! 👋
                </Text>
              </View>
            }
          />
        )}

        {replyMessage && (
          <View style={[styles.replyBar, { backgroundColor: colors.secondary, borderTopColor: colors.border }]}>
            <View style={[styles.replyIndicator, { backgroundColor: colors.primary }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.replyBarLabel, { color: colors.primary }]} selectable={false}>Replying to</Text>
              <Text style={[styles.replyBarContent, { color: colors.mutedForeground }]} numberOfLines={1} selectable={false}>
                {replyMessage.content}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setReplyMessage(null)} style={{ padding: 4 }}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
        )}

        {editingMessage && (
          <View style={[styles.replyBar, { backgroundColor: `${colors.primary}15`, borderTopColor: colors.border }]}>
            <View style={[styles.replyIndicator, { backgroundColor: "#F59E0B" }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.replyBarLabel, { color: "#F59E0B" }]} selectable={false}>Editing message</Text>
              <Text style={[styles.replyBarContent, { color: colors.mutedForeground }]} numberOfLines={1} selectable={false}>
                {editingMessage.content}
              </Text>
            </View>
            <TouchableOpacity onPress={() => { setEditingMessage(null); setText(""); }} style={{ padding: 4 }}>
              <Feather name="x" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.inputBar, { borderTopColor: colors.border, paddingBottom: bottomPad + 8, backgroundColor: colors.background }]}>
          <View style={[styles.inputWrap, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: colors.foreground }]}
              placeholder={editingMessage ? "Edit message…" : "Message…"}
              placeholderTextColor={colors.mutedForeground}
              value={text}
              onChangeText={handleTextChange}
              multiline
              maxLength={2000}
            />
          </View>
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: text.trim() ? colors.primary : colors.secondary }]}
            onPress={sendMessage}
            disabled={!text.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator color="white" size="small" />
            ) : (
              <Feather
                name={editingMessage ? "check" : "send"}
                size={18}
                color={text.trim() ? colors.primaryForeground : colors.mutedForeground}
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={!!actionMessage}
        transparent
        animationType="fade"
        onRequestClose={() => setActionMessage(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setActionMessage(null)}>
          <Pressable>
            <View style={[styles.actionSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {actionMessage?.content ? (
                <TouchableOpacity style={styles.actionItem} onPress={handleCopy}>
                  <Feather name="copy" size={18} color={colors.foreground} />
                  <Text style={[styles.actionLabel, { color: colors.foreground }]} selectable={false}>Copy text</Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity style={styles.actionItem} onPress={handleReply}>
                <Feather name="corner-up-left" size={18} color={colors.foreground} />
                <Text style={[styles.actionLabel, { color: colors.foreground }]} selectable={false}>Reply</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionItem} onPress={handleForward}>
                <Feather name="share" size={18} color={colors.foreground} />
                <Text style={[styles.actionLabel, { color: colors.foreground }]} selectable={false}>Forward</Text>
              </TouchableOpacity>

              {actionMessage && isMine(actionMessage) && actionMessage?.content ? (
                <TouchableOpacity style={styles.actionItem} onPress={handleEdit}>
                  <Feather name="edit-2" size={18} color="#F59E0B" />
                  <Text style={[styles.actionLabel, { color: "#F59E0B" }]} selectable={false}>Edit</Text>
                </TouchableOpacity>
              ) : null}

              {actionMessage && isMine(actionMessage) ? (
                <TouchableOpacity style={[styles.actionItem, styles.actionItemLast]} onPress={handleDelete}>
                  <Feather name="trash-2" size={18} color={colors.destructive} />
                  <Text style={[styles.actionLabel, { color: colors.destructive }]} selectable={false}>Delete for everyone</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showForwardSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowForwardSheet(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowForwardSheet(false)}>
          <Pressable>
            <View style={[styles.forwardSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.forwardTitle, { color: colors.foreground }]} selectable={false}>Forward to…</Text>
              {myConversations.length === 0 ? (
                <Text style={[styles.forwardEmpty, { color: colors.mutedForeground }]} selectable={false}>No other conversations</Text>
              ) : (
                myConversations.map((conv) => (
                  <TouchableOpacity
                    key={conv.id}
                    style={[styles.forwardItem, { borderBottomColor: colors.border }]}
                    onPress={() => doForward(conv.id)}
                  >
                    <Avatar uri={conv.other_user?.avatar_url} size={38} />
                    <Text style={[styles.forwardName, { color: colors.foreground }]} selectable={false}>
                      {conv.other_user?.full_name ?? conv.other_user?.username ?? "Unknown"}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
              <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => setShowForwardSheet(false)}>
                <Text style={[styles.cancelBtnText, { color: colors.mutedForeground }]} selectable={false}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerInfo: { flex: 1, marginLeft: 10 },
  headerName: { fontSize: 16, fontWeight: "600" },
  headerStatus: { fontSize: 12, marginTop: 1 },
  typingText: { fontSize: 12, fontStyle: "italic" },
  onlineDot: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  messageList: { paddingVertical: 12, paddingHorizontal: 0 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14 },
  replyBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  replyIndicator: { width: 3, height: 36, borderRadius: 2 },
  replyBarLabel: { fontSize: 12, fontWeight: "600" },
  replyBarContent: { fontSize: 13, marginTop: 1 },
  inputBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  inputWrap: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 120,
  },
  input: { fontSize: 15 },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "center",
    alignItems: "center",
  },
  actionSheet: {
    width: 260,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  actionItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  actionItemLast: { borderBottomWidth: 0 },
  actionLabel: { fontSize: 15, fontWeight: "500" },
  forwardSheet: {
    width: 300,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    maxHeight: 440,
  },
  forwardTitle: {
    fontSize: 16,
    fontWeight: "700",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  forwardItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  forwardName: { fontSize: 15, fontWeight: "500" },
  forwardEmpty: { fontSize: 14, textAlign: "center", padding: 24 },
  cancelBtn: {
    margin: 12,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelBtnText: { fontSize: 15, fontWeight: "500" },
});
