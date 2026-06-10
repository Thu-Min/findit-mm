import { useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { PrimaryButton } from "@/components/PrimaryButton";
import { Loading } from "@/components/StateView";
import { useAuth } from "@/lib/auth";
import { api, ApiError } from "@/lib/api";
import { colors, radius, spacing, typography } from "@/theme";
import type { ProfileResponse, UpdateProfileRequest } from "@findit-mm/types";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, refreshProfile, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [profilePictureUrl, setProfilePictureUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const profile = await api.get<ProfileResponse>("/user/profile");
        if (cancelled) return;
        setName(profile.name);
        setPhoneNumber(profile.phoneNumber ?? "");
        setProfilePictureUrl(profile.profilePictureUrl ?? "");
      } catch {
        // fall back to whatever is in the auth context
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSave(): Promise<void> {
    setError(null);
    if (name.trim().length < 1) {
      setError("Name is required");
      return;
    }
    if (name.trim().length > 100) {
      setError("Name is too long");
      return;
    }
    setSaving(true);
    try {
      await api.patch<ProfileResponse>("/user/profile", {
        name: name.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        profilePictureUrl: profilePictureUrl.trim() || undefined,
      } satisfies UpdateProfileRequest);
      await refreshProfile();
      Alert.alert("Saved", "Your profile has been updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update profile");
    } finally {
      setSaving(false);
    }
  }

  function onLogout(): void {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  }

  if (!hydrated) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <View style={styles.identity}>
            <Text style={styles.email}>{user?.email}</Text>
            {user?.emailVerified ? (
              <Text style={styles.verifiedBadge}>✓ Email verified</Text>
            ) : (
              <Text style={styles.unverifiedBadge}>Email not verified</Text>
            )}
          </View>

          <TextField
            label="Display name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            maxLength={100}
            editable={!saving}
            error={error}
          />

          <TextField
            label="Phone number"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            keyboardType="phone-pad"
            maxLength={50}
            editable={!saving}
            placeholder="Optional"
          />

          <TextField
            label="Profile picture URL"
            value={profilePictureUrl}
            onChangeText={setProfilePictureUrl}
            autoCapitalize="none"
            keyboardType="url"
            maxLength={500}
            editable={!saving}
            placeholder="https://…"
          />

          <PrimaryButton label="Save changes" onPress={onSave} loading={saving} />
          <View style={styles.divider} />
          <PrimaryButton label="Sign out" variant="secondary" onPress={onLogout} disabled={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: spacing.md, paddingBottom: spacing.xl },
  identity: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.bgMuted,
    gap: spacing.xs,
  },
  email: { ...typography.body, color: colors.text, fontWeight: "600" },
  verifiedBadge: { ...typography.caption, color: colors.success, fontWeight: "600" },
  unverifiedBadge: { ...typography.caption, color: colors.danger, fontWeight: "600" },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
});
