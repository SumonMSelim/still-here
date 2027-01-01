import type { Metadata } from "next";
import { PlaySam } from "@/components/play-sam";

export const metadata: Metadata = { title: "Play as Sam: Still Here" };

export default function PlayPage() {
  return <PlaySam />;
}
