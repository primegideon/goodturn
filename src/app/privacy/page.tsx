import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/LegalDocumentPage";

export const metadata: Metadata = {
  title: "Privacy Policy — GoodTurn",
  description:
    "Read how GoodTurn collects, uses, and protects student account details, campus requests, Safety PINs, and temporary chats.",
};

export default function PrivacyPage() {
  return <LegalDocumentPage docKey="privacy" />;
}
