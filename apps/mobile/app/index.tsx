import { Redirect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { colors, spacing, typography } from "@/theme";

export default function Index() {
  const { status } = useAuth();

  if (status === "loading") {
    return (
      <View style={styles.splash}>
        <Text style={styles.title}>FindIt MM</Text>
        <Text style={styles.subtitle}>Discover trusted local services</Text>
      </View>
    );
  }

  if (status === "authenticated") {
    return <Redirect href="/(app)" />;
  }

  return <Redirect href="/login" />;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
    gap: spacing.sm,
  },
  title: { ...typography.h1, color: colors.brand },
  subtitle: { ...typography.bodySm, color: colors.textMuted },
});
