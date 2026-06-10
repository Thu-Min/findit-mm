import { type ReactNode } from "react";
import { ScrollView, StyleSheet, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, spacing } from "../theme";

interface ScreenProps {
  children: ReactNode;
  scrollable?: boolean;
  contentStyle?: ViewStyle;
  edges?: ("top" | "bottom" | "left" | "right")[];
}

export function Screen({ children, scrollable = false, contentStyle, edges }: ScreenProps) {
  const innerStyle = [styles.content, contentStyle];

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {scrollable ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={innerStyle}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, ...innerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
});
