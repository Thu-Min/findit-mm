import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Stars } from "@/components/Stars";
import { ReviewCard, type ReviewCardData } from "@/components/ReviewCard";
import { Empty, ErrorView, Loading } from "@/components/StateView";
import { PrimaryButton } from "@/components/PrimaryButton";
import { api, ApiError } from "@/lib/api";
import { formatRating, formatPlural } from "@/lib/format";
import { colors, radius, spacing, typography } from "@/theme";

interface DetailResponse {
  business: {
    id: string;
    name: string;
    description: string | null;
    email: string | null;
    phone: string | null;
    address: string;
    profilePictureUrl: string | null;
    isVerified: boolean;
    averageRating: number | string;
    reviewCount: number;
    status: "ACTIVE" | "SUSPENDED" | "REMOVED";
    township?: { id: string; name: string; city?: { id: string; name: string } | null } | null;
    businessCategories?: { category: { id: string; name: string } }[];
    businessServices?: { service: { id: string; name: string } }[];
  };
  recentReviews: ReviewCardData[];
}

export default function BusinessDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [data, setData] = useState<DetailResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const result = await api.get<DetailResponse>(`/user/businesses/${id}/detail`);
      setData(result);
      setStatus("success");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load business");
      setStatus("error");
    }
  }, [id]);

  useEffect(() => {
    setStatus("loading");
    setError(null);
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const categoryNames = useMemo(
    () => data?.business.businessCategories?.map((bc) => bc.category.name) ?? [],
    [data],
  );
  const services = useMemo(
    () => data?.business.businessServices?.map((bs) => bs.service) ?? [],
    [data],
  );

  if (status === "loading") {
    return (
      <Screen>
        <Stack.Screen options={{ title: "Business" }} />
        <Loading />
      </Screen>
    );
  }

  if (status === "error" || !data) {
    return (
      <Screen>
        <Stack.Screen options={{ title: "Business" }} />
        <ErrorView message={error ?? "Unknown error"} onRetry={load} />
      </Screen>
    );
  }

  const b = data.business;
  const ratingNumber = Number(b.averageRating ?? 0);

  return (
    <Screen edges={["bottom"]} contentStyle={styles.zeroPad}>
      <Stack.Screen
        options={{
          title: b.name,
          headerRight: () => (
            <Pressable onPress={() => router.push(`/business/${b.id}/report`)} hitSlop={10}>
              <Text style={styles.headerLink}>Report</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />}
      >
        {b.profilePictureUrl ? (
          <Image source={{ uri: b.profilePictureUrl }} style={styles.hero} />
        ) : (
          <View style={[styles.hero, styles.heroPlaceholder]}>
            <Text style={styles.heroInitials}>{b.name.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>{b.name}</Text>
            {b.isVerified ? <Text style={styles.verified}>✓ Verified</Text> : null}
          </View>
          <View style={styles.ratingRow}>
            <Stars value={ratingNumber} size={16} />
            <Text style={styles.ratingText}>
              {formatRating(ratingNumber)} · {formatPlural(b.reviewCount, "review")}
            </Text>
          </View>
          <Text style={styles.address}>
            {b.township?.name ? `${b.township.name}${b.township.city ? `, ${b.township.city.name}` : ""} · ` : ""}
            {b.address}
          </Text>
          {categoryNames.length > 0 ? (
            <Text style={styles.categories}>{categoryNames.join(" · ")}</Text>
          ) : null}
        </View>

        {b.description ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.body}>{b.description}</Text>
          </View>
        ) : null}

        {(b.phone || b.email) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Contact</Text>
            {b.phone ? (
              <Pressable onPress={() => Linking.openURL(`tel:${b.phone}`)}>
                <Text style={styles.contactLink}>{b.phone}</Text>
              </Pressable>
            ) : null}
            {b.email ? (
              <Pressable onPress={() => Linking.openURL(`mailto:${b.email}`)}>
                <Text style={styles.contactLink}>{b.email}</Text>
              </Pressable>
            ) : null}
          </View>
        )}

        {services.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Services</Text>
            <View style={styles.serviceWrap}>
              {services.map((s) => (
                <View key={s.id} style={styles.serviceTag}>
                  <Text style={styles.serviceText}>{s.name}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Reviews</Text>
            <PrimaryButton
              label="Write review"
              onPress={() => router.push(`/business/${b.id}/review`)}
              variant="ghost"
              style={styles.writeBtn}
            />
          </View>
          {data.recentReviews.length === 0 ? (
            <Empty title="No reviews yet" description="Be the first to share your experience." />
          ) : (
            <View style={styles.reviewList}>
              {data.recentReviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  data={review}
                  onReport={() => router.push(`/reviews/${review.id}/report`)}
                />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  zeroPad: { padding: 0, flex: 1 },
  scroll: { paddingBottom: spacing.xxl },
  hero: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.bgMuted },
  heroPlaceholder: { alignItems: "center", justifyContent: "center" },
  heroInitials: { fontSize: 64, color: colors.brand, fontWeight: "700" },
  section: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  titleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  title: { ...typography.h1, color: colors.text, flexShrink: 1 },
  verified: {
    ...typography.caption,
    color: colors.success,
    backgroundColor: "#dcfce7",
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
    fontWeight: "600",
  },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  ratingText: { ...typography.bodySm, color: colors.textMuted },
  address: { ...typography.bodySm, color: colors.textMuted },
  categories: { ...typography.caption, color: colors.textMuted },
  sectionTitle: { ...typography.h3, color: colors.text },
  body: { ...typography.body, color: colors.text, lineHeight: 22 },
  contactLink: { ...typography.body, color: colors.brand, fontWeight: "600" },
  serviceWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  serviceTag: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.bgMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  serviceText: { ...typography.bodySm, color: colors.text },
  reviewsHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  writeBtn: { paddingHorizontal: spacing.sm, minHeight: 36 },
  reviewList: { gap: spacing.sm },
  headerLink: { ...typography.label, color: colors.danger, paddingHorizontal: spacing.sm },
});
