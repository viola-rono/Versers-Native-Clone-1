import AsyncStorage from "@react-native-async-storage/async-storage";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { TERMS_ACCEPTED_KEY } from "@/lib/termsStorage";

export default function IndexScreen() {
  const { session, profile, loading } = useAuth();
  const [termsLoading, setTermsLoading] = useState(true);
  const [termsAccepted, setTermsAccepted] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(TERMS_ACCEPTED_KEY)
      .then((val) => setTermsAccepted(val === "true"))
      .catch(() => setTermsAccepted(false))
      .finally(() => setTermsLoading(false));
  }, []);

  if (loading || termsLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0A0A0F" }}>
        <ActivityIndicator color="#8B5CF6" size="large" />
      </View>
    );
  }

  if (!termsAccepted) return <Redirect href="/terms" />;
  if (!session) return <Redirect href="/(auth)" />;
  if (!profile?.username) return <Redirect href="/(auth)/setup-profile" />;
  return <Redirect href="/(tabs)/feed" />;
}
