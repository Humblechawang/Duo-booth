import type { Metadata } from "next";
import { LandingHero } from "@/components/booth/LandingHero";

export const metadata: Metadata = {
  title: "Online Photo Booth for Couples and Friends",
  description:
    "Start a free online photo booth with a partner or friend. Talk live, choose your photo layout, add frames, stickers and handwriting, then download your keepsake.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return <LandingHero />;
}
