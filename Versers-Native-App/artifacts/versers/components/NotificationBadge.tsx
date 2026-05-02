import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

interface NotificationBadgeProps {
  size?: number;
}

export function NotificationBadge({ size = 16 }: NotificationBadgeProps) {
  const colors = useColors();
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) return;

    const fetchCount = async () => {
      const { count: unread } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
      setCount(unread ?? 0);
    };

    fetchCount();

    const channel = supabase
      .channel(`notif-badge-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        fetchCount
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  if (count === 0) return null;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors.destructive,
          minWidth: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.6 }]}>
        {count > 99 ? "99+" : count}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: "absolute",
    top: -4,
    right: -6,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
    zIndex: 10,
  },
  text: {
    color: "white",
    fontWeight: "700",
    lineHeight: undefined,
  },
});
