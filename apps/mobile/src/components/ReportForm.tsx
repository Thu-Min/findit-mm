import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "./Screen";
import { TextField } from "./TextField";
import { PrimaryButton } from "./PrimaryButton";
import { api, ApiError } from "@/lib/api";
import { colors, radius, spacing, typography } from "@/theme";
import {
  ReportReason,
  type CreateReportRequest,
  type CreateReportResponse,
} from "@findit-mm/types";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: ReportReason.SPAM, label: "Spam" },
  { value: ReportReason.INAPPROPRIATE, label: "Inappropriate or offensive" },
  { value: ReportReason.FAKE, label: "Fake or misleading" },
  { value: ReportReason.OTHER, label: "Other" },
];

interface ReportFormProps {
  endpoint: string;
  targetLabel: string;
  onDone: () => void;
}

export function ReportForm({ endpoint, targetLabel, onDone }: ReportFormProps) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(): Promise<void> {
    setError(null);
    if (!reason) {
      setError("Pick a reason");
      return;
    }
    setSubmitting(true);
    try {
      await api.post<CreateReportResponse>(endpoint, {
        reason,
        description: description.trim() || undefined,
      } satisfies CreateReportRequest);
      Alert.alert(
        "Report submitted",
        "Thanks — our moderators will review this.",
        [{ text: "OK", onPress: onDone }],
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setError("You've already reported this recently. Try again later.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Failed to submit report");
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
          <Text style={styles.heading}>Report {targetLabel}</Text>
          <Text style={styles.body}>
            Reports are anonymous to the {targetLabel} owner. Our team reviews each report.
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>Reason</Text>
            <View style={styles.options}>
              {REASONS.map((r) => {
                const active = reason === r.value;
                return (
                  <Pressable
                    key={r.value}
                    onPress={() => setReason(r.value)}
                    style={[styles.option, active ? styles.optionActive : styles.optionInactive]}
                  >
                    <View style={[styles.radio, active ? styles.radioActive : null]}>
                      {active ? <View style={styles.radioInner} /> : null}
                    </View>
                    <Text style={styles.optionLabel}>{r.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <TextField
            label="Additional context (optional)"
            placeholder="Help moderators understand what's wrong"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            maxLength={500}
            style={styles.textarea}
            error={error}
            hint={`${description.length}/500 characters`}
            editable={!submitting}
            textAlignVertical="top"
          />

          <PrimaryButton label="Submit report" onPress={onSubmit} loading={submitting} variant="danger" />
          <PrimaryButton label="Cancel" variant="secondary" onPress={onDone} disabled={submitting} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { gap: spacing.md, paddingBottom: spacing.xl },
  heading: { ...typography.h2, color: colors.text },
  body: { ...typography.bodySm, color: colors.textMuted },
  field: { gap: spacing.sm },
  label: { ...typography.label, color: colors.text },
  options: { gap: spacing.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  optionActive: { borderColor: colors.brand, backgroundColor: "#e6f7fd" },
  optionInactive: { borderColor: colors.border, backgroundColor: colors.surface },
  optionLabel: { ...typography.body, color: colors.text },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: colors.brand },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.brand,
  },
  textarea: { minHeight: 120, paddingTop: spacing.sm },
});
