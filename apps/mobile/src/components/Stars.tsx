import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "../theme";

interface StarsProps {
  value: number;
  size?: number;
  onChange?: (value: number) => void;
}

export function Stars({ value, size = 18, onChange }: StarsProps) {
  const stars = [1, 2, 3, 4, 5];
  const interactive = typeof onChange === "function";

  return (
    <View style={styles.row}>
      {stars.map((n) => {
        const filled = n <= Math.round(value);
        const star = (
          <Text
            key={n}
            style={{ color: filled ? colors.star : colors.border, fontSize: size, lineHeight: size + 2 }}
          >
            {"★"}
          </Text>
        );
        if (interactive) {
          return (
            <Pressable key={n} onPress={() => onChange?.(n)} hitSlop={8} style={styles.tap}>
              {star}
            </Pressable>
          );
        }
        return star;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.xs / 2 },
  tap: { padding: spacing.xs / 2 },
});
