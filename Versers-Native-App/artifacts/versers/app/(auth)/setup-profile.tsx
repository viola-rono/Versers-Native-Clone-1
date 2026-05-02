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

const TOTAL_STEPS = 3;

const COUNTRIES = [
  "Afghanistan", "Albania", "Algeria", "Argentina", "Australia", "Austria",
  "Bangladesh", "Belgium", "Brazil", "Canada", "Chile", "China", "Colombia",
  "Croatia", "Czech Republic", "Denmark", "Egypt", "Ethiopia", "Finland",
  "France", "Germany", "Ghana", "Greece", "Hungary", "India", "Indonesia",
  "Iran", "Iraq", "Ireland", "Israel", "Italy", "Japan", "Jordan", "Kenya",
  "Malaysia", "Mexico", "Morocco", "Netherlands", "New Zealand", "Nigeria",
  "Norway", "Pakistan", "Peru", "Philippines", "Poland", "Portugal",
  "Romania", "Russia", "Saudi Arabia", "South Africa", "South Korea", "Spain",
  "Sri Lanka", "Sweden", "Switzerland", "Tanzania", "Thailand", "Turkey",
  "Ukraine", "United Arab Emirates", "United Kingdom", "United States",
  "Uruguay", "Venezuela", "Vietnam", "Zimbabwe",
];

export default function SetupProfileScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { createProfile, user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");
  const [country, setCountry] = useState("");
  const [countrySearch, setCountrySearch] = useState("");
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [usernameError, setUsernameError] = useState("");

  const filteredCountries = COUNTRIES.filter((c) =>
    c.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Please allow access to your photo library");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const checkUsername = async (value: string) => {
    const sanitized = value.toLowerCase().replace(/[^a-z0-9_]/g, "");
    setUsername(sanitized);
    if (sanitized.length < 3) {
      setUsernameError("Username must be at least 3 characters");
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", sanitized)
      .maybeSingle();
    if (data) {
      setUsernameError("This username is taken");
    } else {
      setUsernameError("");
    }
  };

  const uploadAvatar = async (): Promise<string | null> => {
    if (!avatarUri || !user?.id) return null;
    try {
      const response = await fetch(avatarUri);
      const blob = await response.blob();
      const fileExt = avatarUri.split(".").pop() ?? "jpg";
      const filePath = `${user.id}/avatar.${fileExt}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(filePath, blob, { upsert: true });
      if (error) return null;
      const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
      return data.publicUrl;
    } catch {
      return null;
    }
  };

  const handleSubmit = async () => {
    if (!fullName.trim()) {
      Alert.alert("Error", "Please enter your full name");
      return;
    }
    if (!username.trim() || usernameError) {
      Alert.alert("Error", usernameError || "Please choose a username");
      return;
    }
    setLoading(true);
    const avatarUrl = await uploadAvatar();
    const { error } = await createProfile({
      full_name: fullName.trim(),
      username: username.trim(),
      bio: bio.trim() || null,
      location: location.trim() || null,
      country: country || null,
      avatar_url: avatarUrl,
    });
    setLoading(false);
    if (error) {
      Alert.alert("Error", error);
    } else {
      router.replace("/(tabs)/feed");
    }
  };

  const nextStep = () => {
    if (step === 2) {
      if (!fullName.trim()) {
        Alert.alert("Error", "Please enter your full name");
        return;
      }
      if (!username.trim() || usernameError) {
        Alert.alert("Error", usernameError || "Please choose a username");
        return;
      }
    }
    if (step < TOTAL_STEPS) setStep(step + 1);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.header, { paddingTop: topPad + 16 }]}>
        <View style={styles.progressRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                { backgroundColor: i < step ? colors.primary : colors.border },
                i < step - 1 && styles.progressDotFilled,
              ]}
            />
          ))}
        </View>
        <Text style={[styles.stepLabel, { color: colors.mutedForeground }]}>
          Step {step} of {TOTAL_STEPS}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bottomPad + 20 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === 1 && (
          <View style={styles.stepContent}>
            <Text style={[styles.title, { color: colors.foreground }]}>Add your photo</Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Help people recognize you
            </Text>
            <TouchableOpacity style={styles.avatarPicker} onPress={pickImage}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} contentFit="cover" />
              ) : (
                <View style={[styles.avatarPlaceholder, { backgroundColor: colors.secondary }]}>
                  <Feather name="camera" size={36} color={colors.mutedForeground} />
                  <Text style={[styles.avatarHint, { color: colors.mutedForeground }]}>Tap to upload</Text>
                </View>
              )}
              {avatarUri && (
                <View style={[styles.avatarEditBadge, { backgroundColor: colors.primary }]}>
                  <Feather name="edit-2" size={14} color="white" />
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepContent}>
            <Text style={[styles.title, { color: colors.foreground }]}>Personal Info</Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Tell the world about yourself
            </Text>
            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Full Name *</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: colors.border }]}>
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder="Your full name"
                    placeholderTextColor={colors.mutedForeground}
                    value={fullName}
                    onChangeText={setFullName}
                  />
                </View>
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Username *</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: usernameError ? "#EF4444" : colors.border }]}>
                  <Text style={{ color: colors.mutedForeground, marginRight: 4 }}>@</Text>
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder="username"
                    placeholderTextColor={colors.mutedForeground}
                    value={username}
                    onChangeText={checkUsername}
                    autoCapitalize="none"
                  />
                  {!usernameError && username.length >= 3 && (
                    <Feather name="check-circle" size={16} color={colors.online} />
                  )}
                </View>
                {usernameError ? (
                  <Text style={{ color: "#EF4444", fontSize: 12 }}>{usernameError}</Text>
                ) : null}
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Bio</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: colors.border, height: 80, alignItems: "flex-start", paddingTop: 12 }]}>
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder="Write something about yourself..."
                    placeholderTextColor={colors.mutedForeground}
                    value={bio}
                    onChangeText={(v) => setBio(v.slice(0, 160))}
                    multiline
                    numberOfLines={3}
                  />
                </View>
                <Text style={{ color: colors.mutedForeground, fontSize: 11, textAlign: "right" }}>
                  {bio.length}/160
                </Text>
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Location</Text>
                <View style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: colors.border }]}>
                  <Feather name="map-pin" size={14} color={colors.mutedForeground} style={{ marginRight: 8 }} />
                  <TextInput
                    style={[styles.input, { color: colors.foreground }]}
                    placeholder="City, State"
                    placeholderTextColor={colors.mutedForeground}
                    value={location}
                    onChangeText={setLocation}
                  />
                </View>
              </View>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Country</Text>
                <TouchableOpacity
                  style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: colors.border }]}
                  onPress={() => setShowCountryPicker(!showCountryPicker)}
                >
                  <Feather name="globe" size={14} color={colors.mutedForeground} style={{ marginRight: 8 }} />
                  <Text style={[styles.input, { color: country ? colors.foreground : colors.mutedForeground }]}>
                    {country || "Select country"}
                  </Text>
                  <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
                {showCountryPicker && (
                  <View style={[styles.countryPicker, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={[styles.inputWrap, { backgroundColor: colors.input, borderColor: colors.border, marginBottom: 8 }]}>
                      <Feather name="search" size={14} color={colors.mutedForeground} style={{ marginRight: 8 }} />
                      <TextInput
                        style={[styles.input, { color: colors.foreground }]}
                        placeholder="Search countries..."
                        placeholderTextColor={colors.mutedForeground}
                        value={countrySearch}
                        onChangeText={setCountrySearch}
                      />
                    </View>
                    <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                      {filteredCountries.map((c) => (
                        <TouchableOpacity
                          key={c}
                          style={[styles.countryItem, { borderBottomColor: colors.border }]}
                          onPress={() => { setCountry(c); setShowCountryPicker(false); setCountrySearch(""); }}
                        >
                          <Text style={{ color: colors.foreground }}>{c}</Text>
                          {c === country && <Feather name="check" size={14} color={colors.primary} />}
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepContent}>
            <Text style={[styles.title, { color: colors.foreground }]}>Review Profile</Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Confirm your details before continuing
            </Text>
            <View style={[styles.reviewCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.reviewAvatar} contentFit="cover" />
              ) : (
                <View style={[styles.reviewAvatar, { backgroundColor: colors.secondary, alignItems: "center", justifyContent: "center" }]}>
                  <Feather name="user" size={28} color={colors.mutedForeground} />
                </View>
              )}
              <Text style={[styles.reviewName, { color: colors.foreground }]}>{fullName || "No name"}</Text>
              <Text style={[styles.reviewUsername, { color: colors.primary }]}>@{username || "username"}</Text>
              {bio ? <Text style={[styles.reviewBio, { color: colors.mutedForeground }]}>{bio}</Text> : null}
              {(location || country) ? (
                <View style={styles.reviewLocation}>
                  <Feather name="map-pin" size={12} color={colors.mutedForeground} />
                  <Text style={[styles.reviewLocationText, { color: colors.mutedForeground }]}>
                    {[location, country].filter(Boolean).join(", ")}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        )}

        <View style={[styles.navButtons, { paddingTop: 24 }]}>
          {step < TOTAL_STEPS ? (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              onPress={nextStep}
            >
              <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Continue</Text>
              <Feather name="arrow-right" size={18} color={colors.primaryForeground} style={{ marginLeft: 8 }} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.primaryForeground} />
              ) : (
                <>
                  <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>Complete Setup</Text>
                  <Feather name="check" size={18} color={colors.primaryForeground} style={{ marginLeft: 8 }} />
                </>
              )}
            </TouchableOpacity>
          )}
          {step > 1 && (
            <TouchableOpacity
              style={[styles.secondaryBtn, { borderColor: colors.border }]}
              onPress={() => setStep(step - 1)}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>Back</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 24, paddingBottom: 16 },
  progressRow: { flexDirection: "row", gap: 6, marginBottom: 8 },
  progressDot: { height: 4, flex: 1, borderRadius: 2 },
  progressDotFilled: {},
  stepLabel: { fontSize: 12 },
  scroll: { paddingHorizontal: 24 },
  stepContent: { paddingBottom: 8 },
  title: { fontSize: 26, fontWeight: "800", letterSpacing: -0.5, marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: 28 },
  form: { gap: 16 },
  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: "500" },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 52,
  },
  input: { flex: 1, fontSize: 15 },
  avatarPicker: { alignSelf: "center", marginVertical: 24 },
  avatarImage: { width: 120, height: 120, borderRadius: 60 },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  avatarHint: { fontSize: 12 },
  avatarEditBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  countryPicker: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginTop: 4,
  },
  countryItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  reviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  reviewAvatar: { width: 88, height: 88, borderRadius: 44, marginBottom: 8 },
  reviewName: { fontSize: 20, fontWeight: "700" },
  reviewUsername: { fontSize: 14, fontWeight: "500" },
  reviewBio: { fontSize: 14, textAlign: "center", marginTop: 4 },
  reviewLocation: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  reviewLocationText: { fontSize: 13 },
  navButtons: { gap: 12 },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { fontSize: 16, fontWeight: "700" },
  secondaryBtn: {
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  secondaryBtnText: { fontSize: 16, fontWeight: "600" },
});
