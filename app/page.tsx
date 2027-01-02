import { SummitHome } from "@/components/summit/SummitHome";
import "@/components/summit/style.css";
import "@/components/summit/chapters.css";

export const metadata = {
  description: "Join EDC at BIT Mesra, Ranchi, 5–7 March 2027 for The Economy of Ideas. Explore events, speakers and registration.",
  icons: { icon: "/summit/mark.svg" },
};

export const viewport = { themeColor: "#070609", viewportFit: "cover" };

export default function HomePage() {
  return <SummitHome />;
}
