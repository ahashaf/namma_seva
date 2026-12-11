import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Accessibility,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileCheck2,
  FileText,
  Languages,
  Leaf,
  ListChecks,
  Lock,
  MapPin,
  MessageSquareText,
  Mic,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  UserRound,
  Volume2,
} from 'lucide-react'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { useAppStore } from '../store/useAppStore'
import { cn } from '../lib/utils'
import type { AssistantCard } from '../types'

const promptExamples = [
  {
    label: 'Eligibility',
    question: 'What government schemes am I eligible for?',
    reply: 'Based on your demo profile, 4 schemes look potentially eligible. Here is the strongest match.',
    card: {
      id: 'hero-ujjwala',
      type: 'scheme',
      title: 'PM Ujjwala Yojana 2.0',
      subtitle: 'Up to ₹1,600 support',
      body: 'Deposit-free LPG connection for women from low-income households.',
      status: 'eligible',
      meta: 'Potentially eligible · demo check',
      actions: [
        { label: 'Check eligibility', to: '/app/schemes/pm-ujjwala', variant: 'primary' },
        { label: 'View documents', to: '/app/schemes/pm-ujjwala' },
      ],
    } as AssistantCard,
  },
  {
    label: 'Tamil',
    question: 'எனக்கு என்ன அரசு உதவிகள் கிடைக்கும்?',
    reply: 'உங்கள் சுயவிவரத்தின்படி 4 திட்டங்களுக்கு ஆரம்பக்கட்ட தகுதி இருக்கலாம். இது அரசு ஒப்புதல் அல்ல.',
    card: {
      id: 'hero-tamil',
      type: 'scheme',
      title: 'ஆயுஷ்மான் பாரத் (PM-JAY)',
      subtitle: '₹5,00,000 காப்பீடு',
      body: 'குறைந்த வருமான குடும்பங்களுக்கான மருத்துவக் காப்பீடு.',
      status: 'eligible',
      meta: 'சாத்தியமான தகுதி · டெமோ',
      actions: [
        { label: 'தகுதியைப் பார்க்க', to: '/app/schemes/pm-jay', variant: 'primary' },
        { label: 'ஆவணங்கள்', to: '/app/documents' },
      ],
    } as AssistantCard,
  },
  {
    label: 'Civic issue',
    question: 'Our street garbage has not been collected.',
    reply: 'You can report this in Civic Lens. Add a photo and confirm the location — it takes about a minute.',
    card: {
      id: 'hero-civic',
      type: 'grievance',
      title: 'Report a garbage issue',
      subtitle: 'Garbage accumulation · Ward 12',
      body: 'Your photo is analysed for visible conditions. You review the complaint before it is sent.',
      meta: 'Draft complaint ready',
      actions: [
        { label: 'Report issue', to: '/app/civic?category=garbage', variant: 'primary' },
        { label: 'Track request', to: '/app/activity' },
      ],
    } as AssistantCard,
  },
]

export function LandingPage() {
  const navigate = useNavigate()
  const startDemo = useAppStore((state) => state.startDemo)

  const enterDemo = (role: 'citizen' | 'officer') => {
    startDemo(role)
    navigate(role === 'officer' ? '/officer' : '/app/dashboard')
  }

  return (
    <>
      <Hero onDemo={() => enterDemo('citizen')} />
      <TrustStrip />
      <Features />
      <HowItWorks />
      <LanguageSection />
      <PrivacySection />
      <RoleSection onDemo={enterDemo} />
      <FinalCta onDemo={() => enterDemo('citizen')} />
    </>
  )
}

function Hero({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="relative overflow-hidden border-b border-ink-900/[0.06]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_85%_10%,rgba(13,148,136,0.10),transparent),radial-gradient(45%_45%_at_10%_20%,rgba(6,78,59,0.07),transparent)]"
      />
      <div className="container-page grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
        <div className="animate-fade-in">
          <span className="inline-flex items-center gap-2 rounded-full border border-forest-200 bg-white px-3 py-1.5 text-xs font-semibold text-forest-800">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            AI-guided access to public services
          </span>
          <h1 className="mt-5 text-[34px] font-bold leading-[1.08] tracking-tight text-ink-900 sm:text-5xl lg:text-[56px]">
            One Platform.
            <br />
            One Voice.
            <span className="text-forest-700"> Every Right.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-700 sm:text-lg">
            Government help, without the runaround. Namma Seva brings benefits, documents, ration
            and LPG services, and civic complaints into one guided platform — in the language you
            think in.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link to="/onboarding">
                Get Started <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="outline" onClick={onDemo}>
              <Sparkles /> Explore Demo
            </Button>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emeraldteal-700" /> No real Aadhaar or ID numbers
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Languages className="h-4 w-4 text-emeraldteal-700" /> English · தமிழ்
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Accessibility className="h-4 w-4 text-emeraldteal-700" /> Built for low-digital-literacy users
            </span>
          </div>
        </div>

        <HeroAssistant />
      </div>
    </section>
  )
}

function HeroAssistant() {
  const [active, setActive] = useState(0)
  const [thinking, setThinking] = useState(false)
  const example = promptExamples[active]

  const selectExample = (index: number) => {
    if (index === active) return
    setActive(index)
    setThinking(true)
    window.setTimeout(() => setThinking(false), 700)
  }

  return (
    <div className="relative animate-fade-in lg:pl-4">
      <div
        aria-hidden="true"
        className="absolute -inset-3 -z-10 rounded-[2rem] bg-emeraldteal-100/40 blur-2xl"
      />
      <div className="overflow-hidden rounded-3xl border border-ink-900/10 bg-white shadow-lift">
        <div className="flex items-center justify-between gap-2 border-b border-ink-900/10 bg-forest-700 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">Namma Seva Assistant</p>
              <p className="text-[10px] text-forest-100/80">Demo · mock intent engine</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-1 text-[10px] font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> Online
          </span>
        </div>

        <div className="space-y-3 border-b border-ink-900/10 bg-paper/60 px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {promptExamples.map((item, index) => (
              <button
                key={item.label}
                type="button"
                onClick={() => selectExample(index)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                  active === index
                    ? 'border-forest-700 bg-forest-700 text-white'
                    : 'border-ink-900/15 bg-white text-ink-600 hover:border-forest-300',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-forest-700 px-3.5 py-2.5 text-sm text-white">
            {example.question}
          </div>
        </div>

        <div className="space-y-3 px-4 py-4" aria-live="polite">
          {thinking ? (
            <div className="flex items-center gap-2 rounded-xl border border-ink-900/10 bg-white px-3 py-3 text-xs text-ink-500">
              <span className="flex gap-1">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="h-1.5 w-1.5 animate-bounce-dot rounded-full bg-forest-600"
                    style={{ animationDelay: `${dot * 0.15}s` }}
                  />
                ))}
              </span>
              Checking schemes and documents in the demo catalogue…
            </div>
          ) : (
            <>
              <div className="flex gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-50 text-forest-700">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <p className={cn('text-sm leading-relaxed text-ink-700', example.card.title.includes('ஆயுஷ்மான்') && 'tamil-text')}>
                  {example.reply}
                </p>
              </div>
              <div className="rounded-2xl border border-ink-900/10 bg-white p-3.5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className={cn('text-sm font-semibold text-ink-900', example.card.title.includes('ஆயுஷ்மான்') && 'tamil-text')}>
                      {example.card.title}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-500">{example.card.subtitle}</p>
                  </div>
                  <Badge variant="success" className="shrink-0">
                    {example.card.meta}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-600">{example.card.body}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {example.card.actions.map((action) => (
                    <Link
                      key={action.label}
                      to={action.to}
                      className={cn(
                        'inline-flex min-h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold transition',
                        action.variant === 'primary'
                          ? 'bg-forest-700 text-white hover:bg-forest-800'
                          : 'border border-ink-900/15 bg-white text-ink-700 hover:bg-paper',
                      )}
                    >
                      {action.label} <ChevronRight className="h-3 w-3" />
                    </Link>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-ink-900/10 bg-white px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emeraldteal-50 text-emeraldteal-700">
            <Mic className="h-4 w-4" />
          </span>
          <div className="flex h-9 flex-1 items-center rounded-full border border-ink-900/10 bg-paper px-3 text-xs text-ink-400">
            Ask in English, Tamil or Tanglish…
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-700 text-white">
            <Send className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-ink-500">
        Interactive preview · uses the same demo assistant as the app
      </p>
    </div>
  )
}

function TrustStrip() {
  const items = [
    { value: '9', label: 'demo schemes mapped to central & state categories' },
    { value: '5', label: 'stages in the shared grievance lifecycle' },
    { value: '2', label: 'languages plus illustrative Tanglish understanding' },
    { value: '0', label: 'real identity numbers collected or stored' },
  ]
  return (
    <section className="border-b border-ink-900/[0.06] bg-white">
      <div className="container-page grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.label}>
            <p className="text-2xl font-bold text-forest-800">{item.value}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-500">{item.label}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

const features = [
  {
    icon: Search,
    title: 'AI Entitlement Finder',
    body: 'See schemes you may qualify for, the reason behind the result, missing information and the documents to prepare.',
  },
  {
    icon: MessageSquareText,
    title: 'Multilingual assistant',
    body: 'Ask in English, Tamil or Tanglish. Answers come with clear next actions, not just paragraphs of text.',
  },
  {
    icon: MegaphoneIcon,
    title: 'AI Civic Lens',
    body: 'Photograph a civic issue. Get a suggested category, authority and a structured complaint you can edit and submit.',
  },
  {
    icon: FileCheck2,
    title: 'Document readiness',
    body: 'Keep a wallet of masked document references and check exactly what a scheme needs before you apply.',
  },
  {
    icon: Store,
    title: 'Everyday services',
    body: 'Ration entitlements, fair price shop details and simulated LPG bookings in the same trusted workspace.',
  },
  {
    icon: ListChecks,
    title: 'One action centre',
    body: 'Every reminder, application step and complaint status appears in one place, with clear controls.',
  },
]

function MegaphoneIcon({ className }: { className?: string }) {
  return <ShieldCheck className={className} />
}

function Features() {
  return (
    <section id="features" className="container-page scroll-mt-20 py-16 lg:py-20">
      <div className="max-w-2xl">
        <p className="eyebrow">Core capabilities</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">
          Built for real civic journeys
        </h2>
        <p className="mt-3 text-base leading-relaxed text-ink-600">
          Each module solves one stressful step and connects to the next, so a citizen never has to
          start over at a new counter.
        </p>
      </div>
      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => {
          const Icon = feature.icon
          return (
            <div
              key={feature.title}
              className="group rounded-2xl border border-ink-900/10 bg-white p-5 transition hover:border-forest-200 hover:shadow-soft"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-50 text-forest-700 transition group-hover:bg-forest-700 group-hover:text-white">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink-900">{feature.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{feature.body}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function HowItWorks() {
  const steps = [
    {
      icon: UserRound,
      title: 'Tell us about you',
      body: 'Answer six short questions in English or Tamil. Skip anything you do not want to share. Use the demo profile to look around instantly.',
      note: 'Takes about 2 minutes',
    },
    {
      icon: Sparkles,
      title: 'See what applies',
      body: 'The assistant compares your profile with a synthetic scheme catalogue. You get a preliminary result, the reasoning and what is missing.',
      note: 'No official approval claimed',
    },
    {
      icon: CheckCircle2,
      title: 'Act with confidence',
      body: 'Prepare documents, book a simulated refill, or report a civic issue. Track everything to a resolved state in My Actions.',
      note: 'One shared activity trail',
    },
  ]
  return (
    <section id="how-it-works" className="scroll-mt-20 border-y border-ink-900/[0.06] bg-white py-16 lg:py-20">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">
            Three steps, one clear path
          </h2>
        </div>
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <div key={step.title} className="relative rounded-2xl border border-ink-900/10 bg-paper/60 p-5">
                <span className="absolute right-4 top-4 text-4xl font-bold text-forest-900/[0.07]">
                  0{index + 1}
                </span>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-700 text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink-900">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{step.body}</p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-emeraldteal-800">
                  <BadgeCheck className="h-3.5 w-3.5" /> {step.note}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function LanguageSection() {
  return (
    <section id="languages" className="container-page scroll-mt-20 py-16 lg:py-20">
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Languages & accessibility</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">
            Designed for everyone, not the average user
          </h2>
          <p className="mt-3 text-base leading-relaxed text-ink-600">
            Large touch targets, plain language and regional type support are part of the base
            design. The same assistant accepts Tamil script, English and everyday Tanglish.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              { title: 'English', body: 'Full interface and assistant support.', sample: 'What documents do I need for this scheme?' },
              { title: 'தமிழ் (Tamil)', body: 'Interface labels and Tamil replies with Noto Sans Tamil.', sample: 'இந்தத் திட்டத்திற்கு என்ன ஆவணங்கள் தேவை?' },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-ink-900/10 bg-white p-4">
                <div className="flex items-center gap-2">
                  <Languages className="h-4 w-4 text-emeraldteal-700" />
                  <h3 className="text-sm font-semibold text-ink-900">{item.title}</h3>
                </div>
                <p className="mt-1 text-xs text-ink-500">{item.body}</p>
                <p className={cn('mt-3 rounded-lg bg-paper px-3 py-2 text-xs text-ink-700', item.title === 'தமிழ் (Tamil)' && 'tamil-text')}>
                  “{item.sample}”
                </p>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-2xl border border-ink-900/10 bg-white p-4">
            <p className="text-sm font-semibold text-ink-900">Illustrative Tanglish</p>
            <p className="mt-1 text-xs text-ink-500">
              The demo assistant recognises common mixed phrases. This is a small rule set, not a
              production language model.
            </p>
            <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-xs text-ink-700">
              “Enakku enna scheme laam kidaikkum?” → entitlement guidance
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {[
            { icon: Accessibility, title: 'Large, deliberate targets', body: 'Primary controls use at least 44 px height, with visible focus rings and no hover-only actions.' },
            { icon: Volume2, title: 'Read-aloud option', body: 'Assistant replies include a simulated read-aloud control and text alternatives for every action.' },
            { icon: EyeIcon, title: 'High contrast and larger text', body: 'Accessibility settings in the profile can enlarge text and increase contrast across the workspace.' },
            { icon: CircleHelp, title: 'Plain-language explanations', body: 'Eligibility results say what passed, what failed and what to do next. No unexplained jargon.' },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="flex gap-3 rounded-2xl border border-ink-900/10 bg-white p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emeraldteal-50 text-emeraldteal-800">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-ink-900">{item.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink-500">{item.body}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function EyeIcon({ className }: { className?: string }) {
  return <FileText className={className} />
}

function PrivacySection() {
  return (
    <section id="privacy" className="scroll-mt-20 bg-forest-900 py-16 text-forest-50 lg:py-20">
      <div className="container-page grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emeraldteal-300">
            Privacy first
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
            Trust is a design requirement
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-forest-100/85">
            This prototype never asks for Aadhaar numbers, biometrics or real document files. Every
            record is fictional and stays in your browser.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Badge className="border-white/15 bg-white/10 text-forest-50">No real IDs</Badge>
            <Badge className="border-white/15 bg-white/10 text-forest-50">Local demo state</Badge>
            <Badge className="border-white/15 bg-white/10 text-forest-50">Consent controls</Badge>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { icon: Lock, title: 'Minimal data', body: 'Only a first name, age band, district and household details — all editable or skippable.' },
            { icon: ShieldCheck, title: 'No official claim', body: 'Results are marked preliminary. The app never says a benefit is approved.' },
            { icon: MapPin, title: 'Location by choice', body: 'Civic reports use a typed address or demo location. No background tracking.' },
            { icon: FileText, title: 'Masked references', body: 'Document cards show fictional, masked references only. No uploads leave the browser.' },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div key={item.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <Icon className="h-5 w-5 text-emeraldteal-300" />
                <h3 className="mt-3 text-sm font-semibold text-white">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-forest-100/80">{item.body}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function RoleSection({ onDemo }: { onDemo: (role: 'citizen' | 'officer') => void }) {
  return (
    <section className="container-page py-16 lg:py-20">
      <div className="max-w-2xl">
        <p className="eyebrow">Two connected experiences</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink-900">
          One complaint, seen from both sides
        </h2>
        <p className="mt-3 text-base leading-relaxed text-ink-600">
          Submit a civic issue as a citizen. Then open the officer console and move it through the
          queue. The same shared demo state updates the citizen timeline.
        </p>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-ink-900/10 bg-white p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-700 text-white">
            <UserRound className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-semibold">Citizen experience</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-500">
            Onboarding, personalised dashboard, assistant, scheme discovery, documents, Civic Lens,
            ration and LPG services, and an action centre.
          </p>
          <Button className="mt-5 w-full sm:w-auto" onClick={() => onDemo('citizen')}>
            Enter as citizen <ArrowRight />
          </Button>
        </div>
        <div className="rounded-2xl border border-ink-900/10 bg-white p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-900 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <h3 className="mt-4 text-lg font-semibold">Municipal officer console</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-500">
            Complaint queue, filters, photo evidence, AI summary, department routing, duplicate
            indicators, status controls and basic resolution analytics.
          </p>
          <Button variant="outline" className="mt-5 w-full sm:w-auto" onClick={() => onDemo('officer')}>
            Enter as officer <ArrowRight />
          </Button>
        </div>
      </div>
    </section>
  )
}

function FinalCta({ onDemo }: { onDemo: () => void }) {
  return (
    <section className="container-page pb-20">
      <div className="relative overflow-hidden rounded-3xl bg-forest-700 px-6 py-12 text-center sm:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_50%_0%,rgba(45,212,191,0.18),transparent)]"
        />
        <Leaf className="mx-auto h-7 w-7 text-emeraldteal-300" />
        <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-bold tracking-tight text-white">
          Start with a question. Leave with a next step.
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-forest-100/85">
          Set up a two-minute demo profile, or jump straight into the preconfigured citizen account.
          No real data is needed at any point.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg" className="bg-white text-forest-800 hover:bg-forest-50">
            <Link to="/onboarding">Get Started</Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white"
            onClick={onDemo}
          >
            Explore the demo
          </Button>
        </div>
      </div>
    </section>
  )
}
