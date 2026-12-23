import type { Metadata } from "next";
import { AboutPageView } from "@/components/AboutPageView";

export const metadata: Metadata = {
  title: "About GoodTurn — Campus help, powered by people nearby",
  description:
    "Learn how GoodTurn connects verified university students for quick everyday favors backed by campus email verification and a 4-digit handoff PIN.",
};

export default function AboutPage() {
  return <AboutPageView />;
}
