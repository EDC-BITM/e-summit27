import { Html, Head, Main, NextScript } from "next/document";
import Script from "next/script";
import { CURVED_WIPE_PREPAINT_SCRIPT } from "@/lib/curved-wipe";

export default function Document() {
  return (
    <Html lang="en-IN" data-scroll-behavior="smooth">
      <Head>
        <link rel="icon" href="/summit/mark.svg" />
        <link rel="preload" href="/fonts/ClashDisplay-Variable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: CURVED_WIPE_PREPAINT_SCRIPT }} />
        <Script src="/summit/entry.js" strategy="beforeInteractive" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
