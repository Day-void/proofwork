import Image from "next/image";
import Link from "next/link";

type BrandLogoProps = {
  href?: string;
  theme?: "light" | "dark" | "auto";
  compact?: boolean;
  className?: string;
};

export function BrandLogo({ href = "/", theme = "auto", compact = false, className = "" }: BrandLogoProps) {
  const lightLogo = (
    <span className="flex items-center gap-2.5">
      <Image src="/icons/proofwork-mark.svg" alt="" width={34} height={34} className="size-8 shrink-0" />
      <span className="font-serif text-[1.35rem] font-medium tracking-[-0.04em] text-navy-950">
        Proof<span className="text-accent-600">Work</span>
      </span>
    </span>
  );
  const darkLogo = (
    <Image
      src="/icons/proofwork-navbar.svg"
      alt="ProofWork"
      width={compact ? 150 : 210}
      height={compact ? 30 : 42}
      className={compact ? "h-auto w-[150px]" : "h-auto w-[210px]"}
    />
  );
  const content = theme === "auto"
    ? <><span className="brand-logo-auto-light">{lightLogo}</span><span className="brand-logo-auto-dark">{darkLogo}</span></>
    : theme === "dark" ? darkLogo : lightLogo;

  return (
    <Link
      href={href}
      className={`inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${className}`}
      aria-label="ProofWork home"
    >
      {content}
    </Link>
  );
}
