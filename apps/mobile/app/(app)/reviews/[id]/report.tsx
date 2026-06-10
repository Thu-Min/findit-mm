import { useLocalSearchParams, useRouter } from "expo-router";
import { ReportForm } from "@/components/ReportForm";

export default function ReportReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <ReportForm
      endpoint={`/user/reviews/${id}/report`}
      targetLabel="review"
      onDone={() => router.back()}
    />
  );
}
