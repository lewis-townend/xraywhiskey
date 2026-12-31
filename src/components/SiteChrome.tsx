import { ArrowUpRight } from 'lucide-react'

export function SiteHeader() {
  return (
    <header className="wyrp-site-header">
      <div>
        <a href="/" className="wyrp-site-brand">
          <span className="mr-3 inline-grid h-10 w-10 place-items-center rounded-md bg-[#1d70b8] text-sm font-extrabold text-white">WY</span>
          <span>WEST YORKSHIRE<br/><small className="text-xs font-normal tracking-wider text-gray-300">ROLEPLAY</small></span>
        </a>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-5 text-sm font-bold">
          <a href="/">Home</a>
          <a href="/discord">Discord</a>\n          <a href="/news">News</a>\n          <a href="/members">Member dashboard</a>
          <a href="/account">Member account <ArrowUpRight size={13} className="inline"/></a>
        </nav>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="wyrp-site-footer px-5 py-7">
      <div className="mx-auto flex max-w-[1020px] flex-wrap items-center justify-between gap-4">
        <div><p className="font-bold">West Yorkshire Roleplay</p><p className="text-sm text-[#505a5f]">Community information and member services.</p></div>
        <nav aria-label="Footer navigation" className="flex flex-wrap gap-5 text-sm font-bold">
          <a href="/">Home</a><a href="/discord">Discord</a><a href="/account">Member account</a>
        </nav>
      </div>
    </footer>
  )
}
