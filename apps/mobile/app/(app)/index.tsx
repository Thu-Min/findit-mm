import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { TextField } from "@/components/TextField";
import { Pill } from "@/components/Pill";
import { BusinessCard, type BusinessCardData } from "@/components/BusinessCard";
import { Empty, ErrorView, Loading } from "@/components/StateView";
import { api, ApiError } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

interface Category {
  id: string;
  name: string;
}

interface City {
  id: string;
  name: string;
}

interface Township {
  id: string;
  name: string;
  cityId: string;
}

interface SearchResultItem {
  id: string;
  name: string;
  address: string;
  profilePictureUrl: string | null;
  averageRating: number | string;
  reviewCount: number;
  township?: Township | null;
  businessCategories?: { category: Category }[];
}

interface SearchResponse {
  results: SearchResultItem[];
  total: number;
}

export default function HomeScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [committedQuery, setCommittedQuery] = useState("");
  const [cityId, setCityId] = useState<string | undefined>(undefined);
  const [townshipId, setTownshipId] = useState<string | undefined>(undefined);
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);

  const [cities, setCities] = useState<City[]>([]);
  const [townships, setTownships] = useState<Township[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [cityRows, categoryRows] = await Promise.all([
          api.get<City[]>("/user/cities"),
          api.get<Category[]>("/user/categories"),
        ]);
        setCities(cityRows);
        setCategories(categoryRows);
      } catch {
        // surface via results error if needed; filters will be empty until they load
      }
    })();
  }, []);

  useEffect(() => {
    if (!cityId) {
      setTownships([]);
      setTownshipId(undefined);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const rows = await api.get<Township[]>("/user/townships", { cityId });
        if (!cancelled) setTownships(rows);
      } catch {
        if (!cancelled) setTownships([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cityId]);

  const fetchResults = useCallback(async () => {
    setStatus((s) => (s === "idle" ? "loading" : s));
    setError(null);
    try {
      const data = await api.get<SearchResponse>("/user/search", {
        cityId,
        townshipId,
        categoryId,
        q: committedQuery || undefined,
      });
      setResults(data.results);
      setStatus("success");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load businesses");
      setStatus("error");
    }
  }, [cityId, townshipId, categoryId, committedQuery]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchResults();
    } finally {
      setRefreshing(false);
    }
  }, [fetchResults]);

  const items = useMemo<BusinessCardData[]>(
    () =>
      results.map((r) => ({
        id: r.id,
        name: r.name,
        address: r.address,
        profilePictureUrl: r.profilePictureUrl,
        averageRating: Number(r.averageRating ?? 0),
        reviewCount: r.reviewCount,
        township: r.township ?? null,
        categoryNames: r.businessCategories?.map((bc) => bc.category.name) ?? [],
      })),
    [results],
  );

  return (
    <Screen edges={["bottom"]} contentStyle={styles.zeroPad}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.push("/profile")} hitSlop={10}>
              <Text style={styles.headerLink}>Profile</Text>
            </Pressable>
          ),
        }}
      />
      <View style={styles.searchBar}>
        <TextField
          placeholder="Search by service or business name"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          onSubmitEditing={() => setCommittedQuery(query.trim())}
          autoCapitalize="none"
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <Pill
          label={cityId ? cities.find((c) => c.id === cityId)?.name ?? "City" : "Any city"}
          active={!!cityId}
          onPress={() => cycleSelection(cities, cityId, setCityId)}
        />
        {cityId ? (
          <Pill
            label={
              townshipId
                ? townships.find((t) => t.id === townshipId)?.name ?? "Township"
                : "Any township"
            }
            active={!!townshipId}
            onPress={() => cycleSelection(townships, townshipId, setTownshipId)}
          />
        ) : null}
        <Pill
          label={
            categoryId
              ? categories.find((c) => c.id === categoryId)?.name ?? "Category"
              : "Any category"
          }
          active={!!categoryId}
          onPress={() => cycleSelection(categories, categoryId, setCategoryId)}
        />
        {(cityId || townshipId || categoryId || committedQuery) && (
          <Pill
            label="Clear"
            onPress={() => {
              setCityId(undefined);
              setTownshipId(undefined);
              setCategoryId(undefined);
              setQuery("");
              setCommittedQuery("");
            }}
          />
        )}
      </ScrollView>

      {status === "loading" ? (
        <Loading label="Searching businesses…" />
      ) : status === "error" ? (
        <ErrorView message={error ?? "Unknown error"} onRetry={fetchResults} />
      ) : items.length === 0 ? (
        <Empty
          title="No businesses found"
          description="Try adjusting filters or searching for something else."
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <BusinessCard data={item} onPress={() => router.push(`/business/${item.id}`)} />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />}
        />
      )}
    </Screen>
  );
}

function cycleSelection<T extends { id: string }>(
  options: T[],
  current: string | undefined,
  setter: (next: string | undefined) => void,
): void {
  if (options.length === 0) {
    setter(undefined);
    return;
  }
  if (!current) {
    setter(options[0].id);
    return;
  }
  const idx = options.findIndex((o) => o.id === current);
  const next = options[idx + 1];
  setter(next ? next.id : undefined);
}

const styles = StyleSheet.create({
  zeroPad: { padding: 0, flex: 1 },
  searchBar: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  filterRow: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    flexDirection: "row",
  },
  listContent: { padding: spacing.lg, paddingBottom: spacing.xxl },
  separator: { height: spacing.sm },
  headerLink: { ...typography.label, color: colors.brand, paddingHorizontal: spacing.sm },
});
