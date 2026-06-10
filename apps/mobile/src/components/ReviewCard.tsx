import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme";
import { formatRelativeDate } from "../lib/format";
import { Stars } from "./Stars";

export interface ReviewCardData {
  id: string;
  rating: number;
  text: string;
  createdAt: string;
  user?: { id: string; name: string; profilePictureUrl: string | null } | null;
  response?: { id: string; text: string; createdAt: string } | null;
}

interface ReviewCardProps {
  data: ReviewCardData;
  onReport?: () => void;
}

export function ReviewCard({ data, onReport }: ReviewCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <Text style={styles.author}>{data.user?.name ?? "Anonymous"}</Text>
          <Text style={styles.date}>{formatRelativeDate(data.createdAt)}</Text>
        </View>
        <Stars value={data.rating} size={14} />
      </View>
      <Text style={styles.body}>{data.text}</Text>
      {data.response ? (
        <View style={styles.response}>
          <Text style={styles.responseLabel}>Owner response · {formatRelativeDate(data.response.createdAt)}</Text>
          <Text style={styles.responseText}>{data.response.text}</Text>
        </View>
      ) : null}
      {onReport ? (
        <Pressable onPress={onReport} hitSlop={6} style={styles.reportTap}>
          <Text style={styles.report}>Report this review</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerInfo: { flex: 1, paddingRight: spacing.sm },
  author: { ...typography.label, color: colors.text },
  date: { ...typography.caption, color: colors.textMuted },
  body: { ...typography.body, color: colors.text },
  response: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.bgMuted,
    gap: 2,
  },
  responseLabel: { ...typography.caption, color: colors.textMuted },
  responseText: { ...typography.bodySm, color: colors.text },
  reportTap: { alignSelf: "flex-start", paddingVertical: spacing.xs / 2 },
  report: { ...typography.caption, color: colors.danger },
});
