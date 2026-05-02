import { useLocalSearchParams, useRouter } from "expo-router";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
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
import { Message, Profile } from "@/lib/types";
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
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchMessages = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase
      .from("messages")
      .select("*, profiles:sender_id(id, username, full_name, avatar_url)")
      .eq("conversation_id", id)
      .order("created_at", { ascending: false })
      .limit(50);
    setMessages(data ?? []);
    setLoading(false);
  }, [id]);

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

  useEffect(() => {
    fetchMessages();
    fetchOtherUser();

    const channel = supabase
      .channel(`chat:${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${id}` },
        (payload) => {
          setMessages((prev) => [payload.new as Message, ...prev]);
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

    return () => { supabase.removeChannel(channel); };
  }, [id, fetchMessages, fetchOtherUser, user?.id]);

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
    if (!text.trim() || !user || !id) return;
    const content = text.trim();
    setText("");
    setSending(true);
    updateTyping(false);

    const tempId = `temp-${Date.now()}`;
    const tempMessage: Message = {
      id: tempId,
      conversation_id: id,
      sender_id: user.id,
      content,
      media_urls: null,
      message_type: "text",
      status: "pending",
      reply_to: null,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [tempMessage, ...prev]);

    const { data, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: id,
        sender_id: user.id,
        content,
        message_type: "text",
        status: "sent",
      })
      .select()
      .single();

    if (!error && data) {
      setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...data, status: "sent" } : m)));
      await supabase
        .from("conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", id);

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Avatar uri={otherUser?.avatar_url} size={36} />
        <View style={styles.headerInfo}>
          <Text style={[styles.headerName, { color: colors.foreground }]} numberOfLines={1}>
            {otherUser?.full_name ?? otherUser?.username ?? "Chat"}
          </Text>
          {isTyping ? (
            <Text style={[styles.typingText, { color: colors.primary }]}>typing...</Text>
          ) : (
            <Text style={[styles.headerStatus, { color: colors.mutedForeground }]}>
              @{otherUser?.username}
            </Text>
          )}
        </View>
        <TouchableOpacity>
          <Feather name="more-vertical" size={22} color={colors.foreground} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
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
                isMine={item.sender_id === user?.id}
              />
            )}
            inverted
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.messageList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                  Say hello!
                </Text>
              </View>
            }
          />
        )}

        <View style={[styles.inputBar, { borderTopColor: colors.border, paddingBottom: bottomPad + 8, backgroundColor: colors.background }]}>
          <View style={[styles.inputWrap, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              placeholder="Message..."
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
              <Feather name="send" size={18} color={text.trim() ? colors.primaryForeground : colors.mutedForeground} />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  messageList: { paddingVertical: 12, paddingHorizontal: 0 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  emptyText: { fontSize: 14 },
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
});
