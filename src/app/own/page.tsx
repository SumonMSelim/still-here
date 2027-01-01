import type { Metadata } from "next";
import { Importer } from "@/components/importer";

export const metadata: Metadata = { title: "Add your own files: Still Here" };

export default function OwnPage() {
  return <Importer />;
}
