import Background from "@/components/background/Background";
import VoidSpace from "@/components/lab/VoidSpace";
import { pageMetadata } from "@/lib/metadata";
import { loveLetter } from "../loveLetter";

export const metadata = pageMetadata({
  title: "VOID",
  description: "緑の線でできた立体が回り続ける画面。",
  path: "/lab/void/",
});

export default function VoidPage() {
  return (
    <div className={`fixed inset-0 overflow-hidden bg-black ${loveLetter.className}`}>
      <VoidSpace />
      <Background
        className="absolute inset-0 w-full h-full pointer-events-none"
        color="rgba(0, 180, 200, 0.6)"
        count={100}
      />
    </div>
  );
}
