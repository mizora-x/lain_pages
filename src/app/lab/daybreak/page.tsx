import SwitchPage from "@/components/lab/switches/SwitchPage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Daybreak Switch",
  description: "ガラスのノブを引くと、ドット絵の部屋が夜から朝に変わるスイッチ。",
  path: "/lab/daybreak/",
});

export default function DaybreakPage() {
  return <SwitchPage id="daybreak" />;
}
