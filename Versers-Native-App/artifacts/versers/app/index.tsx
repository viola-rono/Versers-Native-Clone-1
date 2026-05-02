import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/contexts/AuthContext";

export default function IndexScreen() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#0A0A0F" }}>
        <ActivityIndicator color="#8B5CF6" size="large" />
      </View>
    );
  }

  if (!session) return <Redirect href="/(auth)" />;
  if (!profile?.username) return <Redirect href="/(auth)/setup-profile" />;
  return <Redirect href="/(tabs)/feed" />;
}
