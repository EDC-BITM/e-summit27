import { CampusMap } from "@/components/campus/CampusMap";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Settle } from "@/components/ui/Settle";
import { campusMap } from "@/lib/content";

export function CampusMapSection() {
  return (
    <section id="map" className="relative scroll-mt-24 border-t-2 border-cream/80 px-4 py-28 md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <SectionHeading index={campusMap.index} top={campusMap.titleTop} bottom={campusMap.titleBottom} blurb={campusMap.blurb} />
        <Settle>
          <CampusMap />
        </Settle>
      </div>
    </section>
  );
}
