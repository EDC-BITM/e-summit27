import { cn } from "@/lib/cn";
import { speakers } from "@/lib/content";
import { Settle } from "@/components/ui/Settle";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Stars } from "@/components/ui/Stars";

const statusTone = {
  pink: "bg-pink text-ink",
  yellow: "bg-yellow text-ink",
  green: "bg-green text-ink",
} as const;

export function Speakers() {
  return (
    <section id="speakers" className="relative scroll-mt-24 px-4 py-28 md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <SectionHeading index={speakers.index} top={speakers.titleTop} bottom={speakers.titleBottom} blurb={speakers.blurb} />

        <Settle className="mt-14">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse border-[3px] border-cream text-left">
              <thead>
                <tr className="label bg-yellow text-[11px] text-ink">
                  <th className="w-[100px] px-5 py-4 font-extrabold">Rank</th>
                  <th className="px-5 py-4 font-extrabold">Speaker</th>
                  <th className="px-5 py-4 font-extrabold">Organisation</th>
                  <th className="px-5 py-4 font-extrabold">Hype</th>
                  <th className="px-5 py-4 font-extrabold">Track</th>
                  <th className="px-5 py-4 font-extrabold">Session</th>
                </tr>
              </thead>
              <tbody>
                {speakers.rows.map((s, i) => {
                  const first = i === 0;
                  return (
                    <tr
                      key={s.name}
                      className={cn(
                        "border-t-[3px] border-cream transition-[transform,background-color] duration-200 hover:translate-x-[10px]",
                        first ? "bg-pink text-ink" : "hover:bg-cream/[0.04]",
                      )}
                    >
                      <td className={cn("display px-5 py-3 text-[48px] leading-none", first ? "text-ink" : "text-yellow")}>
                        0{i + 1}
                      </td>
                      <td className="px-5 py-3">
                        <span className={cn("display block text-[30px] leading-none", first ? "text-ink" : "text-cream")}>
                          {s.name}
                        </span>
                        <span className={cn("label mt-1 block text-[10px]", first ? "text-ink/70" : "text-pink")}>{s.aka}</span>
                      </td>
                      <td className={cn("label px-5 py-3 text-[11px]", first ? "text-ink" : "text-cream/80")}>{s.org}</td>
                      <td className={cn("px-5 py-3 text-[18px]", first ? "text-ink" : "text-yellow")}>
                        <Stars value={s.hype} />
                      </td>
                      <td className={cn("display px-5 py-3 text-[32px] leading-none", first ? "text-ink" : "text-green")}>
                        {s.track}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "label inline-block px-2 py-[3px] text-[10.5px]",
                            first ? "bg-ink text-cream" : statusTone[s.status.tone],
                          )}
                        >
                          {s.status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="label mt-7 flex items-center gap-3 text-[11px] text-cream/85">
            <span className="size-2 rounded-full bg-pink" />
            {speakers.footnote}
          </p>
        </Settle>
      </div>
    </section>
  );
}
