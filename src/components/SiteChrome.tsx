import { ArrowUpRight } from 'lucide-react'

export function SiteHeader() {
  return (
    <>
      <a className="wyrp-skip-link" href="#main-content">Skip to main content</a>
      <header className="wyrp-site-header">
        <div>
          <a href="/" className="wyrp-site-brand" aria-label="West Yorkshire Roleplay home">
            <span className="grid h-10 w-10 place-items-center text-sm font-extrabold text-white">WY</span>
            <span>WEST YORKSHIRE<br/><small className="text-xs font-normal tracking-wider text-gray-300">ROLEPLAY</small></span>
          </a>
          <nav aria-label="Main navigation">
            <a href="/">Home</a>
            <a href="/discord">Discord</a>
            <a href="/news">News</a>
            <a href="/members">Member dashboard</a>
            <a href="/account">Member account <ArrowUpRight size={13} className="inline"/></a>
          </nav>
        </div>
      </header>
    </>
  )
}

export function SiteFooter() {
  return (
    <footer className="wyrp-site-footer px-5 py-7">
      <div className="mx-auto flex max-w-[1020px] flex-wrap items-center justify-between gap-4">
        <div><p className="font-bold">West Yorkshire Roleplay</p><p className="text-sm text-[#505a5f]">Community information and member services.</p></div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-5 text-sm font-bold">
          <a href="/">Home</a><a href="/discord">Discord</a><a href="/news">News</a><a href="/account">Member account</a>
        </nav>
      </div>
    </footer>
  )
}
