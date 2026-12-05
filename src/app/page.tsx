import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BriefcaseBusiness,
  Check,
  ChartNoAxesColumnIncreasing,
  CircleDot,
  CirclePlay,
  ClipboardCheck,
  Eye,
  FileCheck2,
  GraduationCap,
  Layers3,
  Sparkles,
  ShieldCheck,
  Target,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";
import heroStyles from "./home-hero.module.css";

const steps = [
  { icon: Layers3, title: "Show real work", text: "Create a project and explain the decisions and process behind it.", status: "Available now" },
  { icon: Target, title: "Take a role-based challenge", text: "Add a consistent task designed around the skills your chosen role requires.", status: "Planned" },
  { icon: ClipboardCheck, title: "Get an independent review", text: "A role-specific rubric connects each assessment to the evidence behind it.", status: "Planned" },
];

const competencies = ["Technical execution", "Problem solving", "Communication", "Accessibility", "Quality and reliability", "Role-specific practice"];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-surface-50 text-navy-950">
      <SiteHeader />

      <section className={heroStyles.hero}>
        <div className={heroStyles.heroTop}>
          <div className={heroStyles.copy}>
            <p className={heroStyles.eyebrow}>Verify <span aria-hidden="true">·</span> Develop <span aria-hidden="true">·</span> Get hired</p>
            <h1 className={heroStyles.title}>Skills deserve<br />more than <em>claims.</em></h1>
            <p className={heroStyles.description}>A professional platform where demonstrated ability becomes recognised opportunity.</p>
            <div className={heroStyles.actions}>
              <Button asChild size="lg" className={heroStyles.primaryAction}>
                <Link href="/register">Start your journey <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className={heroStyles.secondaryAction}>
                <a href="#how-it-works"><CirclePlay size={18} aria-hidden="true" /> How it works</a>
              </Button>
            </div>
            <div className={heroStyles.proofPoints} role="group" aria-label="What ProofWork helps you do">
              <div><ShieldCheck aria-hidden="true" /><span>Trusted<br />verification</span></div>
              <div><BriefcaseBusiness aria-hidden="true" /><span>Real<br />opportunities</span></div>
              <div><ChartNoAxesColumnIncreasing aria-hidden="true" /><span>Career<br />growth</span></div>
            </div>
          </div>

          <div className={heroStyles.media}>
            <Image
              src="/images/hero2.jpeg"
              alt="Learner working on a software project at a laptop in a calm, sunlit workspace."
              fill
              priority
              sizes="(min-width: 1024px) 55vw, 100vw"
              className={heroStyles.mediaImage}
            />
            <div aria-hidden="true" className={heroStyles.mediaShade} />
            <div className={`${heroStyles.signal} ${heroStyles.skillSignal}`}>
              <span className={heroStyles.signalIcon}><BadgeCheck aria-hidden="true" /></span>
              <span><strong>Skill verified</strong><small>Frontend development</small></span>
            </div>
            <div className={`${heroStyles.signal} ${heroStyles.jobSignal}`}>
              <BriefcaseBusiness aria-hidden="true" />
              <span><strong>Job matched</strong><small>Senior frontend developer</small></span>
              <ArrowUpRight aria-hidden="true" />
            </div>
            <div className={`${heroStyles.signal} ${heroStyles.growthSignal}`}>
              <ChartNoAxesColumnIncreasing aria-hidden="true" />
              <span><strong>Grow your career</strong><small>Build. Verify. Advance.</small></span>
            </div>
          </div>
        </div>

        <div className={heroStyles.audience} role="group" aria-label="Built for learners and employers">
          <div className={heroStyles.audienceIntro}>
            <p>Built for <em>everyone</em></p>
            <span>Whether you’re building your skills or hiring great talent, ProofWork bridges the gap.</span>
          </div>
          <div className={heroStyles.audienceCard}>
            <GraduationCap aria-hidden="true" />
            <span><strong>For learners</strong><small>Showcase your skills, earn credentials and find opportunities.</small></span>
          </div>
          <div className={heroStyles.audienceCard}>
            <BriefcaseBusiness aria-hidden="true" />
            <span><strong>For employers</strong><small>Discover verified talent and build stronger teams.</small></span>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 px-5 py-14 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-3xl text-center"><div className="text-xs font-semibold uppercase tracking-[.18em] text-accent-800">A clearer path to proof</div><h2 className="mt-3 text-balance text-[2rem] font-medium leading-tight tracking-[-.04em] sm:text-[2.25rem]">Build from real work. Add a consistent test.</h2><p className="mt-4 text-base leading-7 text-surface-600">A portfolio shows how you work in context. A role-based task can make the skills easier to compare. A human review should explain what the evidence supports.</p></div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">{steps.map(({ icon: Icon, title, text, status }, index) => <article key={title} className="rounded-2xl border border-surface-200 bg-white p-5 shadow-subtle transition duration-200 hover:-translate-y-0.5 hover:border-accent-200 hover:shadow-elevated sm:p-6"><div className="flex items-center justify-between"><span className="grid size-11 place-items-center rounded-xl bg-accent-50 text-accent-800"><Icon size={21} /></span><span className="font-mono text-xs text-surface-500">0{index + 1}</span></div><div className={`mt-5 inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${status === "Available now" ? "bg-accent-50 text-accent-800" : "bg-surface-100 text-surface-600"}`}>{status}</div><h3 className="mt-3 text-lg font-semibold tracking-tight">{title}</h3><p className="mt-2 text-sm leading-6 text-surface-600">{text}</p></article>)}</div>
        </div>
      </section>

      <section id="for-learners" className="scroll-mt-20 border-y border-surface-200 bg-surface-50 px-5 py-14 sm:px-8 sm:py-16">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.85fr_1.15fr] lg:items-center">
          <div><div className="text-xs font-semibold uppercase tracking-[.18em] text-accent-800">For learners</div><h2 className="mt-3 text-[2rem] font-medium leading-tight tracking-[-.04em] sm:text-[2.25rem]">Show the work behind your skills.</h2><p className="mt-4 text-base leading-7 text-surface-600">Start with projects you have already made. Describe your choices, add evidence links, and keep each submitted version intact.</p><Button asChild className="mt-6 bg-navy-900 text-white hover:bg-navy-800"><Link href="/register">Start your portfolio <ArrowRight className="ml-2 size-4" /></Link></Button></div>
          <div className="grid gap-3 sm:grid-cols-2">{[{ icon: FileCheck2, title: "Evidence stays connected", text: "Attach demos and repositories to the project they support." }, { icon: Eye, title: "Private by default", text: "Projects stay in your workspace until you choose to share a verified result." }, { icon: Layers3, title: "Keep your versions", text: "Submitted work stays as a record while revisions can become a new version." }, { icon: Sparkles, title: "Know what comes next", text: "The next step is a role-aligned challenge and an independent assessor review." }].map(({ icon: Icon, title, text }) => <article key={title} className="rounded-xl border border-surface-200 bg-white p-4 transition duration-200 hover:-translate-y-0.5 hover:border-accent-200 hover:shadow-subtle sm:p-5"><span className="grid size-9 place-items-center rounded-lg bg-accent-50 text-accent-800"><Icon size={18} /></span><h3 className="mt-3 text-sm font-semibold">{title}</h3><p className="mt-1.5 text-xs leading-5 text-surface-600">{text}</p></article>)}</div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_.9fr] lg:items-center">
          <div><div className="text-xs font-semibold uppercase tracking-[.18em] text-accent-800">Role-specific, not one-size-fits-all</div><h2 className="mt-3 text-[2rem] font-medium leading-tight tracking-[-.04em] sm:text-[2.25rem]">A useful review looks at more than one skill.</h2><p className="mt-4 max-w-xl text-base leading-7 text-surface-600">The assessment model is being designed around role-relevant competencies. A future report should show the evidence and reasoning behind each rating, not just a single unexplained score.</p><div className="mt-5 inline-flex items-center gap-2 rounded-full bg-surface-100 px-3 py-1.5 text-xs font-semibold text-navy-800"><BadgeCheck size={15} /> Assessment framework in development</div></div>
          <div className="rounded-2xl border border-surface-200 bg-white p-6 shadow-subtle sm:p-7"><div className="flex items-center justify-between gap-4"><div><div className="text-[10px] font-semibold uppercase tracking-[.16em] text-surface-500">Example role lens</div><h3 className="mt-1 text-lg font-semibold">Frontend development</h3></div><span className="grid size-10 place-items-center rounded-xl bg-accent-50 text-accent-800"><Target size={20} /></span></div><ul className="mt-5 grid gap-2 sm:grid-cols-2">{competencies.map((item) => <li key={item} className="flex items-center gap-2 rounded-lg bg-surface-50 px-3 py-2.5 text-sm text-navy-800"><Check size={15} className="shrink-0 text-accent-700" /> {item}</li>)}</ul><p className="mt-4 text-xs leading-5 text-surface-500">Example competencies only. The rubric and scoring standards still need to be defined and reviewed.</p></div>
        </div>
      </section>

      <section id="for-employers" className="scroll-mt-20 bg-navy-950 px-5 py-16 text-white sm:px-8 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[1fr_auto] lg:items-center"><div className="max-w-2xl"><div className="text-xs font-semibold uppercase tracking-[.18em] text-accent-300">For employers</div><h2 className="mt-3 text-[2rem] font-medium leading-tight tracking-[-.04em] sm:text-[2.25rem]">See what a candidate can do—and why.</h2><p className="mt-4 text-base leading-7 text-white/70">ProofWork is planning learner-controlled profiles, evidence-linked competency ratings, and role-based assessments to make skills easier to understand.</p><div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-accent-200"><CircleDot size={14} /> Employer discovery is planned, not live</div></div><div className="mx-auto w-full max-w-[620px] lg:w-[620px]"><Image src="/images/employer-evidence-preview.svg" alt="Illustrative employer view showing learner-shared project evidence, self-declared skills, and independent human review; no real candidate data or scores are shown." width={1040} height={680} sizes="(min-width: 1024px) 620px, 100vw" className="h-auto w-full rounded-2xl" /></div></div>
      </section>

      <section id="for-assessors" className="scroll-mt-20 border-b border-surface-200 bg-white px-5 py-14 sm:px-8 sm:py-16"><div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_auto] lg:items-center"><div className="max-w-2xl"><div className="text-xs font-semibold uppercase tracking-[.18em] text-accent-800">For assessors</div><h2 className="mt-3 text-[2rem] font-medium leading-tight tracking-[-.04em] sm:text-[2.25rem]">Help make practical skills visible.</h2><p className="mt-3 text-base leading-7 text-surface-600">ProofWork’s review model is being built around clear criteria, evidence, independent judgment, and useful feedback.</p></div><Button asChild variant="outline" className="h-11 justify-self-start border-navy-200 px-5 text-navy-900 hover:bg-navy-50 lg:justify-self-end"><Link href="/assessor">Explore assessor workspace <ArrowUpRight className="ml-2 size-4" /></Link></Button></div></section>

      <section className="bg-accent-50 px-5 py-8 sm:px-8 sm:py-9"><div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-xs font-semibold uppercase tracking-[.16em] text-accent-800">Start with your work</div><h2 className="mt-1 text-xl font-semibold tracking-[-.03em] sm:text-2xl">Build a portfolio that can grow into proof.</h2></div><Button asChild className="h-11 bg-accent-400 px-5 font-semibold text-navy-950 hover:bg-accent-300"><Link href="/register">Create your portfolio <ArrowRight className="ml-2 size-4" /></Link></Button></div></section>

      <footer className="relative overflow-hidden bg-navy-950 px-5 text-white sm:px-8">
        <div aria-hidden="true" className="absolute inset-0" style={{ backgroundImage: "linear-gradient(135deg, rgba(118,86,184,.10), transparent 44%)" }} />
        <div className="relative mx-auto max-w-7xl">
          <div className="grid gap-x-8 gap-y-6 py-7 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.25fr] lg:gap-8 lg:py-8">
            <div className="max-w-xs"><BrandLogo theme="dark" /><p className="mt-3 text-sm leading-5 text-white/60">Trusted proof of what you can do, grounded in real work.</p></div>
            <nav aria-label="Explore ProofWork"><h2 className="text-sm font-semibold">Explore</h2><ul className="mt-3 space-y-2 text-sm text-white/60"><li><a className="transition hover:text-white" href="#how-it-works">How it works</a></li><li><a className="transition hover:text-white" href="#for-learners">For learners</a></li><li><a className="transition hover:text-white" href="#for-employers">For employers</a></li></ul></nav>
            <nav aria-label="Your account"><h2 className="text-sm font-semibold">Your account</h2><ul className="mt-3 space-y-2 text-sm text-white/60"><li><Link className="whitespace-nowrap transition hover:text-white" href="/login">Log in</Link></li><li><Link className="whitespace-nowrap transition hover:text-white" href="/register">Create your portfolio</Link></li><li><Link className="whitespace-nowrap transition hover:text-white" href="/forgot-password">Reset your password</Link></li></ul></nav>
            <div><h2 className="text-sm font-semibold">Assessors</h2><Link className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent-200 transition hover:text-white" href="/assessor">Explore assessor workspace <ArrowUpRight size={15} /></Link></div>
          </div>
          <div className="flex flex-col gap-2 border-t border-white/10 py-3 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between"><span>© 2026 ProofWork. Skills deserve more than claims.</span><span>Build. Verify. Advance.</span></div>
        </div>
      </footer>
    </main>
  );
}
