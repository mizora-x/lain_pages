import { LinuxDesktop } from "@/components/desktop/LinuxDesktop";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "mizora — Wired Desktop",
  description: "mizoraの個人サイト。プロフィール、読書記録、写真日記。",
  path: "/",
});

export default function HomePage() {
  return <LinuxDesktop />;
}
