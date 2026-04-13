import { Text, View } from "react-native";

export default function Home() {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <Text style={{ fontSize: 24, fontWeight: "bold" }}>FindIt MM</Text>
      <Text>Discover trusted local services</Text>
    </View>
  );
}
