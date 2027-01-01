import type { AppProps } from "next/app";
import { PagesTransitionBridge } from "@/components/PagesTransitionBridge";
import "../app_styles/typography.css";
import "../components/summit/style.css";
import "../components/summit/chapters.css";
import "../app_styles/transitions.css";

export default function SummitApp({ Component, pageProps }: AppProps) {
  return (
    <PagesTransitionBridge>
      <Component {...pageProps} />
    </PagesTransitionBridge>
  );
}
