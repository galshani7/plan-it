import { WhenReady } from "@/components/AppShell";
import { InboxView } from "@/components/inbox/InboxView";

export default function InboxPage() {
  return (
    <WhenReady>
      <InboxView />
    </WhenReady>
  );
}
