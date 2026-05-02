import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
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

const OTP_LENGTH = 8;

type VerifyStatus = "idle" | "verifying" | "success" | "error";

export default function VerifyOtpScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { email } = useLocalSearchParams<{ email: string }>();
  const { verifyOtp } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const bottomPad = Platform.OS === "web" ? 34 : insets.bottom;

  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [status, setStatus] = useState<VerifyStatus>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [resendTimer, setResendTimer] = useState(60);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    const interval = setInterval(() => {
      setResendTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleInput = (value: string, index: number) => {
    setErrorMsg("");
    const newOtp = [...otp];
    if (value.length > 1) {
      const chars = value.slice(0, OTP_LENGTH).split("");
      chars.forEach((c, i) => {
        if (index + i < OTP_LENGTH) newOtp[index + i] = c;
      });
      setOtp(newOtp);
      inputRefs.current[Math.min(index + chars.length, OTP_LENGTH - 1)]?.focus();
      return;
    }
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: { nativeEvent: { key: string } }, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async () => {
    const code = otp.join("");
    if (code.length < OTP_LENGTH) {
      setErrorMsg(`Please enter the full ${OTP_LENGTH}-digit code`);
      return;
    }
    setStatus("verifying");
    setErrorMsg("");
    const { error } = await verifyOtp(email ?? "", code);
    if (error) {
      setStatus("error");
      setErrorMsg(error);
      setOtp(Array(OTP_LENGTH).fill(""));
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } else {
      setStatus("success");
      setTimeout(() => router.replace("/(auth)/setup-profile"), 1500);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0 || resending || !email) return;
    setResending(true);
    setErrorMsg("");
    setOtp(Array(OTP_LENGTH).fill(""));
    setStatus("idle");
    await supabase.auth.resend({ type: "signup", email });
    setResendTimer(60);
    setResending(false);
    inputRefs.current[0]?.focus();
  };

  const isSuccess = status === "success";
  const isError = status === "error";

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: topPad + 20, paddingBottom: bottomPad + 20 },
      ]}
    >
      <TouchableOpacity style={styles.back} onPress={() => router.back()}>
        <Feather name="arrow-left" size={22} color={colors.foreground} />
      </TouchableOpacity>

      <View style={styles.content}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: isSuccess
                ? "#22C55E15"
                : isError
                ? `${colors.destructive}15`
                : `${colors.primary}15`,
            },
          ]}
        >
          <Feather
            name={isSuccess ? "check-circle" : isError ? "x-circle" : "mail"}
            size={32}
            color={isSuccess ? "#22C55E" : isError ? colors.destructive : colors.primary}
          />
        </View>

        <Text style={[styles.title, { color: colors.foreground }]}>
          {isSuccess ? "Verified!" : "Check your email"}
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {isSuccess
            ? "Your email has been verified successfully."
            : `We sent an ${OTP_LENGTH}-digit code to\n`}
          {!isSuccess && (
            <Text style={{ color: colors.foreground, fontWeight: "600" }}>{email}</Text>
          )}
        </Text>

        {!isSuccess && (
          <>
            <View style={styles.otpRow}>
              {Array.from({ length: OTP_LENGTH }).map((_, i) => (
                <TextInput
                  key={i}
                  ref={(r) => { inputRefs.current[i] = r; }}
                  style={[
                    styles.otpBox,
                    {
                      backgroundColor: colors.input,
                      borderColor: isError
                        ? colors.destructive
                        : otp[i]
                        ? colors.primary
                        : colors.border,
                      color: colors.foreground,
                    },
                  ]}
                  value={otp[i]}
                  onChangeText={(v) => handleInput(v, i)}
                  onKeyPress={(e) => handleKeyPress(e, i)}
                  keyboardType="number-pad"
                  maxLength={1}
                  textAlign="center"
                  selectTextOnFocus
                  autoFocus={i === 0}
                  editable={status !== "verifying"}
                />
              ))}
            </View>

            {errorMsg ? (
              <Text style={[styles.errorMsg, { color: colors.destructive }]}>{errorMsg}</Text>
            ) : null}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { backgroundColor: isError ? colors.destructive : colors.primary, opacity: status === "verifying" ? 0.7 : 1 },
              ]}
              onPress={handleVerify}
              disabled={status === "verifying"}
            >
              {status === "verifying" ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={[styles.primaryBtnText, { color: colors.primaryForeground }]}>
                  {isError ? "Try again" : "Verify Email"}
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.resendRow}>
              <Text style={[styles.resendText, { color: colors.mutedForeground }]}>
                Didn't receive the code?{" "}
              </Text>
              <TouchableOpacity onPress={handleResend} disabled={resendTimer > 0 || resending}>
                <Text
                  style={[
                    styles.resendLink,
                    { color: resendTimer > 0 ? colors.mutedForeground : colors.primary },
                  ]}
                >
                  {resending ? "Sending..." : resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend"}
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {isSuccess && (
          <View style={[styles.successBanner, { backgroundColor: "#22C55E15", borderColor: "#22C55E30" }]}>
            <Feather name="check" size={16} color="#22C55E" />
            <Text style={[styles.successText, { color: "#22C55E" }]}>
              Redirecting to profile setup…
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 24 },
  back: { marginBottom: 24 },
  content: { flex: 1, alignItems: "center", justifyContent: "center" },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  title: { fontSize: 26, fontWeight: "800", textAlign: "center", letterSpacing: -0.5 },
  subtitle: { fontSize: 15, textAlign: "center", marginTop: 8, lineHeight: 22, marginBottom: 32 },
  otpRow: { flexDirection: "row", gap: 7, marginBottom: 16 },
  otpBox: {
    width: 40,
    height: 52,
    borderRadius: 12,
    borderWidth: 2,
    fontSize: 20,
    fontWeight: "700",
  },
  errorMsg: { fontSize: 13, marginBottom: 16, textAlign: "center" },
  primaryBtn: {
    width: "100%",
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  primaryBtnText: { fontSize: 16, fontWeight: "700" },
  resendRow: { flexDirection: "row", marginTop: 16 },
  resendText: { fontSize: 14 },
  resendLink: { fontSize: 14, fontWeight: "600" },
  successBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 24,
  },
  successText: { fontSize: 14, fontWeight: "500" },
});
