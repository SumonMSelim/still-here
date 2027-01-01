import type { Metadata } from "next";
import { Account } from "@/components/account";

export const metadata: Metadata = { title: "Sign in: Still Here" };

export default function AccountPage() {
  return <Account />;
}
