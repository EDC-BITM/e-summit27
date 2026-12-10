import { cn } from "@/lib/cn";
import { roles, site } from "@/lib/content";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Reveal } from "@/components/ui/Reveal";
import { Slam } from "@/components/ui/Slam";
import { SplitText } from "@/components/ui/SplitText";
import { Tilt } from "@/components/ui/Tilt";

/** Character select: three ways to attend, each routed to the right place. No prices. */
export function Roles() {
  return (
    <section id="roles" className="relative scroll-mt-24 bg-yellow px-4 py-28 text-ink md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <div className="grid items-end gap-8 md:grid-cols-[1fr_minmax(0,360px)] md:gap-16">
          <div>
            <Reveal>
              <Chip tone="ink">{roles.index}</Chip>
            </Reveal>
            <h2 className="display mt-5 text-[clamp(56px,7.8vw,112px)]">
              <SplitText text={roles.titleTop} className="block" />
              <span className="mt-1 inline-block bg-ink px-3 pt-1 pb-2 text-yellow shadow-[8px_8px_0_0_var(--color-pink)]">
                <SplitText text={roles.titleBottom} delay={0.15} />
              </span>
            </h2>
          </div>
          <Reveal delay={0.1} className="md:pb-3">
            <p className="text-[17px] leading-[1.45] font-semibold md:text-lg">{roles.blurb}</p>
            <Slam
              rotate={-2}
              delay={0.4}
              className="label mt-5 inline-block border-2 border-ink bg-pink px-3 py-2 text-[13px] tracking-[0.14em] shadow-[4px_4px_0_0_var(--color-ink)]"
            >
              {roles.sticker}
            </Slam>
          </Reveal>
        </div>

        <div className="mt-16 grid items-stretch gap-8 lg:grid-cols-3">
          {roles.tiers.map((t, i) => {
            const dark = t.featured;
            return (
              <Reveal key={t.name} delay={i * 0.12} className="h-full">
                <Tilt className="h-full">
                <article
                  className={cn(
                    "relative flex h-full flex-col border-[3px] border-ink",
                    dark ? "bg-ink text-cream shadow-[10px_10px_0_0_var(--color-pink)] lg:-translate-y-3" : "bg-cream text-ink shadow-[8px_8px_0_0_var(--color-ink)]",
                  )}
                >
                  {dark && (
                    <span className="label absolute -top-[16px] right-5 rotate-[4deg] border-2 border-ink bg-pink px-2 py-[3px] text-[10.5px] text-ink">
                      Most picked
                    </span>
                  )}
                  <header className={cn("flex items-start gap-4 border-b-[3px] p-5", dark ? "border-cream/80" : "border-ink")}>
                    <span className={cn("display text-[clamp(64px,5.4vw,84px)] leading-[0.85]", dark ? "text-yellow" : "text-pink-hot")}>
                      {t.n}
                    </span>
                    <div>
                      <span className={cn("label text-[11px]", dark ? "text-yellow" : "text-pink-hot")}>Player {t.n}</span>
                      <h3 className="display mt-1 text-[40px] leading-none">{t.name}</h3>
                      <p className={cn("mt-2 text-[14px]", dark ? "text-cream/70" : "text-ink/70")}>{t.tagline}</p>
                    </div>
                  </header>
                  <dl className={cn("space-y-2.5 border-b-[3px] px-5 py-4", dark ? "border-cream/80" : "border-ink")}>
                    {t.stats.map((s) => (
                      <div key={s.label} className="grid grid-cols-[80px_1fr] items-center gap-3">
                        <dt className="label text-[11px]">{s.label}</dt>
                        <dd className="flex gap-1" aria-label={`${s.value} out of 5`}>
                          {Array.from({ length: 5 }, (_, k) => (
                            <span
                              key={k}
                              className={cn(
                                "h-[12px] flex-1 border-2",
                                dark ? "border-cream/80" : "border-ink",
                                k < s.value && (dark ? "bg-yellow" : "bg-pink"),
                              )}
                            />
                          ))}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <ul className="flex-1 space-y-3 p-5">
                    {t.perks.map((p) => (
                      <li key={p} className="flex gap-3 text-[15px] font-semibold">
                        <span className="text-pink">✦</span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <div className="px-5 pb-5">
                    <Button
                      href={t.href}
                      external={t.external}
                      variant={dark ? "yellow" : "cream"}
                      shadow="pink"
                      className={cn(!dark && "!bg-transparent")}
                    >
                      {t.cta}
                    </Button>
                    <p className={cn("label mt-5 text-[10px]", dark ? "text-cream/60" : "text-ink/60")}>{t.foot}</p>
                  </div>
                </article>
                </Tilt>
              </Reveal>
            );
          })}
        </div>

        <div className="label mt-16 flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-ink pt-5 text-[11px]">
          <span>
            {roles.footnote}{" "}
            <a href={site.contactUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
              {roles.footnoteCta}
            </a>
          </span>
          <span className="tracking-[0.5em]">★★★★★</span>
        </div>
      </div>
    </section>
  );
}
