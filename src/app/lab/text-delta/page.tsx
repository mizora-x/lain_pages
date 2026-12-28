import TextDelta from "@/components/lab/TextDelta";
import { pageMetadata } from "@/lib/metadata";
import { loveLetter } from "../loveLetter";

export const metadata = pageMetadata({
  title: "TextDelta",
  description: "2つの文章を比べて、違うところに色をつける。",
  path: "/lab/text-delta/",
});

export default function TextDeltaPage() {
  return (
    <div className={loveLetter.className}>
      <TextDelta />
    </div>
  );
}
