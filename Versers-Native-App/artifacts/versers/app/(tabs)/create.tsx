import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

const BG_COLORS = [
  "#8B5CF6", "#6D28D9", "#2563EB", "#0891B2",
  "#059669", "#D97706", "#DC2626", "#DB2777",
  "#1F1F3A", "#374151",
];

const VISIBILITY_OPTIONS = [
  { value: "public", label: "Everyone", icon: "globe" as const },
  { value: "followers", label: "Followers", icon: "users" as const },
  { value: "private", label: "Only me", icon: "lock" as const },
];

export default function CreateScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [content, setContent] = useState("");
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [bgColor, setBgColor] = useState<string | null>(null);
  const [visibility, setVisibility] = useState("public");
  const [loading, setLoading] = useState(false);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow access to your photo library");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsEditing: false,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setMediaUri(result.assets[0].uri);
      setBgColor(null);
    }
  };

  const uploadMedia = async (uri: string): Promise<string | null> => {
    if (!user?.id) return null;
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const ext = uri.split(".").pop() ?? "jpg";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("media").upload(path, blob);
      if (error) return null;
      const { data } = supabase.storage.from("media").getPublicUrl(path);
      return data.publicUrl;
    } catch {
      return null;
    }
  };

  const handlePost = async () => {
    if (!content.trim() && !mediaUri) {
      Alert.alert("Error", "Please add some content or a photo");
      return;
    }
    if (!user) return;
    setLoading(true);

    let mediaUrls: string[] | null = null;
    if (mediaUri) {
      const url = await uploadMedia(mediaUri);
      if (url) mediaUrls = [url];
    }

    const { error } = await supabase.from("posts").insert({
      user_id: user.id,
      content: content.trim() || null,
      media_urls: mediaUrls,
      media_type: mediaUri ? "image" : null,
      background_color: bgColor,
      visibility,
    });

    setLoading(false);
    if (error) {
      Alert.alert("Error", "Failed to create post. Please try again.");
    } else {
      setContent("");
      setMediaUri(null);
      setBgColor(null);
      setVisibility("public");
      router.push("/(tabs)/feed");
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>New Post</Text>
        <TouchableOpacity
          style={[styles.postBtn, { backgroundColor: colors.primary, opacity: loading ? 0.6 : 1 }]}
          onPress={handlePost}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color={colors.primaryForeground} size="small" />
          ) : (
            <Text style={[styles.postBtnText, { color: colors.primaryForeground }]}>Post</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 80 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.composerRow}>
          <View style={[styles.avatarDot, { backgroundColor: colors.secondary }]} />
          <TextInput
            style={[styles.textInput, { color: colors.foreground }]}
            placeholder="What's on your mind?"
            placeholderTextColor={colors.mutedForeground}
            value={content}
            onChangeText={setContent}
            multiline
            autoFocus
          />
        </View>

        {mediaUri && (
          <View style={styles.mediaPreview}>
            <Image source={{ uri: mediaUri }} style={styles.previewImage} contentFit="cover" />
            <TouchableOpacity
              style={[styles.removeMedia, { backgroundColor: "rgba(0,0,0,0.6)" }]}
              onPress={() => setMediaUri(null)}
            >
              <Feather name="x" size={16} color="white" />
            </TouchableOpacity>
          </View>
        )}

        {!mediaUri && bgColor && (
          <View style={[styles.bgPreview, { backgroundColor: bgColor }]}>
            <Text style={styles.bgPreviewText} numberOfLines={3}>{content}</Text>
          </View>
        )}

        <View style={[styles.section, { borderTopColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Background</Text>
          <View style={styles.colorsRow}>
            <TouchableOpacity
              style={[styles.noBgBtn, { borderColor: bgColor ? colors.border : colors.primary }]}
              onPress={() => setBgColor(null)}
            >
              <Feather name="x" size={14} color={!bgColor ? colors.primary : colors.mutedForeground} />
            </TouchableOpacity>
            {BG_COLORS.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.colorDot, { backgroundColor: c, borderWidth: bgColor === c ? 2 : 0, borderColor: "white" }]}
                onPress={() => { setBgColor(c); setMediaUri(null); }}
              />
            ))}
          </View>
        </View>

        <View style={[styles.section, { borderTopColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Visibility</Text>
          <View style={styles.visibilityRow}>
            {VISIBILITY_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.visibilityBtn,
                  {
                    backgroundColor: visibility === opt.value ? colors.primary : colors.secondary,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => setVisibility(opt.value)}
              >
                <Feather name={opt.icon} size={14} color={visibility === opt.value ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={[styles.visibilityText, { color: visibility === opt.value ? colors.primaryForeground : colors.mutedForeground }]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.toolbar, { borderTopColor: colors.border, paddingBottom: bottomPad + 12, backgroundColor: colors.background }]}>
        <TouchableOpacity style={styles.toolbarBtn} onPress={pickImage}>
          <Feather name="image" size={22} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolbarBtn}>
          <Feather name="video" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolbarBtn}>
          <Feather name="map-pin" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.toolbarBtn}>
          <Feather name="at-sign" size={22} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
  title: { fontSize: 20, fontWeight: "700" },
  postBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20 },
  postBtnText: { fontSize: 14, fontWeight: "700" },
  scroll: { paddingHorizontal: 16 },
  composerRow: { flexDirection: "row", paddingTop: 16, gap: 12 },
  avatarDot: { width: 36, height: 36, borderRadius: 18 },
  textInput: { flex: 1, fontSize: 16, lineHeight: 24, minHeight: 80 },
  mediaPreview: {
    marginTop: 12,
    borderRadius: 12,
    overflow: "hidden",
    aspectRatio: 1,
  },
  previewImage: { width: "100%", height: "100%" },
  removeMedia: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  bgPreview: {
    marginTop: 12,
    borderRadius: 12,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  bgPreviewText: { fontSize: 20, fontWeight: "700", color: "white", textAlign: "center" },
  section: { paddingTop: 16, marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth, gap: 12 },
  sectionTitle: { fontSize: 12, fontWeight: "600", letterSpacing: 0.5 },
  colorsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  noBgBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  colorDot: { width: 32, height: 32, borderRadius: 16 },
  visibilityRow: { flexDirection: "row", gap: 8 },
  visibilityBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  visibilityText: { fontSize: 13, fontWeight: "500" },
  toolbar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 20,
  },
  toolbarBtn: { padding: 4 },
});
