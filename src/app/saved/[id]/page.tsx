import type { Metadata } from "next";
import { SavedReview } from "@/components/saved-review";

export const metadata: Metadata = { title: "Saved review: Still Here" };

export default async function SavedPage(props: PageProps<"/saved/[id]">) {
  const { id } = await props.params;
  return <SavedReview id={Number(id)} />;
}
