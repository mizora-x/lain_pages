import SwitchPage from "@/components/lab/switches/SwitchPage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Thaw Switch",
  description: "ガラスのノブを引くと、ドット絵の雪景色が冬から春に変わるスイッチ。",
  path: "/lab/thaw/",
});

export default function ThawPage() {
  return <SwitchPage id="thaw" />;
}
