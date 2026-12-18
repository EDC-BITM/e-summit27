import { LightTunnel } from "@/components/ui/LightTunnel";

/** The site-wide tunnel. Every page renders this, so tune the look here. */
export function TunnelBackground() {
  return (
    <LightTunnel
      cableColor="#2f091e"
      pulseColor="#500832"
      cableCount={56}
      pulseDensity={0.5}
      flowDirection="inward"
      mouseInteraction
      clickSurge
      dpr={1}
    />
  );
}
