import type { AppProps } from "next/app";
import "../components/summit/style.css";
import "../components/summit/chapters.css";

export default function SummitApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
