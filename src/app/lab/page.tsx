import { LabRoom } from "@/components/lab/LabRoom";
import { pageMetadata } from "@/lib/metadata";
import "./lab.css";

export const metadata = pageMetadata({
  title: "ラボ",
  description: "mizoraが過去に作ったデザインの置き場。",
  path: "/lab/",
});

export default function LabPage() {
  return <LabRoom />;
}
