import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, typography } from "../theme";
import { formatRating } from "../lib/format";
import { Stars } from "./Stars";

export interface BusinessCardData {
  id: string;
  name: string;
  address: string;
  profilePictureUrl: string | null;
  averageRating: number;
  reviewCount: number;
  township?: { id: string; name: string } | null;
  categoryNames?: string[];
}

interface BusinessCardProps {
  data: BusinessCardData;
  onPress: () => void;
}

export function BusinessCard({ data, onPress }: BusinessCardProps) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.thumbWrap}>
        {data.profilePictureUrl ? (
          <Image source={{ uri: data.profilePictureUrl }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.thumbPlaceholder]}>
            <Text style={styles.thumbInitials}>
              {data.name
                .split(/\s+/)
                .map((p) => p[0])
                .filter(Boolean)
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {data.name}
        </Text>
        <View style={styles.row}>
          <Stars value={Number(data.averageRating ?? 0)} size={14} />
          <Text style={styles.meta}>
            {formatRating(data.averageRating)} ({data.reviewCount})
          </Text>
        </View>
        <Text style={styles.address} numberOfLines={1}>
          {data.township?.name ? `${data.township.name} · ` : ""}
          {data.address}
        </Text>
        {data.categoryNames && data.categoryNames.length > 0 ? (
          <Text style={styles.tags} numberOfLines={1}>
            {data.categoryNames.join(" · ")}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.85 },
  thumbWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: colors.bgMuted,
  },
  thumb: { width: "100%", height: "100%" },
  thumbPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgMuted,
  },
  thumbInitials: { ...typography.h3, color: colors.brand },
  body: { flex: 1, gap: 2 },
  name: { ...typography.h3, color: colors.text },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  meta: { ...typography.caption, color: colors.textMuted },
  address: { ...typography.bodySm, color: colors.textMuted },
  tags: { ...typography.caption, color: colors.textMuted },
});
