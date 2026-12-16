import { WhenReady } from "@/components/AppShell";
import { TodayView } from "@/components/today/TodayView";

export default function TodayPage() {
  return (
    <WhenReady>
      <TodayView />
    </WhenReady>
  );
}
