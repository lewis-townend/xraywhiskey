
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
  faChevronDown,
  faBars,
  faXmark,
  faLock,
  faUserShield,
  faClock,
} from '@fortawesome/free-solid-svg-icons'
import logo from './assets/logo.png'
import BackToTop from './components/BackToTop'
import { getPublicDiscordInvites, listNewsArticles } from './lib/supabase'\nimport type { NewsArticle } from './lib/supabase'


const services = [
  {
    number: '01',
    name: 'West Yorkshire Police',
    short: 'WYP',
    description:
      'Experience structured policing through patrols, incident response and community engagement.',
    icon: faUserShield,
  },
  {
    number: '02',
    name: 'Yorkshire Ambulance Service',
    short: 'YAS',
    description:
      'Deliver medical assistance, coordinate patient care and respond to a variety of incidents.',
    icon: faTruckMedical,
  },
  {
    number: '03',
    name: 'West Yorkshire Fire Service',
    short: 'WYFS',
    description:
      'Take part in fire and rescue scenarios, working together to support the wider community.',
    icon: faFireFlameCurved,
  },
  {
    number: '04',
    name: 'Force Control Room',
    short: 'FCR',
    description:
      'Coordinate communications, manage incident information and support operational services.',
    icon: faHeadset,
  },
]

const benefits = [
  {
    icon: faUsers,
    title: 'A community first',
    description:
      'Meet like-minded players, build friendships and become part of a welcoming roleplay community.',
  },
  {
    icon: faShieldHalved,
    title: 'Structured roleplay',
    description:
      'Enjoy organised sessions, dedicated services and a consistent approach to roleplay.',
  },
  {
    icon: faClipboardCheck,
    title: 'A place to progress',
    description:
      'Develop your skills, take on responsibilities and find your place within the community.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Submit an application',
    description:
      'Begin your journey by submitting an application to join West Yorkshire Roleplay.',
  },
  {
    number: '02',
    title: 'Application review',
    description:
      'Our recruitment team will carefully review your application.',
  },
  {
    number: '03',
    title: 'Short interview',
    description:
      'Successful applicants will be invited to attend a short interview.',
  },
  {
    number: '04',
    title: 'Become a member',
    description:
      'Once successful, you officially become a member of West Yorkshire Roleplay.',
  },
]

const reveal = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: 'easeOut' as const },
  },
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState<string | null>(null)
  const [publicDiscordUrl, setPublicDiscordUrl] = useState('')\n  const [latestNews, setLatestNews] = useState<NewsArticle[]>([])
  useEffect(() => { void getPublicDiscordInvites().then((links) => setPublicDiscordUrl(links.public)).catch(() => {}); void listNewsArticles('public').then(setLatestNews).catch(() => {}) }, [])

  const closeMenu = () => {
    setMenuOpen(false)
    setOpenDropdown(null)
  }
  const toggleDropdown = (name: string) => {
    setOpenDropdown((current) => current === name ? null : name)
  }

  return (
    <main className="gov-shell gov-public min-h-screen bg-[#F5F7FA] text-[#08090B]">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b border-black/[0.06] bg-[#F5F7FA]/90 backdrop-blur-xl">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 lg:px-8">
          <a href="#home" className="flex items-center gap-3" onClick={closeMenu}>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] p-1.5">
  <img
    src={logo}
    alt="West Yorkshire Roleplay"
    className="h-full w-full object-contain"
  />
</div>
            <div>
              <p className="text-sm font-extrabold tracking-tight">WEST YORKSHIRE</p>
              <p className="text-[10px] font-semibold tracking-[0.2em] text-gray-500">
                ROLEPLAY
              </p>
            </div>
          </a>

          <div className="desktop-navigation hidden items-center gap-7 md:flex">
            <a href="#about" className="nav-link">About</a>
            <details className="nav-dropdown" open={openDropdown === "services"}>
              <summary onClick={(event) => { event.preventDefault(); toggleDropdown("services") }}>Our services <FontAwesomeIcon icon={faChevronDown} /></summary>
              <div className="nav-dropdown-panel" role="group" aria-label="Our services">
                <a href="#services">All services</a>
                <a href="#services">West Yorkshire Police</a>
                <a href="#services">Yorkshire Ambulance Service</a>
                <a href="#services">West Yorkshire Fire Service</a>
                <a href="#services">Force Control Room</a>
              </div>
            </details>
            <details className="nav-dropdown" open={openDropdown === "join"}>
              <summary onClick={(event) => { event.preventDefault(); toggleDropdown("join") }}>Join WYRP <FontAwesomeIcon icon={faChevronDown} /></summary>
              <div className="nav-dropdown-panel" role="group" aria-label="Join WYRP">
                <a href="#whitelist">Whitelisting</a>
                <a href="#application">Application process</a>
                <a href="/account">Member login</a>
                <a href="/members">Member dashboard</a>
                <a href="/discord">Discord community ↗</a>
              </div>
            </details>
          </div>

          <a
            href={publicDiscordUrl || '/discord'}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 hover:-translate-y-0.5 md:flex"
          >
            Join our community
            <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" />
          </a>

          <button
            className="mobile-menu-toggle text-xl md:hidden"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
          >
            <FontAwesomeIcon icon={menuOpen ? faXmark : faBars} />
          </button>
        </nav>

        {menuOpen && (
          <div className="border-t border-black/5 bg-[#F5F7FA] px-6 py-5 md:hidden">
            <div className="flex flex-col gap-5">
              <a href="#about" onClick={closeMenu} className="mobile-nav-link">About WYRP</a>
              <details className="mobile-nav-dropdown" open={openDropdown === "services"}>
                <summary onClick={(event) => { event.preventDefault(); toggleDropdown("services") }}>Our services <FontAwesomeIcon icon={faChevronDown} /></summary>
                <div>
                  <a href="#services" onClick={closeMenu}>All services</a>
                  <a href="#services" onClick={closeMenu}>West Yorkshire Police</a>
                  <a href="#services" onClick={closeMenu}>Yorkshire Ambulance Service</a>
                  <a href="#services" onClick={closeMenu}>West Yorkshire Fire Service</a>
                  <a href="#services" onClick={closeMenu}>Force Control Room</a>
                </div>
              </details>
              <details className="mobile-nav-dropdown" open={openDropdown === "join"}>
                <summary onClick={(event) => { event.preventDefault(); toggleDropdown("join") }}>Join WYRP <FontAwesomeIcon icon={faChevronDown} /></summary>
                <div>
                  <a href="#whitelist" onClick={closeMenu}>Whitelisting</a>
                  <a href="#application" onClick={closeMenu}>Application process</a>
                  <a href="/account" onClick={closeMenu}>Member login</a>
                  <a href="/members" onClick={closeMenu}>Member dashboard</a>
                </div>
              </details>
              <a href={publicDiscordUrl || "/discord"} target="_blank" rel="noreferrer" className="primary-button">
                Join our community <FontAwesomeIcon icon={faArrowRight} />
              </a>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section id="home" className="relative overflow-hidden">
        <div className="hero-glow" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-6 py-24 lg:grid-cols-[1.15fr_0.85fr] lg:px-8 lg:py-32">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              visible: {
                transition: { staggerChildren: 0.13 },
              },
            }}
          >
            <motion.div variants={reveal} className="mb-8 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" />
              WELCOME TO WEST YORKSHIRE ROLEPLAY
            </motion.div>

            <motion.h1 variants={reveal} className="max-w-3xl text-5xl font-extrabold leading-[1.08] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
              More than a game.
              <span className="block text-[#2563EB]">A community.</span>
            </motion.h1>

            <motion.p variants={reveal} className="mt-7 max-w-xl text-lg leading-8 text-gray-500">
              Experience a structured UK emergency services roleplay
              community on Roblox. Find your service, develop your
              skills and become part of something bigger.
            </motion.p>

            <motion.div variants={reveal} className="mt-10 flex flex-wrap gap-4">
              <a href="/discord" className="primary-button">
                Join the community
                <FontAwesomeIcon icon={faArrowRight} />
              </a>
              <a href="#application" className="secondary-button">
                How to apply
              </a>
            </motion.div>

            <motion.div variants={reveal} className="mt-12 flex flex-wrap gap-x-8 gap-y-4 text-sm text-gray-500">
              <span className="flex items-center gap-2">
                <FontAwesomeIcon icon={faLock} className="text-[#2563EB]" />
                Whitelisted access
              </span>
              <span className="flex items-center gap-2">
                <FontAwesomeIcon icon={faUsers} className="text-[#2563EB]" />
                15+ community
              </span>
            </motion.div>
          </motion.div>

          {/* Hero visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 25 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.3 }}
            className="relative"
          >
            <div className="relative overflow-hidden rounded-3xl border border-black/[0.07] bg-white p-3 shadow-[0_30px_80px_rgba(15,23,42,0.10)]">
              <div className="rounded-2xl bg-[#08090B] p-7 text-white sm:p-9">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-[0.2em] text-gray-400">
                    West Yorkshire RPC
                  </span>
                  <span className="flex items-center gap-2 text-xs text-blue-400">
                    <span className="h-2 w-2 rounded-full bg-blue-400" />
                    COMMUNITY
                  </span>
                </div>

                <div className="my-12">
                  <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2563EB] p-2">
  <img
    src={logo}
    alt="YWest Yorkshire RPC logo"
    className="h-full w-full object-contain"
  />
</div>
                  <p className="text-xs font-semibold tracking-[0.2em] text-blue-400">
                    WEST YORKSHIRE
                  </p>
                  <h2 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">
                    ROLEPLAY
                  </h2>
                  <p className="mt-4 max-w-xs text-sm leading-6 text-gray-400">
                    One community. Four services. Countless opportunities.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {services.map((service) => (
                    <div key={service.short} className="rounded-xl border border-white/10 bg-white/[0.05] p-4">
                      <FontAwesomeIcon icon={service.icon} className="mb-3 text-blue-400" />
                      <p className="text-xs font-bold">{service.short}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="hero-status-card absolute -bottom-6 -left-5 hidden rounded-2xl border border-black/5 bg-white p-4 text-[#0b0c0c] shadow-xl sm:block"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <FontAwesomeIcon icon={faCircleCheck} />
                </div>
                <div>
                  <p className="text-sm font-bold">Application based</p>
                  <p className="text-xs text-gray-500">Quality-led roleplay</p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="section-padding bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 lg:grid-cols-2 lg:px-8">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={reveal}>
            <p className="section-label">WHO WE ARE</p>
            <h2 className="section-heading">
              Built around people.
              <span className="text-[#2563EB]"> Driven by roleplay.</span>
            </h2>
          </motion.div>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={reveal} className="flex flex-col justify-center">
            <p className="text-lg leading-8 text-gray-500">
              West Yorkshire Roleplay is a Roblox-based emergency services
              simulation community built around teamwork, creativity and
              organised roleplay.
            </p>
            <p className="mt-5 leading-7 text-gray-500">
              Whether you want to experience the responsibilities of an
              emergency service, coordinate communications or simply meet
              new people, there's a place for you here.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="section-padding">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={reveal} className="mb-14 max-w-2xl">
            <p className="section-label">FIND YOUR PLACE</p>
            <h2 className="section-heading">Four services. One community.</h2>
            <p className="mt-5 leading-7 text-gray-500">
              Discover the different opportunities available within West Yorkshire Roleplay.
            </p>
          </motion.div>

          <div className="grid gap-5 sm:grid-cols-2">
            {services.map((service, index) => (
              <motion.article
                key={service.short}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: index * 0.08 }}
                whileHover={{ y: -5 }}
                className="group rounded-2xl border border-black/[0.07] bg-white p-7 transition-shadow hover:shadow-xl hover:shadow-blue-900/[0.05] sm:p-9"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-[#2563EB] transition-colors group-hover:bg-[#2563EB] group-hover:text-white">
                    <FontAwesomeIcon icon={service.icon} />
                  </div>
                  <span className="text-sm font-semibold text-gray-300">{service.number}</span>
                </div>

                <h3 className="mt-8 text-xl font-bold tracking-tight">{service.name}</h3>
                <p className="mt-3 max-w-md text-sm leading-7 text-gray-500">
                  {service.description}
                </p>

                <div className="mt-7 flex items-center gap-2 text-sm font-semibold text-[#2563EB]">
                  Explore service
                  <FontAwesomeIcon icon={faArrowRight} className="transition-transform group-hover:translate-x-1" />
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* Whitelist */}
      <section id="whitelist" className="section-padding bg-[#08090B] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 lg:grid-cols-2 lg:px-8">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={reveal}>
            <p className="section-label !text-blue-400">A DIFFERENT KIND OF COMMUNITY</p>
            <h2 className="section-heading text-white">
              Not just another server.
              <span className="text-blue-400"> A whitelisted experience.</span>
            </h2>
            <p className="mt-6 leading-8 text-gray-400">
              West Yorkshire Roleplay operates a whitelist system.
              Everyone wishing to participate in our roleplay sessions
              must first submit an application and receive approval.
            </p>
            <p className="mt-4 leading-8 text-gray-400">
              This helps us build a community of members who understand
              our expectations and are committed to enjoyable,
              organised roleplay.
            </p>
            <a href="#application" className="primary-button mt-9">
              Discover the application process
              <FontAwesomeIcon icon={faArrowRight} />
            </a>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 25 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.7 }} className="space-y-4">
            {[
              ['Application required', 'All prospective players must apply before participating.'],
              ['Reviewed by our team', 'Applications are reviewed by the relevant community staff.'],
              ['Shared expectations', 'Members are expected to follow community standards and roleplay guidelines.'],
            ].map(([title, description], index) => (
              <div key={title} className="flex gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
                  <FontAwesomeIcon icon={index === 0 ? faClipboardCheck : index === 1 ? faCircleCheck : faUsers} />
                </div>
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-gray-400">{description}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Benefits and age */}
      <section className="section-padding bg-white">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={reveal} className="mb-14 max-w-2xl">
            <p className="section-label">WHY West Yorkshire RPC?</p>
            <h2 className="section-heading">A community worth being part of.</h2>
          </motion.div>

          <div className="grid gap-8 md:grid-cols-3">
            {benefits.map((benefit, index) => (
              <motion.div
                key={benefit.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="border-t border-gray-200 pt-7"
              >
                <FontAwesomeIcon icon={benefit.icon} className="text-2xl text-[#2563EB]" />
                <h3 className="mt-6 text-xl font-bold">{benefit.title}</h3>
                <p className="mt-3 text-sm leading-7 text-gray-500">{benefit.description}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-20 flex flex-col gap-7 rounded-3xl bg-[#F5F7FA] p-8 sm:flex-row sm:items-center sm:p-12">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB] text-2xl font-extrabold text-white">
              15+
            </div>
            <div>
              <p className="section-label">COMMUNITY REQUIREMENT</p>
              <h3 className="text-2xl font-extrabold tracking-tight">A minimum age of 15.</h3>
              <p className="mt-3 max-w-2xl leading-7 text-gray-500">
                West Yorkshire Roleplay is a 15+ community. All members
                must meet the minimum age requirement to participate.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Latest public news */}
      <section className="section-padding bg-white">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4"><div><p className="section-label">WHAT'S HAPPENING</p><h2 className="section-heading">Latest News</h2><p className="mt-4 text-sm leading-7 text-gray-500">The latest announcements and updates from West Yorkshire Roleplay.</p></div><a href="/news" className="inline-flex items-center gap-2 text-sm font-bold text-[#2563EB]">All news <FontAwesomeIcon icon={faArrowRight}/></a></div>
          {latestNews.length ? <div className="grid gap-6 md:grid-cols-2">{latestNews.slice(0,2).map(article=><article key={article.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F5F7FA]"><img src={article.cover_image_url} alt="" className="aspect-video w-full object-cover"/><div className="p-6"><h3 className="text-xl font-extrabold">{article.title}</h3><p className="mt-3 text-sm leading-7 text-gray-500">{article.description}</p><a href={`/news?id=${article.id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#2563EB]">Read more <FontAwesomeIcon icon={faArrowRight}/></a></div></article>)}</div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-[#F5F7FA] p-8 text-sm text-gray-500">There are no public news articles yet. Check back soon for the latest updates.</div>}
        </div>
      </section>

      {/* Application */}
      <section id="application" className="section-padding">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} variants={reveal} className="mx-auto mb-14 max-w-2xl text-center">
            <p className="section-label">YOUR JOURNEY STARTS HERE</p>
            <h2 className="section-heading">Your journey into West Yorkshire RPC.</h2>
            <p className="mt-5 leading-7 text-gray-500">From your initial application to becoming an official member, our recruitment process helps us welcome the right people into the community.</p>
          </motion.div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="relative"
              >
                <span className="text-4xl font-extrabold tracking-tight text-blue-100">{step.number}</span>
                <h3 className="mt-5 text-lg font-bold">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-gray-500">{step.description}</p>
              </motion.div>
            ))}
          </div>

          <div className="application-cta mt-16 px-8 py-12 text-center text-white sm:px-14">
            <p className="text-xs font-bold tracking-[0.2em] text-blue-100">WEST YORKSHIRE ROLEPLAY</p>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-5xl">
              Your place in the community starts here.
            </h2>
            <p className="mx-auto mt-5 max-w-xl leading-7 text-blue-100">
              Join our Discord, find out more about West Yorkshire RPC and take your first step towards applying.
            </p>
            <a href="/discord" className="mt-9 inline-flex items-center gap-3 rounded-xl bg-white px-7 py-4 text-sm font-bold text-[#2563EB] transition hover:-translate-y-1 hover:shadow-lg">
              Join our Discord
              <FontAwesomeIcon icon={faArrowRight} />
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/[0.07] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-7 px-6 py-10 sm:flex-row sm:items-center lg:px-8">
          <div>
            <p className="font-extrabold tracking-tight">WEST YORKSHIRE ROLEPLAY</p>
            <p className="mt-2 text-xs text-gray-400">A Roblox emergency services simulation community.</p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-gray-500">
            <a href="#about" className="nav-link">About</a>
            <a href="#services" className="nav-link">Services</a>
            <a href="#application" className="nav-link">Apply</a>
            <a href="/discord" className="nav-link">Discord</a>
          </div>
          <p className="text-xs text-gray-400">© {new Date().getFullYear()} West Yorkshire Roleplay.</p>
        </div>
      </footer>
      <BackToTop />
    </main>
  )
}

export default App
