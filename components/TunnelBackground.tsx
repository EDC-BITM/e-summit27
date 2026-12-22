import { LightTunnel } from "@/components/ui/LightTunnel";

/** The home page tunnel. Tune the look here. */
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
