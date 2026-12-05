import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronRight, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeSelector } from "@/components/shared/theme-selector";
import { DismissibleDetails } from "@/components/shared/dismissible-details";
import styles from "./site-header.module.css";

const exploreLinks = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#for-learners", label: "For learners" },
  { href: "#for-employers", label: "For employers" },
  { href: "#for-assessors", label: "For assessors" },
];

export function SiteHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <BrandLogo theme="auto" className={styles.logo} />

        <nav aria-label="Main navigation" className={styles.desktopNav}>
          <a href="#for-learners" className={styles.navLink}>
            For learners
          </a>
          <a href="#for-employers" className={styles.navLink}>
            For employers
          </a>
          <DismissibleDetails className={styles.explore}>
            <summary className={styles.exploreSummary}>
              Explore <ChevronDown size={16} aria-hidden="true" />
            </summary>
            <div className={styles.explorePanel}>
              {exploreLinks.map(({ href, label }) => (
                <a key={href} href={href}>
                  {label} <ChevronRight size={14} aria-hidden="true" />
                </a>
              ))}
            </div>
          </DismissibleDetails>
        </nav>

        <div className={styles.actions}>
          <ThemeSelector className={styles.appearance} />
          <Link href="/login" className={styles.login}>Log in</Link>
          <Button asChild className={styles.getStarted}>
            <Link href="/register">Get started <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </Button>

          <DismissibleDetails className={styles.mobileMenu}>
            <summary aria-label="Open navigation menu" className={styles.mobileTrigger}>
              <Menu size={21} aria-hidden="true" />
            </summary>
            <nav aria-label="Mobile navigation" className={styles.mobilePanel}>
              <a href="#how-it-works">How it works <ChevronRight size={15} aria-hidden="true" /></a>
              <a href="#for-learners">For learners <ChevronRight size={15} aria-hidden="true" /></a>
              <a href="#for-employers">For employers <ChevronRight size={15} aria-hidden="true" /></a>
              <a href="#for-assessors">For assessors <ChevronRight size={15} aria-hidden="true" /></a>
              <Link href="/login">Log in <ChevronRight size={15} aria-hidden="true" /></Link>
              <Button asChild className={`${styles.getStarted} ${styles.mobileCta}`}>
                <Link href="/register">Get started <ArrowUpRight size={16} aria-hidden="true" /></Link>
              </Button>
            </nav>
          </DismissibleDetails>
        </div>
      </div>
    </header>
  );
}
