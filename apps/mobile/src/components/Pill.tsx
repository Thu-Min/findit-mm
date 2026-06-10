import { Pressable, StyleSheet, Text } from "react-native";
import { colors, radius, spacing, typography } from "../theme";

interface PillProps {
  label: string;
  active?: boolean;
  onPress?: () => void;
}

export function Pill({ label, active, onPress }: PillProps) {
  const Wrapper = onPress ? Pressable : Pressable;
  return (
    <Wrapper
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.pill,
        active ? styles.active : styles.inactive,
        pressed && onPress ? styles.pressed : null,
      ]}
    >
      <Text style={[styles.label, active ? styles.activeLabel : styles.inactiveLabel]}>{label}</Text>
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  active: { backgroundColor: colors.brand, borderColor: colors.brand },
  inactive: { backgroundColor: colors.surface, borderColor: colors.border },
  pressed: { opacity: 0.7 },
  label: { ...typography.bodySm, fontWeight: "500" },
  activeLabel: { color: colors.textInverse },
  inactiveLabel: { color: colors.text },
});
