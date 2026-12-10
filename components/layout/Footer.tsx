import { footer, site } from "@/lib/content";
import { Instagram, LinkedIn, XLogo, YouTube } from "@/components/ui/Icons";
import { Logo } from "./Logo";

const socials = [
  { label: "Instagram", icon: Instagram },
  { label: "LinkedIn", icon: LinkedIn },
  { label: "X / Twitter", icon: XLogo },
  { label: "YouTube", icon: YouTube },
];

export function Footer() {
  return (
    <footer className="border-t-2 border-cream/80 px-4 pt-20 pb-8 md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <div className="grid gap-12 px-1 md:grid-cols-[1.3fr_1fr_1fr_1fr] md:px-8">
          <div>
            <Logo />
            <p className="mt-5 max-w-[320px] text-[15px] leading-[1.5] text-cream/75">{footer.blurb}</p>
            <div className="mt-6 flex gap-3">
              {socials.map(({ label, icon: Icon }) => (
                <a
                  key={label}
                  // TODO(confirm): official social links.
                  href="#"
                  aria-label={label}
                  className="grid size-9 place-items-center rounded-full border-2 border-cream/30 text-cream transition-colors hover:border-yellow hover:bg-yellow hover:text-ink"
                >
                  <Icon />
                </a>
              ))}
            </div>
          </div>
          {footer.columns.map((col) => (
            <div key={col.title}>
              <h4 className="font-mono text-[13px] font-extrabold text-pink">{col.title}</h4>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href}
                      {...(l.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                      className="text-[15.5px] text-cream/85 transition-colors hover:text-yellow"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="display mt-16 overflow-hidden px-1 text-center text-[clamp(80px,19.5vw,290px)] leading-[0.86] select-none md:px-8" aria-hidden="true">
          <span className="text-sunset-warm block">{site.name}</span>
        </div>

        <div className="mt-8 flex flex-wrap justify-between gap-3 border-t-2 border-cream/15 px-1 pt-5 font-mono text-[11.5px] text-cream/60 md:px-8">
          <span>{footer.legal}</span>
          <span>{footer.note}</span>
        </div>
      </div>
    </footer>
  );
}
