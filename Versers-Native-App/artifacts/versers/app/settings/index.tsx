import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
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
    >
      <View style={[styles.rowIcon, { backgroundColor: destructive ? "#EF444420" : `${colors.primary}15` }]}>
        <Feather name={icon as any} size={18} color={destructive ? colors.destructive : colors.primary} />
      </View>
      <View style={styles.rowContent}>
        <Text style={[styles.rowLabel, { color: destructive ? colors.destructive : colors.foreground }]}>
          {label}
        </Text>
        {description ? (
          <Text style={[styles.rowDesc, { color: colors.mutedForeground }]}>{description}</Text>
        ) : null}
      </View>
      {rightElement ?? (onPress ? <Feather name="chevron-right" size={16} color={colors.mutedForeground} /> : null)}
    </TouchableOpacity>
  );
}

function SectionHeader({ title }: { title: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title}</Text>
  );
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [darkMode, setDarkMode] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [readReceipts, setReadReceipts] = useState(true);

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

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>Settings</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.profileAvatar, { backgroundColor: colors.secondary }]}>
            <Feather name="user" size={24} color={colors.mutedForeground} />
          </View>
          <View>
            <Text style={[styles.profileName, { color: colors.foreground }]}>
              {profile?.full_name ?? "User"}
            </Text>
            <Text style={[styles.profileEmail, { color: colors.mutedForeground }]}>
              {user?.email}
            </Text>
          </View>
        </View>

        <SectionHeader title="Account" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="edit-2" label="Edit Profile" onPress={() => router.push("/edit-profile")} />
          <SettingsRow icon="mail" label="Email" description={user?.email} />
          <SettingsRow icon="shield" label="Two-Factor Authentication" onPress={() => {}} />
          <SettingsRow icon="lock" label="Change Password" onPress={() => {}} />
        </View>

        <SectionHeader title="Privacy" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="eye"
            label="Read Receipts"
            rightElement={
              <Switch value={readReceipts} onValueChange={setReadReceipts} thumbColor={colors.primaryForeground} trackColor={{ true: colors.primary, false: colors.border }} />
            }
          />
          <SettingsRow icon="slash" label="Blocked Users" onPress={() => {}} />
          <SettingsRow icon="user-x" label="Last Seen Visibility" description="Everyone" onPress={() => {}} />
        </View>

        <SectionHeader title="Notifications" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="bell"
            label="Push Notifications"
            rightElement={
              <Switch value={notifications} onValueChange={setNotifications} thumbColor={colors.primaryForeground} trackColor={{ true: colors.primary, false: colors.border }} />
            }
          />
          <SettingsRow icon="message-square" label="Message Notifications" onPress={() => {}} />
        </View>

        <SectionHeader title="Appearance" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow
            icon="moon"
            label="Dark Mode"
            rightElement={
              <Switch value={darkMode} onValueChange={setDarkMode} thumbColor={colors.primaryForeground} trackColor={{ true: colors.primary, false: colors.border }} />
            }
          />
          <SettingsRow icon="type" label="Font Size" description="Medium" onPress={() => {}} />
        </View>

        <SectionHeader title="Storage & Data" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="hard-drive" label="Storage Usage" onPress={() => {}} />
          <SettingsRow icon="trash-2" label="Clear Cache" onPress={() => Alert.alert("Cache Cleared", "Local cache has been cleared")} />
        </View>

        <SectionHeader title="Help & Legal" />
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <SettingsRow icon="file-text" label="Terms of Service" onPress={() => {}} />
          <SettingsRow icon="shield" label="Privacy Policy" onPress={() => {}} />
          <SettingsRow icon="info" label="App Version" description="1.0.0 (1)" />
          <SettingsRow icon="help-circle" label="Contact Support" onPress={() => {}} />
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 8 }]}>
          <SettingsRow icon="log-out" label="Sign Out" onPress={signOut} destructive />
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
  profileAvatar: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  profileName: { fontSize: 17, fontWeight: "700" },
  profileEmail: { fontSize: 13, marginTop: 2 },
  sectionTitle: {
    fontSize: 12,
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
});
