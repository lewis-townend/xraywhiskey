import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faArrowRight,
  faArrowUpRightFromSquare,
  faShieldHalved,
  faTruckMedical,
  faFireFlameCurved,
  faHeadset,
  faUsers,
  faClipboardCheck,
  faCircleCheck,
  faBars,
  faXmark,
  faLock,
  faUserShield,
  faNewspaper,
  faStar,
} from '@fortawesome/free-solid-svg-icons'
import logo from './assets/logo.png'
import BackToTop from './components/BackToTop'
import { getPublicDiscordInvites, listNewsArticles } from './lib/supabase'
import type { NewsArticle } from './lib/supabase'

const services = [
  {
    number: '01',
    name: 'West Yorkshire Police',
    short: 'WYP',
    description: 'Take to the roads, respond to incidents and help keep the community moving through organised police roleplay.',
    icon: faUserShield,
    tone: 'blue',
  },
  {
    number: '02',
    name: 'Yorkshire Ambulance Service',
    short: 'YAS',
    description: 'Work as a team to deliver patient care, respond to calls and support the people who need you.',
    icon: faTruckMedical,
    tone: 'rose',
  },
  {
    number: '03',
    name: 'West Yorkshire Fire Service',
    short: 'WYFS',
    description: 'Join a close-knit crew, attend incidents and take part in coordinated fire and rescue scenarios.',
    icon: faFireFlameCurved,
    tone: 'orange',
  },
  {
    number: '04',
    name: 'Force Control Room',
    short: 'FCR',
    description: 'Be the voice behind the response, coordinating communications and supporting every service.',
    icon: faHeadset,
    tone: 'violet',
  },
]

const steps = [
  ['01', 'Join the community', 'Head over to our Discord and get to know the community.'],
  ['02', 'Submit your application', 'Tell our recruitment team a little about yourself and where you would like to start.'],
  ['03', 'Meet the team', 'Our team will review your application and explain the next steps.'],
  ['04', 'Start your journey', 'Once accepted, explore your service and make the most of your time in WYRP.'],
]

const fadeUp = {
  hidden: { opacity: 0, y: 22 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' as const } },
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [publicDiscordUrl, setPublicDiscordUrl] = useState('')
  const [latestNews, setLatestNews] = useState<NewsArticle[]>([])

  useEffect(() => {
    void getPublicDiscordInvites().then((links) => setPublicDiscordUrl(links.public)).catch(() => {})
    void listNewsArticles('public').then(setLatestNews).catch(() => {})
  }, [])

  const closeMenu = () => setMenuOpen(false)
  const communityUrl = publicDiscordUrl || '/discord'

  return (
    <main id="home" className="gov-shell gov-public min-h-screen overflow-hidden bg-white text-[#0b0c0c] selection:bg-yellow-100 selection:text-black">
      <a className="wyrp-skip-link" href="#main-content">Skip to main content</a>
      <header className="sticky top-0 z-50 border-b border-[#e8edf7]/80 bg-[#f8faff]/85 backdrop-blur-2xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a href="#home" onClick={closeMenu} className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2459d6] p-2 shadow-lg shadow-blue-900/15">
              <img src={logo} alt="West Yorkshire Roleplay" className="h-full w-full object-contain" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight text-[#17233d]">WEST YORKSHIRE</span>
              <span className="mt-0.5 block text-[10px] font-bold tracking-[0.24em] text-[#71809b]">ROLEPLAY</span>
            </span>
          </a>

          <div className="hidden items-center gap-8 lg:flex">
            <a href="#platform" className="text-sm font-semibold text-[#66738c] transition hover:text-[#176d69]">Platform</a>
            <a href="#about" className="text-sm font-semibold text-[#66738c] transition hover:text-[#2459d6]">About</a>
            <a href="#services" className="text-sm font-semibold text-[#66738c] transition hover:text-[#2459d6]">Services</a>
            <a href="/news" className="text-sm font-semibold text-[#66738c] transition hover:text-[#2459d6]">News</a>
            <a href="#application" className="text-sm font-semibold text-[#66738c] transition hover:text-[#2459d6]">How to join</a>
            <a href="/members" className="text-sm font-semibold text-[#66738c] transition hover:text-[#2459d6]">Members</a>
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            <a href="/account" className="rounded-full px-4 py-2.5 text-sm font-bold text-[#53627d] transition hover:bg-white hover:text-[#2459d6]">Member login</a>
            <a href={communityUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#173c3b] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-900/15 transition hover:-translate-y-0.5 hover:bg-[#245452]">
              Join the community <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" />
            </a>
          </div>

          <button className="rounded-xl border border-[#e3eaf6] bg-white p-3 text-lg text-[#243452] lg:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation" aria-expanded={menuOpen}>
            <FontAwesomeIcon icon={menuOpen ? faXmark : faBars} />
          </button>
        </nav>
        {menuOpen && (
          <div className="border-t border-[#e8edf7] bg-white px-5 py-5 shadow-xl lg:hidden">
            <div className="mx-auto flex max-w-7xl flex-col gap-1">
              {[
                ['Platform', '#platform'], ['About', '#about'], ['Services', '#services'], ['News', '/news'],
                ['How to join', '#application'], ['Member dashboard', '/members'], ['Member login', '/account'],
              ].map(([label, href]) => <a key={label} href={href} onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm font-semibold text-[#53627d] hover:bg-[#f3f6fc]">{label}</a>)}
              <a href={communityUrl} target="_blank" rel="noreferrer" className="mt-2 rounded-xl bg-[#2459d6] px-4 py-3 text-center text-sm font-bold text-white">Join the community</a>
            </div>
          </div>
        )}
      </header>

      <section id="main-content" className="relative isolate px-5 pb-20 pt-20 sm:px-8 sm:pt-28 lg:pb-28 lg:pt-32">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-40 top-0 h-[480px] w-[480px] rounded-full bg-blue-200/35 blur-[100px]" />
          <div className="absolute -right-32 top-20 h-[520px] w-[520px] rounded-full bg-sky-200/40 blur-[110px]" />
          <div className="absolute left-1/3 top-64 h-80 w-80 rounded-full bg-indigo-100/55 blur-[100px]" />
          <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-[#f8faff]" />
        </div>

        <div className="mx-auto max-w-5xl text-center">
          <motion.div initial="hidden" animate="visible" variants={fadeUp} className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white/80 px-4 py-2 text-xs font-bold tracking-wide text-[#2459d6] shadow-sm shadow-blue-900/5 backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
            WEST YORKSHIRE ROLEPLAY • COMMUNITY MANAGEMENT
          </motion.div>
          <motion.h1 initial="hidden" animate="visible" variants={fadeUp} transition={{ delay: 0.08 }} className="mx-auto max-w-4xl text-5xl font-extrabold leading-[1.04] tracking-[-0.055em] text-[#17233d] sm:text-6xl md:text-7xl lg:text-[5.4rem]">
            One platform. Every service.
            <span className="block bg-gradient-to-r from-[#2459d6] via-[#4388e9] to-[#6b9bea] bg-clip-text text-transparent">Run your community with confidence.</span>
          </motion.h1>
          <motion.p initial="hidden" animate="visible" variants={fadeUp} transition={{ delay: 0.16 }} className="mx-auto mt-7 max-w-2xl text-base leading-8 text-[#71809b] sm:text-lg">
            The community management platform for a British Roblox emergency services game. Manage members, services, ranks, permissions, announcements and in-game integrations from one place.
          </motion.p>
          <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ delay: 0.24 }} className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <a href={communityUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 rounded-full bg-[#173c3b] px-7 py-4 text-sm font-bold text-white shadow-xl shadow-blue-900/20 transition hover:-translate-y-1 hover:bg-[#245452]">
              Explore the platform <FontAwesomeIcon icon={faArrowRight} />
            </a>
            <a href="#services" className="rounded-full border border-[#dce5f3] bg-white/80 px-7 py-4 text-sm font-bold text-[#465674] shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:text-[#2459d6]">See what you can manage</a>
          </motion.div>
          <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ delay: 0.32 }} className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs font-semibold text-[#8491a8]">
            <span className="inline-flex items-center gap-2"><FontAwesomeIcon icon={faLock} className="text-[#4b7cdb]" /> Whitelisted community</span>
            <span className="inline-flex items-center gap-2"><FontAwesomeIcon icon={faUsers} className="text-[#4b7cdb]" /> Community first</span>
            <span className="inline-flex items-center gap-2"><FontAwesomeIcon icon={faShieldHalved} className="text-[#4b7cdb]" /> Structured roleplay</span>
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, y: 35, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, delay: 0.35 }} className="relative mx-auto mt-16 max-w-5xl sm:mt-20">
          <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-r from-blue-200/50 via-white to-indigo-200/50 blur-2xl" />
          <div className="overflow-hidden rounded-[1.7rem] border border-white/90 bg-white/90 p-2 shadow-[0_35px_100px_rgba(38,75,139,0.16)] backdrop-blur-xl sm:rounded-[2rem] sm:p-3">
            <div className="flex items-center justify-between border-b border-[#edf1f8] px-4 py-3 sm:px-6">
              <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#ff8b85]" /><span className="h-2.5 w-2.5 rounded-full bg-[#f5c66c]" /><span className="h-2.5 w-2.5 rounded-full bg-[#72c99a]" /></div>
              <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#9aa6ba]">THE WYRP CONTROL CENTRE</span>
              <span className="hidden text-xs font-semibold text-[#9aa6ba] sm:block">One system. Every department.</span>
            </div>
            <div className="grid gap-4 bg-gradient-to-br from-[#f8faff] via-white to-[#f0f5ff] p-4 sm:grid-cols-[0.82fr_1.18fr] sm:gap-6 sm:p-7">
              <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-[#1d3e87] via-[#2459d6] to-[#4b8be8] p-6 text-white sm:p-8">
                <div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/15 p-2.5 backdrop-blur"><img src={logo} alt="" className="h-full w-full object-contain" /></div>
                  <p className="mt-8 text-[10px] font-bold tracking-[0.22em] text-blue-100">WEST YORKSHIRE</p>
                  <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">ROLEPLAY</h2>
                  <p className="mt-4 text-sm leading-6 text-blue-100">A central workspace for the people and systems that keep your roleplay community running.</p>
                </div>
                <div className="mt-9 flex items-center gap-2 text-xs font-semibold text-blue-100"><span className="h-2 w-2 rounded-full bg-emerald-300" /> Built for community teams</div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {services.map((service) => (
                  <div key={service.short} className="flex min-h-36 flex-col justify-between rounded-2xl border border-[#e8edf7] bg-white p-4 shadow-[0_8px_25px_rgba(37,73,130,0.04)] sm:min-h-44 sm:p-5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf3ff] text-[#356bd0]"><FontAwesomeIcon icon={service.icon} /></span>
                    <div><p className="text-[10px] font-extrabold tracking-[0.16em] text-[#91a0b8]">{service.short}</p><p className="mt-1 text-sm font-extrabold leading-snug text-[#263653]">{service.name}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 right-5 hidden items-center gap-3 rounded-2xl border border-white bg-white/95 px-5 py-3 shadow-xl shadow-blue-900/10 sm:flex">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><FontAwesomeIcon icon={faCircleCheck} /></span>
            <span><span className="block text-xs font-extrabold text-[#263653]">Application based</span><span className="mt-0.5 block text-[10px] text-[#8491a8]">A connected management workspace</span></span>
          </div>
        </motion.div>
      </section>

      <section id="about" className="relative px-5 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto grid max-w-6xl gap-10 rounded-[2rem] border border-white bg-white/75 p-8 shadow-[0_20px_70px_rgba(38,75,139,0.06)] backdrop-blur sm:p-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:p-16">
          <div><p className="text-xs font-extrabold tracking-[0.2em] text-[#4c7ed7]">BUILT FOR BRITISH EMERGENCY SERVICES ROLEPLAY</p><h2 className="mt-5 text-4xl font-extrabold leading-tight tracking-[-0.04em] text-[#17233d] sm:text-5xl">More than a website. <span className="text-[#4b7cdb]">Your community, organised.</span></h2></div>
          <div className="space-y-5 text-base leading-8 text-[#71809b]"><p>West Yorkshire Roleplay is a British Roblox emergency services community. This website is its management hub, bringing member administration and day-to-day community operations together.</p><p>From member profiles and department assignments to rank-based permissions, Roblox connectivity and community news, WYRP gives staff one place to manage the experience.</p><a href="/discord" className="inline-flex items-center gap-2 text-sm font-extrabold text-[#2459d6] hover:gap-3">Get to know the community <FontAwesomeIcon icon={faArrowRight} /></a></div>
        </div>
      </section>

      <section id="platform" className="px-5 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 max-w-3xl">
            <p className="text-xs font-extrabold tracking-[0.2em] text-[#187b78]">THE WYRP MANAGEMENT PLATFORM</p>
            <h2 className="mt-4 text-4xl font-extrabold tracking-[-0.04em] text-[#17233d] sm:text-5xl">The tools behind the roleplay.</h2>
            <p className="mt-5 max-w-2xl leading-8 text-[#66758d]">A purpose-built control centre for the staff team — connecting your website, community structure and Roblox game.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              [faUsers, 'Member management', 'Manage member profiles, service assignments and staff information from one place.'],
              [faShieldHalved, 'Ranks & permissions', 'Use rank-based access and permissions to keep sensitive management tools in the right hands.'],
              [faClipboardCheck, 'Applications & oversight', 'Give staff a consistent way to review applications and manage community processes.'],
              [faNewspaper, 'News & announcements', 'Publish updates for the public or share member-only information with your community.'],
              [faHeadset, 'Roblox integration', 'Connect linked Roblox accounts with in-game permission checks and website-triggered notifications.'],
              [faCircleCheck, 'A shared staff workspace', 'Bring key community operations together instead of spreading processes across disconnected tools.'],
            ].map(([icon, title, description]) => (
              <article key={String(title)} className="rounded-2xl border border-[#e1e8ef] bg-white p-6 shadow-[0_8px_28px_rgba(25,45,70,0.05)]">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e8f3f1] text-[#176d69]"><FontAwesomeIcon icon={icon as typeof faUsers} /></span>
                <h3 className="mt-5 text-lg font-extrabold text-[#20334a]">{String(title)}</h3>
                <p className="mt-2 text-sm leading-7 text-[#66758d]">{String(description)}</p>
              </article>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl border border-[#dce7e5] bg-[#f1f7f6] p-6 sm:p-8">
            <div className="min-w-0 flex-1"><p className="text-sm font-extrabold text-[#173c3b]">For members and authorised staff</p><p className="mt-1 text-sm leading-6 text-[#526d6b]">Members can access their dashboard, while authorised staff use role-based tools to manage the community.</p></div>
            <a href="/account" className="inline-flex items-center gap-2 rounded-xl bg-[#173c3b] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#245452]">Open member login <FontAwesomeIcon icon={faArrowRight} /></a>
          </div>
        </div>
      </section>

      <section id="services" className="relative px-5 py-20 sm:px-8 sm:py-28">
        <div className="pointer-events-none absolute right-0 top-0 -z-10 h-96 w-96 rounded-full bg-blue-100/60 blur-[100px]" />
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-14 max-w-2xl text-center"><p className="text-xs font-extrabold tracking-[0.2em] text-[#4c7ed7]">FIND YOUR PLACE</p><h2 className="mt-4 text-4xl font-extrabold tracking-[-0.04em] text-[#17233d] sm:text-5xl">Four services. One management system.</h2><p className="mt-5 leading-8 text-[#8290a8]">Support West Yorkshire Police, Yorkshire Ambulance Service, West Yorkshire Fire Service and the Force Control Room in one connected workspace.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((service, index) => (
              <motion.article key={service.short} initial="hidden" whileInView="visible" viewport={{ once: true }} variants={fadeUp} transition={{ delay: index * 0.07 }} whileHover={{ y: -6 }} className="group rounded-[1.6rem] border border-white bg-white/85 p-6 shadow-[0_14px_45px_rgba(38,75,139,0.06)] transition-shadow hover:shadow-[0_22px_55px_rgba(38,75,139,0.12)] sm:p-7">
                <div className="flex items-start justify-between"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf3ff] text-xl text-[#356bd0] transition group-hover:bg-[#2459d6] group-hover:text-white"><FontAwesomeIcon icon={service.icon} /></span><span className="text-xs font-extrabold tracking-widest text-[#c0cadb]">{service.number}</span></div>
                <h3 className="mt-8 text-lg font-extrabold leading-snug text-[#263653]">{service.name}</h3><p className="mt-3 text-sm leading-7 text-[#8491a8]">{service.description}</p>
                <a href="/discord" className="mt-7 inline-flex items-center gap-2 text-xs font-extrabold text-[#356bd0] transition-all group-hover:gap-3">Explore service <FontAwesomeIcon icon={faArrowRight} /></a>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-20 sm:px-8 sm:py-28">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#172d5a] px-8 py-12 text-white sm:px-14 sm:py-16">
          <div className="absolute -right-20 -top-36 h-96 w-96 rounded-full bg-blue-400/25 blur-[80px]" /><div className="absolute -bottom-44 left-1/3 h-96 w-96 rounded-full bg-indigo-400/20 blur-[90px]" />
          <div className="relative grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
            <div><p className="text-xs font-extrabold tracking-[0.2em] text-blue-200">WHY WYRP</p><h2 className="mt-5 text-4xl font-extrabold leading-tight tracking-[-0.04em] sm:text-5xl">Better roleplay starts with well-run operations.</h2><p className="mt-5 max-w-xl leading-8 text-blue-100/75">WYRP combines structured staff workflows with tools designed for a Roblox emergency services community — helping teams stay coordinated, accountable and informed.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                [faUsers, 'Community first', 'Meet people and build connections.'],
                [faShieldHalved, 'Structured sessions', 'Enjoy organised, consistent roleplay.'],
                [faClipboardCheck, 'Room to progress', 'Learn, contribute and take on new roles.'],
                [faStar, 'Shared experiences', 'Create memorable moments as a team.'],
              ].map(([icon, title, description]) => <div key={String(title)} className="rounded-2xl border border-white/10 bg-white/[0.07] p-5 backdrop-blur"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-blue-200"><FontAwesomeIcon icon={icon as typeof faUsers} /></span><h3 className="mt-4 font-extrabold">{String(title)}</h3><p className="mt-2 text-sm leading-6 text-blue-100/70">{String(description)}</p></div>)}
            </div>
          </div>
        </div>
      </section>

      <section id="application" className="px-5 py-20 sm:px-8 sm:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-14 max-w-2xl text-center"><p className="text-xs font-extrabold tracking-[0.2em] text-[#4c7ed7]">GETTING STARTED</p><h2 className="mt-4 text-4xl font-extrabold tracking-[-0.04em] text-[#17233d] sm:text-5xl">Everything your staff team needs.</h2><p className="mt-5 leading-8 text-[#8290a8]">A connected set of tools for managing people, permissions and activity across the community.</p></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([number, title, description]) => <div key={number} className="rounded-[1.5rem] border border-[#e9eef7] bg-white/80 p-6 sm:p-7"><span className="text-3xl font-extrabold tracking-tight text-[#b9ccef]">{number}</span><h3 className="mt-5 font-extrabold text-[#263653]">{title}</h3><p className="mt-3 text-sm leading-7 text-[#8491a8]">{description}</p></div>)}
          </div>
          <div className="mt-12 text-center"><a href={communityUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-3 rounded-full bg-[#173c3b] px-8 py-4 text-sm font-bold text-white shadow-xl shadow-blue-900/15 transition hover:-translate-y-1 hover:bg-[#245452]">Take your first step <FontAwesomeIcon icon={faArrowRight} /></a><p className="mt-4 text-xs font-semibold text-[#9aa6ba]">West Yorkshire Roleplay is a 15+ community.</p></div>
        </div>
      </section>

      <section id="news" className="px-5 py-20 sm:px-8 sm:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-extrabold tracking-[0.2em] text-[#4c7ed7]">THE LATEST</p><h2 className="mt-3 text-4xl font-extrabold tracking-[-0.04em] text-[#17233d]">News & updates</h2><p className="mt-3 text-sm leading-7 text-[#8491a8]">Announcements and updates from across the community.</p></div><a href="/news" className="inline-flex items-center gap-2 rounded-full border border-[#dce5f3] bg-white px-5 py-3 text-sm font-bold text-[#356bd0] transition hover:border-blue-200">All news <FontAwesomeIcon icon={faArrowRight} /></a></div>
          {latestNews.length ? <div className="grid gap-5 md:grid-cols-2">{latestNews.slice(0, 2).map((article) => <article key={article.id} className="overflow-hidden rounded-[1.6rem] border border-white bg-white shadow-[0_14px_45px_rgba(38,75,139,0.06)]"><img src={article.cover_image_url} alt="" className="aspect-video w-full object-cover" /><div className="p-6 sm:p-8"><div className="mb-3 flex items-center gap-2 text-[10px] font-extrabold tracking-[0.16em] text-[#7d91b4]"><FontAwesomeIcon icon={faNewspaper} /> COMMUNITY UPDATE</div><h3 className="text-xl font-extrabold text-[#263653]">{article.title}</h3><p className="mt-3 text-sm leading-7 text-[#8491a8]">{article.description}</p><a href={`/news?id=${article.id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-[#356bd0]">Read article <FontAwesomeIcon icon={faArrowRight} /></a></div></article>)}</div> : <div className="rounded-[1.5rem] border border-dashed border-[#dce5f3] bg-white/65 p-9 text-center text-sm text-[#8491a8]">There are no public news articles yet. Check back soon for the latest updates.</div>}
        </div>
      </section>

      <footer className="border-t border-[#e8edf7] bg-white/75 px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
          <a href="#home" className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2459d6] p-2"><img src={logo} alt="" className="h-full w-full object-contain" /></span><span><span className="block text-xs font-extrabold tracking-tight text-[#263653]">WEST YORKSHIRE ROLEPLAY</span><span className="mt-1 block text-[10px] text-[#94a0b5]">A community built around great roleplay.</span></span></a>
          <div className="flex flex-wrap gap-x-6 gap-y-3 text-xs font-bold text-[#8491a8]"><a href="#about" className="hover:text-[#2459d6]">About</a><a href="#services" className="hover:text-[#2459d6]">Services</a><a href="/news" className="hover:text-[#2459d6]">News</a><a href="/discord" className="hover:text-[#2459d6]">Discord</a><a href="/account" className="hover:text-[#2459d6]">Member login</a></div>
          <p className="text-xs text-[#a1adbf]">© {new Date().getFullYear()} West Yorkshire Roleplay</p>
        </div>
      </footer>
      <BackToTop />
    </main>
  )
}

export default App
