import { WhenReady } from "@/components/AppShell";
import { ConnectionsView } from "@/components/connections/ConnectionsView";

export const metadata = { title: "Connections · Plan It" };

export default function ConnectionsPage() {
  return (
    <WhenReady>
      <ConnectionsView />
    </WhenReady>
  );
}
