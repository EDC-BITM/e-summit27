import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
  },
  async redirects() {
    return [
      {
        source: "/index.html",
        destination: "/",
        permanent: true,
      },
      {
        source: "/pages/speakers.html",
        destination: "/speakers",
        permanent: true,
      },
      {
        source: "/pages/events.html",
        destination: "/events",
        permanent: true,
      },
      {
        source: "/pages/sponsors.html",
        destination: "/sponsors",
        permanent: true,
      },
      {
        source: "/pages/venue.html",
        destination: "/venue",
        permanent: true,
      },
      {
        source: "/pages/contact.html",
        destination: "/contact",
        permanent: true,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
