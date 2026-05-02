import { Alert, Linking, Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import * as Contacts from "expo-contacts";
import * as LocalAuthentication from "expo-local-authentication";

export type PermissionStatus = "granted" | "denied" | "undetermined" | "unavailable";

function openSettings() {
  Linking.openSettings().catch(() => {});
}

function showDeniedAlert(permName: string, reason: string) {
  Alert.alert(
    `${permName} Permission Required`,
    `${reason}\n\nPlease enable this permission in your device Settings.`,
    [
      { text: "Not Now", style: "cancel" },
      { text: "Open Settings", onPress: openSettings },
    ]
  );
}

async function askWithRationale(
  title: string,
  rationale: string,
  onConfirm: () => Promise<void>
): Promise<PermissionStatus> {
  return new Promise((resolve) => {
    Alert.alert(title, rationale, [
      { text: "Not Now", style: "cancel", onPress: () => resolve("denied") },
      {
        text: "Continue",
        onPress: () => {
          onConfirm().then(() => resolve("granted")).catch(() => resolve("denied"));
        },
      },
    ]);
  });
}

export async function requestCameraPermission(): Promise<PermissionStatus> {
  const { status: current } = await ImagePicker.getCameraPermissionsAsync();
  if (current === "granted") return "granted";

  if (current === "denied") {
    showDeniedAlert(
      "Camera",
      "Versers needs camera access to capture photos and videos for your posts and stories."
    );
    return "denied";
  }

  return askWithRationale(
    "Camera Access",
    "Versers would like to access your camera to capture photos and videos for your posts, profile picture, and stories.",
    async () => {
      await ImagePicker.requestCameraPermissionsAsync();
    }
  );
}

export async function requestMicrophonePermission(): Promise<PermissionStatus> {
  if (Platform.OS === "web") return "unavailable";

  const { status: current } = await ImagePicker.getMicrophonePermissionsAsync();
  if (current === "granted") return "granted";

  if (current === "denied") {
    showDeniedAlert(
      "Microphone",
      "Versers needs microphone access to record voice notes and video with audio."
    );
    return "denied";
  }

  return askWithRationale(
    "Microphone Access",
    "Versers would like to access your microphone to record voice notes and videos with audio.",
    async () => {
      await ImagePicker.requestMicrophonePermissionsAsync();
    }
  );
}

export async function requestLocationPermission(): Promise<PermissionStatus> {
  const { status: current } = await Location.getForegroundPermissionsAsync();
  if (current === "granted") return "granted";

  if (current === "denied") {
    showDeniedAlert(
      "Location",
      "Versers needs location access to let you share your location and discover people nearby."
    );
    return "denied";
  }

  return askWithRationale(
    "Location Access",
    "Versers would like to access your location to let you share your location in chats and discover people and events near you.",
    async () => {
      await Location.requestForegroundPermissionsAsync();
    }
  );
}

export async function requestContactsPermission(): Promise<PermissionStatus> {
  const { status: current } = await Contacts.getPermissionsAsync();
  if (current === "granted") return "granted";

  if (current === "denied") {
    showDeniedAlert(
      "Contacts",
      "Versers needs contact access to help you find and connect with people you know."
    );
    return "denied";
  }

  return askWithRationale(
    "Contacts Access",
    "Versers would like to access your contacts to help you find friends already on the platform. Your contacts are never stored without your consent.",
    async () => {
      await Contacts.requestPermissionsAsync();
    }
  );
}

export async function requestStoragePermission(): Promise<PermissionStatus> {
  const { status: current } = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current === "granted") return "granted";

  if (current === "denied") {
    showDeniedAlert(
      "Photo Library",
      "Versers needs photo library access to save photos and videos to your gallery."
    );
    return "denied";
  }

  return askWithRationale(
    "Photo Library Access",
    "Versers would like to access your photo library to let you pick images for your posts and profile, and to save media you download.",
    async () => {
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    }
  );
}

export async function requestNotificationPermission(): Promise<PermissionStatus> {
  const { status: current } = await Notifications.getPermissionsAsync();
  if (current === "granted") return "granted";

  if (current === "denied") {
    showDeniedAlert(
      "Notifications",
      "Versers needs notification permission to alert you of new messages, likes, and followers."
    );
    return "denied";
  }

  return askWithRationale(
    "Enable Notifications",
    "Versers would like to send you notifications for new messages, likes, comments, and followers so you never miss important activity.",
    async () => {
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: true, allowSound: true },
      });
    }
  );
}

export async function checkBiometricAvailability(): Promise<{
  available: boolean;
  type: string;
}> {
  if (Platform.OS === "web") return { available: false, type: "None" };
  const isAvailable = await LocalAuthentication.hasHardwareAsync();
  if (!isAvailable) return { available: false, type: "None" };
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  if (!isEnrolled) return { available: false, type: "None (not enrolled)" };
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  const typeNames = types.map((t) => {
    if (t === LocalAuthentication.AuthenticationType.FINGERPRINT) return "Fingerprint";
    if (t === LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION) return "Face ID";
    if (t === LocalAuthentication.AuthenticationType.IRIS) return "Iris";
    return "Biometric";
  });
  return { available: true, type: typeNames.join(" / ") };
}

export async function authenticateWithBiometric(reason = "Confirm your identity"): Promise<boolean> {
  if (Platform.OS === "web") return true;
  const { available } = await checkBiometricAvailability();
  if (!available) return true;
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: reason,
    cancelLabel: "Cancel",
    disableDeviceFallback: false,
  });
  return result.success;
}

export async function requestAllCorePermissions(): Promise<void> {
  await requestNotificationPermission();
  await requestStoragePermission();
}
