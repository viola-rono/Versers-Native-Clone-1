import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface AvatarProps {
  uri?: string | null;
  size?: number;
  online?: boolean;
  style?: object;
}

export function Avatar({ uri, size = 44, online = false, style }: AvatarProps) {
  const colors = useColors();
  const badgeSize = Math.round(size * 0.28);

  return (
    <View style={[{ width: size, height: size }, style]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
          contentFit="cover"
        />
      ) : (
        <View
          style={[
            styles.placeholder,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: colors.secondary,
            },
          ]}
        >
          <Feather name="user" size={size * 0.45} color={colors.mutedForeground} />
        </View>
      )}
      {online && (
        <View
          style={[
            styles.badge,
            {
              width: badgeSize,
              height: badgeSize,
              borderRadius: badgeSize / 2,
              backgroundColor: colors.online,
              borderColor: colors.background,
              bottom: 1,
              right: 1,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  image: {},
  placeholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    borderWidth: 2,
  },
});
