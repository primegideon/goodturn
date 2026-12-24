import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/LegalDocumentPage";

export const metadata: Metadata = {
  title: "Terms and Conditions — GoodTurn",
  description:
    "Read GoodTurn's Terms and Conditions covering campus favors, 16+ eligibility, Safety PIN handoffs, and safe community conduct.",
};

export default function TermsPage() {
  return <LegalDocumentPage docKey="terms" />;
}
