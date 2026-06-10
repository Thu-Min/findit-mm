import { Redirect, Stack } from "expo-router";
import { useAuth } from "@/lib/auth";
import { Loading } from "@/components/StateView";
import { colors } from "@/theme";

export default function AppLayout() {
  const { status } = useAuth();

  if (status === "loading") return <Loading />;
  if (status === "unauthenticated") return <Redirect href="/login" />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "700" },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Find a business" }} />
      <Stack.Screen name="profile" options={{ title: "Profile" }} />
      <Stack.Screen name="business/[id]/index" options={{ title: "Business" }} />
      <Stack.Screen name="business/[id]/review" options={{ title: "Write a review", presentation: "modal" }} />
      <Stack.Screen name="business/[id]/report" options={{ title: "Report business", presentation: "modal" }} />
      <Stack.Screen name="reviews/[id]/report" options={{ title: "Report review", presentation: "modal" }} />
    </Stack>
  );
}
