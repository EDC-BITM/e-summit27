import { finale, site } from "@/lib/content";
import { Button } from "@/components/ui/Button";
import { NightScene } from "@/components/ui/NightScene";
import { Reveal } from "@/components/ui/Reveal";
import { Slam } from "@/components/ui/Slam";
import { SplitText } from "@/components/ui/SplitText";
import { Tape } from "@/components/ui/Tape";

export function Finale() {
  return (
    <section id="register" className="relative scroll-mt-24 pt-10">
      <div className="px-4 md:px-[30px]">
        <div className="relative mx-auto max-w-[1380px]">
          <span className="label absolute -top-[13px] left-5 z-20 flex items-center gap-2 border-2 border-ink bg-cream px-2 py-[3px] text-[10.5px] text-ink">
            <span className="size-[7px] animate-rec rounded-full bg-red" />
            {finale.camera}
          </span>
          <Slam
            rotate={-3}
            delay={0.5}
            className="label absolute -top-[13px] right-5 z-20 border-2 border-ink bg-yellow px-2 py-[3px] text-[10.5px] text-ink"
          >
            {finale.stamp}
          </Slam>

          <div className="relative flex min-h-[600px] items-center justify-center overflow-hidden border-[3px] border-cream shadow-[12px_12px_0_0_var(--color-pink)]">
            <NightScene variant="finale" />
            <Reveal className="relative z-10 flex flex-col items-center px-5 py-20 text-center">
              <span className="label flex items-center gap-2 border-2 border-ink bg-green px-2 py-[3px] text-[11px] text-ink">
                <span className="size-2 animate-rec rounded-full bg-ink" />
                {finale.chip}
              </span>
              <h2 className="display mt-5 text-[clamp(60px,9.4vw,136px)] leading-[0.9]">
                <SplitText text={finale.titleTop} letterClassName="text-cream" className="block" />
                <SplitText text={finale.titleBottom} letterClassName="text-sunset-warm pb-[0.06em]" className="block" delay={0.15} />
              </h2>
              <p className="mt-6 max-w-[520px] text-[17px] font-semibold text-cream">{finale.blurb}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-5">
                <Button href={site.registerUrl} external>
                  {finale.primary}
                </Button>
                <Button href="#events" variant="cream">
                  {finale.secondary}
                </Button>
              </div>
            </Reveal>

            <Slam
              rotate={-10}
              delay={0.7}
              className="absolute right-6 bottom-6 z-10 hidden size-[104px] flex-col items-center justify-center rounded-full border-[3px] border-ink bg-pink text-ink shadow-[5px_5px_0_0_var(--color-ink)] md:flex"
            >
              <span className="display text-[38px] leading-none">{finale.badgeTop}</span>
              <span className="label text-[10px]">{finale.badgeBottom}</span>
            </Slam>
          </div>
        </div>
      </div>

      <Tape items={finale.tape} rotate={2} duration={28} className="mt-6" />
    </section>
  );
}
