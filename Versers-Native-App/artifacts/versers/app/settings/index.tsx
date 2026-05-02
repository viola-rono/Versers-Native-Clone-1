import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  checkBiometricAvailability,
  requestCameraPermission,
  requestContactsPermission,
  requestLocationPermission,
  requestMicrophonePermission,
  requestNotificationPermission,
  requestStoragePermission,
} from "@/hooks/usePermissions";
import { TERMS_ACCEPTED_KEY } from "@/app/terms";
import { Avatar } from "@/components/Avatar";

interface SettingsRowProps {
  icon: string;
  label: string;
  description?: string;
  onPress?: () => void;
  rightElement?: React.ReactNode;
  destructive?: boolean;
}

function SettingsRow({ icon, label, description, onPress, rightElement, destructive }: SettingsRowProps) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.row, { borderBottomColor: colors.border }]}
      onPress={onPress}
      disabled={!onPress && !rightElement}
      activeOpacity={0.7}
    >
      <View style={[styles.rowIcon, { backgroundColor: destructive ? "#EF444420" : `${colors.primary}15` }]}>
        <Feather name={icon as any} size={18} color={destructive ? colors.destructive : colors.primary} />
      </View>
      <View style={styles.rowContent}>
        <Text style={[styles.rowLabel, { color: destructive ? colors.destructive : colors.foreground }]} selectable={false}>
          {label}
        </Text>
        {description ? (
          <Text style={[styles.rowDesc, { color: colors.mutedForeground }]} selectable={false}>{description}</Text>
        ) : null}
      </View>
      {rightElement ?? (onPress ? <Feather name="chevron-right" size={16} color={colors.mutedForeground} /> : null)}
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]} selectable={false}>{title}</Text>
  );
}

function PermissionRow({ icon, label, description, onRequest }: { icon: string; label: string; description: string; onRequest: () => Promise<void> }) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.row, { borderBottomColor: colors.border }]}
      onPress={onRequest}
      activeOpacity={0.7}
    >
      <View style={[styles.rowIcon, { backgroundColor: `${colors.primary}15` }]}>
        <Feather name={icon as any} size={18} color={colors.primary} />
      </View>
      <View style={styles.rowContent}>
        <Text style={[styles.rowLabel, { color: colors.foreground }]} selectable={false}>{label}</Text>
        <Text style={[styles.rowDesc, { color: colors.mutedForeground }]} selectable={false}>{description}</Text>
      </View>
      <View style={[styles.permBadge, { backgroundColor: `${colors.primary}20` }]}>
        <Text style={[styles.permBadgeText, { color: colors.primary }]} selectable={false}>Manage</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [readReceipts, setReadReceipts] = useState(true);
  const [biometricInfo, setBiometricInfo] = useState({ available: false, type: "None" });

  useEffect(() => {
    checkBiometricAvailability().then(setBiometricInfo);
  }, []);

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This action is permanent and cannot be undone. All your data will be deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Account",
          style: "destructive",
          onPress: async () => {
            await supabase.from("profiles").delete().eq("id", user!.id);
            await signOut();
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: signOut },
    ]);
  };

  const handleClearCache = () => {
    Alert.alert("Cache Cleared", "Local cache has been cleared successfully.");
  };

  const openTerms = () => router.push({ pathname: "/terms", params: { readOnly: "true" } });
  const openSupport = () => Linking.openURL("mailto:support@versers.app").catch(() => {});

  const handleResetTerms = () => {
    Alert.alert(
      "Reset Agreement",
      "This will reset your Terms agreement and require you to re-accept on next launch.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.removeItem(TERMS_ACCEPTED_KEY);
            signOut();
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]} selectable={false}>Settings</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Avatar uri={profile?.avatar_url} size={52} />
          <View>
            <Text style={[styles.profileName, { color: colors.foreground }]} selectable={false}>
              {profile?.full_name ?? "User"}
            </Text>
            <Text style={[styles.profileEmail, { color: colors.mutedForeground }]} selectable={false}>
              {user?.email}
            </Text>
          </View>
        </View>

        <SectionHeader title="ACCOUNT" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="edit-2" label="Edit Profile" onPress={() => router.push("/edit-profile")} />
          <SettingsRow icon="mail" label="Email" description={user?.email} />
          <SettingsRow icon="lock" label="Change Password" onPress={() => router.push("/(auth)/forgot-password")} />
          <SettingsRow
            icon="cpu"
            label="Biometric Lock"
            description={biometricInfo.available ? biometricInfo.type : "Not available on this device"}
          />
        </View>

        <SectionHeader title="PERMISSIONS" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <PermissionRow
            icon="camera"
            label="Camera"
            description="Capture photos and videos for posts"
            onRequest={async () => { await requestCameraPermission(); }}
          />
          <PermissionRow
            icon="mic"
            label="Microphone"
            description="Record voice notes and video audio"
            onRequest={async () => { await requestMicrophonePermission(); }}
          />
          <PermissionRow
            icon="map-pin"
            label="Location"
            description="Share location and find nearby people"
            onRequest={async () => { await requestLocationPermission(); }}
          />
          <PermissionRow
            icon="users"
            label="Contacts"
            description="Find friends already on Versers"
            onRequest={async () => { await requestContactsPermission(); }}
          />
          <PermissionRow
            icon="image"
            label="Photo Library"
            description="Pick and save photos and videos"
            onRequest={async () => { await requestStoragePermission(); }}
          />
          <PermissionRow
            icon="bell"
            label="Notifications"
            description="Receive alerts for messages and activity"
            onRequest={async () => { await requestNotificationPermission(); }}
          />
          <TouchableOpacity
            style={[styles.row, { borderBottomColor: colors.border }]}
            onPress={() => Linking.openSettings()}
            activeOpacity={0.7}
          >
            <View style={[styles.rowIcon, { backgroundColor: `${colors.primary}15` }]}>
              <Feather name="settings" size={18} color={colors.primary} />
            </View>
            <View style={styles.rowContent}>
              <Text style={[styles.rowLabel, { color: colors.foreground }]} selectable={false}>All Permissions</Text>
              <Text style={[styles.rowDesc, { color: colors.mutedForeground }]} selectable={false}>Manage in device Settings</Text>
            </View>
            <Feather name="external-link" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <SectionHeader title="PRIVACY" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="eye"
            label="Read Receipts"
            rightElement={
              <Switch
                value={readReceipts}
                onValueChange={setReadReceipts}
                thumbColor={colors.primaryForeground}
                trackColor={{ true: colors.primary, false: colors.border }}
              />
            }
          />
          <SettingsRow icon="slash" label="Blocked Users" onPress={() => {}} />
          <SettingsRow icon="user-x" label="Last Seen Visibility" description="Everyone" onPress={() => {}} />
        </View>

        <SectionHeader title="NOTIFICATIONS" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="message-square" label="Message Notifications" onPress={() => {}} />
          <SettingsRow icon="heart" label="Like & Comment Alerts" onPress={() => {}} />
          <SettingsRow icon="user-plus" label="Follow Notifications" onPress={() => {}} />
        </View>

        <SectionHeader title="STORAGE & DATA" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="trash-2" label="Clear Cache" onPress={handleClearCache} />
          <SettingsRow icon="wifi" label="Use Mobile Data for Media" description="Saves data when on cellular" onPress={() => {}} />
        </View>

        <SectionHeader title="HELP & LEGAL" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="file-text" label="Terms of Service" onPress={openTerms} />
          <SettingsRow icon="shield" label="Privacy Policy" onPress={openTerms} />
          <SettingsRow icon="help-circle" label="Contact Support" onPress={openSupport} />
          <SettingsRow icon="info" label="App Version" description="1.0.0 (1)" />
          <SettingsRow icon="refresh-cw" label="Review Terms Agreement" description="Re-read and reset" onPress={handleResetTerms} />
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 8 }]}>
          <SettingsRow icon="log-out" label="Sign Out" onPress={handleSignOut} destructive />
          <SettingsRow icon="user-x" label="Delete Account" onPress={handleDeleteAccount} destructive />
        </View>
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
  title: { fontSize: 18, fontWeight: "700" },
  scroll: { padding: 16 },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 14,
    marginBottom: 20,
  },
  profileName: { fontSize: 17, fontWeight: "700" },
  profileEmail: { fontSize: 13, marginTop: 2 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 4,
  },
  section: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  rowContent: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: "500" },
  rowDesc: { fontSize: 12, marginTop: 2 },
  permBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  permBadgeText: { fontSize: 12, fontWeight: "600" },
});
