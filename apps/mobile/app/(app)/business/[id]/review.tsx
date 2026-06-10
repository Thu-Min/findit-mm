import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Stars } from "@/components/Stars";
import { PrimaryButton } from "@/components/PrimaryButton";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { colors, spacing, typography } from "@/theme";
import type { CreateReviewRequest, CreateReviewResponse } from "@findit-mm/types";

export default function WriteReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && !user.emailVerified) {
    return (
      <Screen>
        <Text style={styles.heading}>Verify your email</Text>
        <Text style={styles.body}>
          You need a verified email to post reviews. Sign in again to verify.
        </Text>
      </Screen>
    );
  }

  async function onSubmit(): Promise<void> {
    setError(null);
    if (rating < 1 || rating > 5) {
      setError("Pick a rating from 1 to 5 stars");
      return;
    }
    if (text.trim().length < 1) {
      setError("Write a few words about your experience");
      return;
    }
    if (text.length > 2000) {
      setError("Review is too long (max 2000 characters)");
      return;
    }

    setSubmitting(true);
    try {
      await api.post<CreateReviewResponse>(`/user/businesses/${id}/review`, {
        rating,
        text: text.trim(),
      } satisfies CreateReviewRequest);
      Alert.alert("Review posted", "Thanks for sharing your experience.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "REVIEW_ALREADY_EXISTS") {
          setError("You already reviewed this business. Reviews cannot be edited.");
        } else if (err.code === "EMAIL_NOT_VERIFIED") {
          setError("Verify your email before posting reviews.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Failed to post review");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <Text style={styles.label}>Your rating</Text>
            <Stars value={rating} size={36} onChange={setRating} />
          </View>

          <TextField
            label="Your review"
            placeholder="What was the experience like?"
            value={text}
            onChangeText={setText}
            multiline
            numberOfLines={6}
            maxLength={2000}
            style={styles.textarea}
            error={error}
            hint={`${text.length}/2000 characters`}
            editable={!submitting}
            textAlignVertical="top"
          />

          <Text style={styles.note}>
            Reviews are public and cannot be edited or deleted once posted. Be honest and respectful.
          </Text>

          <PrimaryButton label="Post review" onPress={onSubmit} loading={submitting} />
          <PrimaryButton
            label="Cancel"
            variant="secondary"
            onPress={() => router.back()}
            disabled={submitting}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: spacing.md, paddingBottom: spacing.xl },
  field: { gap: spacing.sm },
  label: { ...typography.label, color: colors.text },
  textarea: { minHeight: 140, paddingTop: spacing.sm },
  note: { ...typography.caption, color: colors.textMuted, lineHeight: 16 },
  heading: { ...typography.h2, color: colors.text, marginBottom: spacing.sm },
  body: { ...typography.body, color: colors.textMuted },
});
