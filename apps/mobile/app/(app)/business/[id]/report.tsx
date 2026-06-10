import { useLocalSearchParams, useRouter } from "expo-router";
import { ReportForm } from "@/components/ReportForm";

export default function ReportBusinessScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <ReportForm
      endpoint={`/user/businesses/${id}/report`}
      targetLabel="business"
      onDone={() => router.back()}
    />
  );
}
