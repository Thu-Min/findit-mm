import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { PrimaryButton } from "@/components/PrimaryButton";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

type Stage = "email" | "otp";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const { requestOtp, verifyOtp } = useAuth();
  const [stage, setStage] = useState<Stage>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSendCode(): Promise<void> {
    setError(null);
    if (!EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address");
      return;
    }
    setLoading(true);
    try {
      await requestOtp(email.trim().toLowerCase());
      setStage("otp");
    } catch (err) {
      setError(humanizeError(err, "Failed to send code"));
    } finally {
      setLoading(false);
    }
  }

  async function onVerify(): Promise<void> {
    setError(null);
    if (code.length !== 6) {
      setError("Enter the 6-digit code");
      return;
    }
    setLoading(true);
    try {
      await verifyOtp(email.trim().toLowerCase(), code);
    } catch (err) {
      setError(humanizeError(err, "Invalid code"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <View style={styles.brand}>
          <Text style={styles.title}>FindIt MM</Text>
          <Text style={styles.subtitle}>Discover trusted local services</Text>
        </View>

        <View style={styles.form}>
          {stage === "email" ? (
            <>
              <Text style={styles.heading}>Sign in</Text>
              <Text style={styles.body}>We&rsquo;ll email you a 6-digit code to log in.</Text>
              <TextField
                label="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                placeholder="you@example.com"
                error={error}
                editable={!loading}
              />
              <PrimaryButton label="Send code" onPress={onSendCode} loading={loading} />
            </>
          ) : (
            <>
              <Text style={styles.heading}>Enter code</Text>
              <Text style={styles.body}>We sent a 6-digit code to {email}.</Text>
              <TextField
                label="6-digit code"
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                error={error}
                editable={!loading}
              />
              <PrimaryButton label="Verify & continue" onPress={onVerify} loading={loading} />
              <Pressable
                onPress={() => {
                  setStage("email");
                  setError(null);
                  setCode("");
                }}
                disabled={loading}
                hitSlop={8}
                style={styles.link}
              >
                <Text style={styles.linkText}>Use a different email</Text>
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function humanizeError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return fallback;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  brand: {
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxl,
    alignItems: "center",
    gap: spacing.xs,
  },
  title: { ...typography.h1, color: colors.brand },
  subtitle: { ...typography.bodySm, color: colors.textMuted },
  form: { gap: spacing.md },
  heading: { ...typography.h2, color: colors.text },
  body: { ...typography.bodySm, color: colors.textMuted, marginBottom: spacing.xs },
  link: { alignSelf: "center", paddingVertical: spacing.sm },
  linkText: { ...typography.bodySm, color: colors.brand, fontWeight: "600" },
});
