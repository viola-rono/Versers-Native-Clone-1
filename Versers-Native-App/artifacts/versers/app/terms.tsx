import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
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
import { TERMS_SECTIONS, TERMS_DATE, TERMS_VERSION } from "@/lib/termsText";

export const TERMS_ACCEPTED_KEY = "@versers_terms_accepted";
export const TERMS_ACCEPTED_VERSION_KEY = "@versers_terms_version";

export async function hasAcceptedTerms(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(TERMS_ACCEPTED_KEY);
    return val === "true";
  } catch {
    return false;
  }
}

export async function markTermsAccepted(): Promise<void> {
  await AsyncStorage.multiSet([
    [TERMS_ACCEPTED_KEY, "true"],
    [TERMS_ACCEPTED_VERSION_KEY, TERMS_VERSION],
    ["@versers_terms_accepted_at", new Date().toISOString()],
  ]);
}

export default function TermsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ readOnly?: string }>();
  const isReadOnly = params.readOnly === "true";
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [scrolledToBottom, setScrolledToBottom] = useState(isReadOnly);
  const [agreed, setAgreed] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = e.nativeEvent;
    const isBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 40;
    if (isBottom && !scrolledToBottom) setScrolledToBottom(true);
  };

  const handleAccept = async () => {
    if (!agreed || accepting) return;
    setAccepting(true);
    await markTermsAccepted();
    setAccepting(false);
    router.replace("/");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: topPad + 12, borderBottomColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        {isReadOnly ? (
          <TouchableOpacity onPress={() => router.back()}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 22 }} />
        )}
        <View style={styles.headerCenter}>
          <Text style={[styles.title, { color: colors.foreground }]} selectable={false}>
            Terms & Privacy
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]} selectable={false}>
            Updated {TERMS_DATE}
          </Text>
        </View>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPad + 120 }]}
        onScroll={handleScroll}
        scrollEventThrottle={200}
        showsVerticalScrollIndicator
      >
        <View style={[styles.banner, { backgroundColor: `${colors.primary}15`, borderColor: `${colors.primary}30` }]}>
          <Feather name="shield" size={20} color={colors.primary} />
          <Text style={[styles.bannerText, { color: colors.foreground }]} selectable={false}>
            Please read our full Terms of Service and Privacy Policy before using Versers. You must scroll to the bottom and agree to continue.
          </Text>
        </View>

        {TERMS_SECTIONS.map((section, i) => (
          <View key={i} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.primary }]} selectable={false}>
              {section.title}
            </Text>
            <Text style={[styles.sectionBody, { color: colors.foreground }]} selectable={false}>
              {section.content}
            </Text>
          </View>
        ))}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <TouchableOpacity
          style={styles.contactLink}
          onPress={() => Linking.openURL("mailto:legal@versers.app")}
        >
          <Text style={[styles.contactText, { color: colors.primary }]} selectable={false}>
            Questions? Contact legal@versers.app
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {!isReadOnly && (
        <View
          style={[
            styles.footer,
            {
              backgroundColor: colors.background,
              borderTopColor: colors.border,
              paddingBottom: bottomPad + 16,
            },
          ]}
        >
          {!scrolledToBottom && (
            <View style={[styles.scrollHint, { backgroundColor: `${colors.primary}15` }]}>
              <Feather name="chevrons-down" size={14} color={colors.primary} />
              <Text style={[styles.scrollHintText, { color: colors.primary }]} selectable={false}>
                Scroll to the bottom to continue
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.checkRow, { opacity: scrolledToBottom ? 1 : 0.4 }]}
            onPress={() => scrolledToBottom && setAgreed(!agreed)}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: agreed ? colors.primary : colors.border,
                  backgroundColor: agreed ? colors.primary : "transparent",
                },
              ]}
            >
              {agreed && <Feather name="check" size={13} color="white" />}
            </View>
            <Text style={[styles.checkLabel, { color: scrolledToBottom ? colors.foreground : colors.mutedForeground }]} selectable={false}>
              I have read and agree to the Terms of Service and Privacy Policy
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.acceptBtn,
              {
                backgroundColor: agreed ? colors.primary : colors.secondary,
                opacity: agreed && !accepting ? 1 : 0.6,
              },
            ]}
            onPress={handleAccept}
            disabled={!agreed || accepting}
          >
            {accepting ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Feather name="check-circle" size={18} color={agreed ? "white" : colors.mutedForeground} />
                <Text style={[styles.acceptBtnText, { color: agreed ? "white" : colors.mutedForeground }]} selectable={false}>
                  Accept & Continue
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerCenter: { flex: 1, alignItems: "center" },
  title: { fontSize: 17, fontWeight: "700" },
  subtitle: { fontSize: 11, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: { padding: 20, gap: 0 },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 24,
  },
  bannerText: { flex: 1, fontSize: 13, lineHeight: 19 },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 14, fontWeight: "700", marginBottom: 10, letterSpacing: 0.2 },
  sectionBody: { fontSize: 13.5, lineHeight: 21, opacity: 0.9 },
  divider: { height: 1, marginVertical: 20 },
  contactLink: { alignItems: "center", paddingVertical: 8 },
  contactText: { fontSize: 13, fontWeight: "500" },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 14,
  },
  scrollHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  scrollHintText: { fontSize: 12, fontWeight: "500" },
  checkRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 1,
  },
  checkLabel: { flex: 1, fontSize: 13.5, lineHeight: 20 },
  acceptBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 52,
    borderRadius: 14,
    gap: 8,
  },
  acceptBtnText: { fontSize: 16, fontWeight: "700" },
});
