"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  Camera,
  MapPin,
  CheckCircle2,
  Coins,
  ShieldCheck,
  Menu,
  X,
} from "lucide-react";

// ── Functional 7-Category Waste Color System ──
// Strictly functional for tags, stream chips, and map markers
const WASTE_CATEGORIES = [
  { name: "Organic", color: "#5B7B54", desc: "Compost & wet biomass" },
  { name: "Plastic", color: "#4A7A8C", desc: "Rigid & film polymers" },
  { name: "Paper", color: "#A89874", desc: "Newsprint, tetra & pulp" },
  { name: "Metal", color: "#889098", desc: "Aluminium, tin & scrap" },
  { name: "Glass", color: "#4E8580", desc: "Flint, amber & culinary" },
  { name: "Cardboard", color: "#987352", desc: "Corrugated shipping cartons" },
  { name: "Mixed", color: "#8A6D7C", desc: "Inert residual non-hazardous" },
];

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // ── Single Orchestrated Motion Moment: Hero Report Flow ──
  // Simulates the 15-second resident pickup workflow once on page load
  const [flowStep, setFlowStep] = useState(0);

  useEffect(() => {
    // Check if user prefers reduced motion
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      setFlowStep(3); // Jump straight to completed state
      return;
    }

    const timers = [
      setTimeout(() => setFlowStep(1), 600), // Step 1: AI scans & tags
      setTimeout(() => setFlowStep(2), 1600), // Step 2: Ward pin drops
      setTimeout(() => setFlowStep(3), 2600), // Step 3: Verified & points logged
    ];

    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className="min-h-screen bg-[#161D18] text-[#EBE7DF] font-sans selection:bg-[#232B25] selection:text-[#EBE7DF]">
      {/* ── Top Navigation Bar (Minimal Chrome) ── */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#161D18]/90 backdrop-blur-md border-b border-[#333D35]/70">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 h-20 flex items-center justify-between">
          {/* Wordmark */}
          <Link
            href="/"
            className="group flex flex-col focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
          >
            <span className="font-serif text-xl sm:text-2xl tracking-tight text-[#EBE7DF]">
              Neighborhood Sustainability Hub
            </span>
            <span className="text-[11px] tracking-widest text-[#9FA99D] uppercase">
              Civic Waste Platform
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-10">
            <Link
              href="#features"
              className="text-sm text-[#9FA99D] hover:text-[#EBE7DF] transition-colors focus:outline-none focus-visible:underline"
            >
              Ecosystem
            </Link>
            <Link
              href="#how-it-works"
              className="text-sm text-[#9FA99D] hover:text-[#EBE7DF] transition-colors focus:outline-none focus-visible:underline"
            >
              Reporting Flow
            </Link>
            <Link
              href="#impact"
              className="text-sm text-[#9FA99D] hover:text-[#EBE7DF] transition-colors focus:outline-none focus-visible:underline"
            >
              Civic Impact
            </Link>
          </nav>

          {/* Nav Actions */}
          <div className="hidden md:flex items-center gap-6">
            <Link
              href="/auth/login"
              className="text-sm text-[#9FA99D] hover:text-[#EBE7DF] transition-colors focus:outline-none focus-visible:underline"
            >
              Sign In
            </Link>
            <Link
              href="/auth/signup"
              className="text-xs uppercase tracking-wider font-medium px-5 py-2.5 bg-[#232B25] hover:bg-[#2A342D] border border-[#333D35] text-[#EBE7DF] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
            >
              Get Started
            </Link>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden text-[#9FA99D] hover:text-[#EBE7DF] p-2 focus:outline-none"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#161D18] border-b border-[#333D35] px-6 py-6 space-y-4">
            <Link
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base text-[#9FA99D] hover:text-[#EBE7DF]"
            >
              Ecosystem
            </Link>
            <Link
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base text-[#9FA99D] hover:text-[#EBE7DF]"
            >
              Reporting Flow
            </Link>
            <Link
              href="#impact"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base text-[#9FA99D] hover:text-[#EBE7DF]"
            >
              Civic Impact
            </Link>
            <div className="pt-4 border-t border-[#333D35] flex flex-col gap-3">
              <Link
                href="/auth/login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-base text-[#9FA99D] hover:text-[#EBE7DF]"
              >
                Sign In
              </Link>
              <Link
                href="/auth/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center text-xs uppercase tracking-wider py-3 bg-[#232B25] border border-[#333D35] text-[#EBE7DF]"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ── Section 1: Cinematic Full-Bleed Hero ── */}
      <section className="relative min-h-[92vh] flex items-center pt-24 pb-16 overflow-hidden border-b border-[#333D35]/50">
        {/* Full-bleed background documentary photography */}
        <div className="absolute inset-0 z-0">
          <Image
            src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=2400&q=85"
            alt="Urban waste sorting and community recycling stewardship"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-35 filter saturate-75"
          />
          {/* Deep loam atmospheric gradient scrim */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#161D18] via-[#161D18]/85 to-[#161D18]/40" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161D18] via-transparent to-[#161D18]/60" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 w-full">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-end">
            {/* Hero Left: Editorial Statement & Primary Action */}
            <div className="lg:col-span-7 space-y-8">
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl text-[#EBE7DF] tracking-tight leading-[1.12]">
                Clean streets are built together, ward by ward.
              </h1>

              <p className="text-[#9FA99D] text-lg sm:text-xl font-normal leading-relaxed max-w-2xl">
                A hyperlocal civic platform uniting residents, informal waste pickers,
                and recyclers into a transparent municipal chain.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <Link
                  href="/auth/signup"
                  className="px-8 py-4 bg-[#EBE7DF] text-[#161D18] font-medium text-sm hover:bg-[#DCD7CD] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EBE7DF]"
                >
                  Report your first pickup
                </Link>
                <Link
                  href="#features"
                  className="text-sm text-[#9FA99D] hover:text-[#EBE7DF] border-b border-[#333D35] pb-1 transition-colors"
                >
                  Explore the ecosystem
                </Link>
              </div>
            </div>

            {/* Hero Right: Single Orchestrated Motion Moment (15-Second Report Flow) */}
            <div className="lg:col-span-5 w-full">
              <div className="bg-[#232B25]/90 border border-[#333D35] p-6 shadow-2xl backdrop-blur-sm">
                <div className="flex items-center justify-between pb-4 border-b border-[#333D35]">
                  <span className="text-xs uppercase tracking-wider text-[#9FA99D]">
                    Live Report Sequence
                  </span>
                  <span className="text-xs text-[#9FA99D]">
                    Ward 174, Bengaluru
                  </span>
                </div>

                {/* Simulated live capture & classification */}
                <div className="mt-4 space-y-4">
                  {/* Photo frame with scanner crosshair */}
                  <div className="relative h-44 w-full bg-[#161D18] border border-[#333D35] overflow-hidden">
                    <Image
                      src="https://images.unsplash.com/photo-1528323273322-d81458248d40?auto=format&fit=crop&w=800&q=80"
                      alt="Captured recyclable packaging on street"
                      fill
                      sizes="(max-width: 768px) 100vw, 400px"
                      className="object-cover opacity-80"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#161D18] via-transparent to-transparent" />

                    {/* Step 0 indicator */}
                    <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#161D18]/85 border border-[#333D35] px-2.5 py-1">
                      <Camera className="w-3.5 h-3.5 text-[#9FA99D]" />
                      <span className="text-[11px] text-[#EBE7DF]">
                        Snapshot Captured
                      </span>
                    </div>

                    {/* Bounding box simulation appearing on Step 1 */}
                    <div
                      className={`absolute inset-6 border border-[#4A7A8C]/80 bg-[#4A7A8C]/10 transition-opacity duration-700 ${
                        flowStep >= 1 ? "opacity-100" : "opacity-0"
                      }`}
                    >
                      <span
                        className="absolute -top-2.5 left-2 px-1.5 py-0.5 text-[10px] text-white"
                        style={{ backgroundColor: "#4A7A8C" }}
                      >
                        Plastic · 94%
                      </span>
                    </div>
                  </div>

                  {/* Classification tags */}
                  <div
                    className={`space-y-2 transition-all duration-500 ${
                      flowStep >= 1 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#9FA99D]">Stream Detection</span>
                      <span className="text-[#EBE7DF]">Computer Vision</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span
                        className="text-[11px] font-medium px-2.5 py-1 text-white"
                        style={{ backgroundColor: "#4A7A8C" }}
                      >
                        Plastic (Rigid HDPE)
                      </span>
                      <span
                        className="text-[11px] font-medium px-2.5 py-1 text-white"
                        style={{ backgroundColor: "#987352" }}
                      >
                        Cardboard (Corrugated)
                      </span>
                    </div>
                  </div>

                  {/* Geo-location routing */}
                  <div
                    className={`pt-3 border-t border-[#333D35] transition-all duration-500 ${
                      flowStep >= 2 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-[#EBE7DF] mt-0.5 flex-shrink-0" />
                      <div className="text-xs">
                        <div className="text-[#EBE7DF] font-medium">
                          14th Main Rd, Sector 4, HSR Layout
                        </div>
                        <div className="text-[#9FA99D]">
                          Dispatched to Zone 3 Collector Fleet
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Verification & points */}
                  <div
                    className={`pt-3 border-t border-[#333D35] flex items-center justify-between transition-all duration-500 ${
                      flowStep >= 3 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#5B7B54]" />
                      <span className="text-xs text-[#EBE7DF]">
                        Verified & Logged
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#161D18] border border-[#333D35]">
                      <Coins className="w-3.5 h-3.5 text-[#A89874]" />
                      <span className="text-xs font-serif text-[#EBE7DF]">
                        +25 Civic Karma
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 2: Editorial Statement (Context & Mission) ── */}
      <section className="py-24 lg:py-32 border-b border-[#333D35]/50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-16">
            <div className="lg:col-span-7">
              <p className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#EBE7DF] font-normal leading-snug">
                India generates over 62 million tonnes of municipal solid waste
                every year. 70% is collected, but less than 30% is ever treated.
                The missing link is not capacity—it is hyperlocal coordination.
              </p>
            </div>
            <div className="lg:col-span-5 space-y-6 text-[#9FA99D] text-base leading-relaxed">
              <p>
                In every urban ward, informal waste pickers and dry waste collection
                centres divert thousands of kilograms of recyclable materials each
                week without formal routing, fair salvage pricing, or digital
                accountability.
              </p>
              <p>
                The Neighborhood Sustainability Hub bridges this gap. By giving
                residents an immediate photo-reporting channel and collectors
                guaranteed digital claims, we transform everyday waste reports into
                verifiable civic infrastructure.
              </p>
            </div>
          </div>

          {/* Documentary Photography Frame */}
          <div className="mt-16 relative h-[380px] sm:h-[480px] w-full border border-[#333D35] overflow-hidden">
            <Image
              src="https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=1800&q=85"
              alt="Hands systematically sorting collected materials by polymer and pulp grade"
              fill
              sizes="(max-width: 1200px) 100vw, 1200px"
              className="object-cover filter contrast-95"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#161D18] via-transparent to-transparent opacity-60" />
            <div className="absolute bottom-6 left-6 right-6 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-2 text-xs text-[#EBE7DF]">
              <span className="font-serif italic text-sm">
                Material Recovery Facility · Dry Waste Sorting Line
              </span>
              <span className="text-[#9FA99D]">
                Bengaluru Municipal Ward Network
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 3: Features / The Three Pillars (#features) ── */}
      {/* Editorial image-plus-text story blocks mirroring Tengile's accommodation suites */}
      <section id="features" className="py-24 lg:py-36 border-b border-[#333D35]/50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 space-y-28 lg:space-y-36">
          {/* Section Introduction */}
          <div className="max-w-3xl space-y-4">
            <h2 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
              An ecosystem built for three distinct civic actors.
            </h2>
            <p className="text-[#9FA99D] text-base sm:text-lg leading-relaxed">
              Waste management fails when platforms serve only residents or only
              municipalities. NHS operates as a balanced triangle connecting citizens,
              informal collectors, and certified recyclers.
            </p>
          </div>

          {/* Pillar 1: AI Classification & Stream Sorting */}
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <div className="lg:col-span-6 relative h-[400px] sm:h-[460px] border border-[#333D35] overflow-hidden order-2 lg:order-1">
              <Image
                src="https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=1200&q=80"
                alt="Detailed stream sorting across paper, plastic, and cardboard"
                fill
                sizes="(max-width: 1024px) 100vw, 550px"
                className="object-cover"
              />
            </div>
            <div className="lg:col-span-6 space-y-6 order-1 lg:order-2">
              <div className="text-xs uppercase tracking-widest text-[#9FA99D]">
                Pillar 01
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl text-[#EBE7DF] leading-snug">
                Automated computer vision across seven waste streams.
              </h3>
              <p className="text-[#9FA99D] text-base leading-relaxed">
                Residents snap a photo of discarded items. Our lightweight vision model
                classifies the pile across seven distinct municipal streams, calculating
                estimated weight and contamination risk in under two seconds.
              </p>

              {/* Functional 7-category waste system preview */}
              <div className="pt-4 border-t border-[#333D35] space-y-3">
                <div className="text-xs text-[#9FA99D]">
                  Standardized material taxonomy:
                </div>
                <div className="flex flex-wrap gap-2">
                  {WASTE_CATEGORIES.map((cat) => (
                    <span
                      key={cat.name}
                      className="text-xs px-3 py-1 text-white font-medium"
                      style={{ backgroundColor: cat.color }}
                      title={cat.desc}
                    >
                      {cat.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Pillar 2: Informal Collector Integration */}
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="text-xs uppercase tracking-widest text-[#9FA99D]">
                Pillar 02
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl text-[#EBE7DF] leading-snug">
                Direct dispatch and dignified livelihoods for waste pickers.
              </h3>
              <p className="text-[#9FA99D] text-base leading-relaxed">
                Informal waste collectors are the backbone of Indian urban recycling.
                NHS gives registered collectors an SMS/WhatsApp-friendly dispatch view
                showing verified pickups along their usual beat, cutting dead transit
                time and eliminating middleman markups.
              </p>
              <ul className="space-y-3 text-sm text-[#9FA99D] pt-2">
                <li className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#EBE7DF] flex-shrink-0" />
                  <span>Guaranteed minimum salvage price per kilogram</span>
                </li>
                <li className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#EBE7DF] flex-shrink-0" />
                  <span>Transparent digital receipts logged at ward collection points</span>
                </li>
              </ul>
            </div>
            <div className="lg:col-span-6 relative h-[400px] sm:h-[460px] border border-[#333D35] overflow-hidden">
              <Image
                src="https://images.unsplash.com/photo-1584467735815-f778f274e296?auto=format&fit=crop&w=1200&q=80"
                alt="Waste collection vehicle and route logistics on Indian neighborhood street"
                fill
                sizes="(max-width: 1024px) 100vw, 550px"
                className="object-cover"
              />
            </div>
          </div>

          {/* Pillar 3: Ward SLA & Municipal Transparency */}
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <div className="lg:col-span-6 relative h-[400px] sm:h-[460px] border border-[#333D35] overflow-hidden order-2 lg:order-1">
              <Image
                src="https://images.unsplash.com/photo-1569336415962-a4bd9f69cd83?auto=format&fit=crop&w=1200&q=80"
                alt="Urban street grid and municipal ward coordination map view"
                fill
                sizes="(max-width: 1024px) 100vw, 550px"
                className="object-cover"
              />
            </div>
            <div className="lg:col-span-6 space-y-6 order-1 lg:order-2">
              <div className="text-xs uppercase tracking-widest text-[#9FA99D]">
                Pillar 03
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl text-[#EBE7DF] leading-snug">
                Ward-level SLA resolution and open municipal audit trails.
              </h3>
              <p className="text-[#9FA99D] text-base leading-relaxed">
                Reports do not disappear into a black box. Every report carries a
                strict 24-hour service-level agreement. Corporators, ward committee
                members, and residents track resolution times and diversion metrics
                on an open, tamper-evident dashboard.
              </p>
              <div className="pt-2">
                <Link
                  href="/auth/signup"
                  className="text-sm font-medium text-[#EBE7DF] border-b border-[#333D35] pb-1 hover:border-[#EBE7DF] transition-colors"
                >
                  View live ward performance metrics
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 4: How It Works (#how-it-works) ── */}
      {/* Horizontal documentary filmstrip format (not boxed cards) */}
      <section id="how-it-works" className="py-24 lg:py-36 border-b border-[#333D35]/50 bg-[#19211B]">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="max-w-2xl space-y-4 mb-20">
            <h2 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
              From street corner to verified recycling.
            </h2>
            <p className="text-[#9FA99D] text-base leading-relaxed">
              Three quiet steps connect an unsegregated pile to certified recycling
              facilities within twenty-four hours.
            </p>
          </div>

          {/* Documentary 3-step filmstrip */}
          <div className="grid md:grid-cols-3 gap-8 lg:gap-10">
            {/* Step 1 */}
            <div className="space-y-6">
              <div className="relative h-64 border border-[#333D35] overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?auto=format&fit=crop&w=800&q=80"
                  alt="Resident snapping waste photo on mobile device"
                  fill
                  sizes="(max-width: 768px) 100vw, 350px"
                  className="object-cover"
                />
                <span className="absolute top-4 left-4 font-serif text-2xl text-[#EBE7DF] bg-[#161D18]/90 px-3 py-1 border border-[#333D35]">
                  01
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-xl text-[#EBE7DF]">
                  Photograph and Geotag
                </h3>
                <p className="text-sm text-[#9FA99D] leading-relaxed">
                  Open the web app, snap the waste item or corner pile. The camera
                  records precise GPS coordinates and runs onboard classification.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="space-y-6">
              <div className="relative h-64 border border-[#333D35] overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=800&q=80"
                  alt="Map pin and routing network"
                  fill
                  sizes="(max-width: 768px) 100vw, 350px"
                  className="object-cover"
                />
                <span className="absolute top-4 left-4 font-serif text-2xl text-[#EBE7DF] bg-[#161D18]/90 px-3 py-1 border border-[#333D35]">
                  02
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-xl text-[#EBE7DF]">
                  Algorithmic Dispatch
                </h3>
                <p className="text-sm text-[#9FA99D] leading-relaxed">
                  The pickup is grouped with nearby reports and routed to the nearest
                  active collector, factoring in vehicle capacity and material stream.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="space-y-6">
              <div className="relative h-64 border border-[#333D35] overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1604187351574-c75ca79f5807?auto=format&fit=crop&w=800&q=80"
                  alt="Sorted clean recyclable bundles weighed and certified"
                  fill
                  sizes="(max-width: 768px) 100vw, 350px"
                  className="object-cover"
                />
                <span className="absolute top-4 left-4 font-serif text-2xl text-[#EBE7DF] bg-[#161D18]/90 px-3 py-1 border border-[#333D35]">
                  03
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-xl text-[#EBE7DF]">
                  Weigh-In and Settlement
                </h3>
                <p className="text-sm text-[#9FA99D] leading-relaxed">
                  Materials arrive at the Dry Waste Collection Centre, certified by
                  weight. Payouts credit immediately to the collector, while residents
                  earn civic points.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 5: Quiet Pull-Quote (Mirroring Tengile's NatGeo Quote) ── */}
      <section className="py-24 lg:py-32 border-b border-[#333D35]/50 bg-[#232B25]/50">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 text-center space-y-8">
          <blockquote className="font-serif text-2xl sm:text-3xl lg:text-4xl text-[#EBE7DF] font-normal leading-relaxed italic">
            “When waste collection is treated as shared civic infrastructure rather
            than an invisible burden, entire neighborhoods transform in months, not
            decades.”
          </blockquote>
          <div className="space-y-1">
            <div className="text-sm text-[#EBE7DF] font-medium">
              Dr. Arvind V.
            </div>
            <div className="text-xs text-[#9FA99D]">
              Urban Governance Fellow · Bengaluru Civic Forum
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 6: Civic Impact & Community (#impact) ── */}
      <section id="impact" className="py-24 lg:py-36 border-b border-[#333D35]/50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-8">
              <h2 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
                Measurable ecological progress across active wards.
              </h2>
              <p className="text-[#9FA99D] text-base leading-relaxed">
                Real environmental change is not measured in app downloads, but in
                tonnes diverted from overflowing landfills and hours saved for municipal
                crews.
              </p>

              {/* Quiet, grounded metrics (not neon stat boxes) */}
              <div className="space-y-6 pt-4 border-t border-[#333D35]">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[#9FA99D]">Verified Pickups</span>
                  <span className="font-serif text-2xl text-[#EBE7DF]">10,480+</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[#9FA99D]">24-Hour Resolution SLA</span>
                  <span className="font-serif text-2xl text-[#EBE7DF]">95.2%</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[#9FA99D]">Material Diverted</span>
                  <span className="font-serif text-2xl text-[#EBE7DF]">2,410 tonnes</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-[#9FA99D]">Participating Collectors</span>
                  <span className="font-serif text-2xl text-[#EBE7DF]">450+ informal stewards</span>
                </div>
                <p className="text-[11px] text-[#9FA99D]/70 italic pt-1">
                  * Pilot demonstration benchmarks across Bengaluru municipal trial wards.
                </p>
              </div>

              {/* SDG Alignment note */}
              <div className="pt-6 border-t border-[#333D35] text-xs text-[#9FA99D] space-y-1">
                <div className="text-[#EBE7DF]">United Nations SDG Alignment:</div>
                <p>
                  Goal 11: Sustainable Cities and Communities · Goal 12: Responsible
                  Consumption and Production.
                </p>
              </div>
            </div>

            {/* Photographic Montage of Community Impact */}
            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
              <div className="relative h-72 border border-[#333D35] overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=800&q=80"
                  alt="Community volunteers participating in street cleanup drive"
                  fill
                  sizes="(max-width: 768px) 100vw, 300px"
                  className="object-cover"
                />
              </div>
              <div className="relative h-72 border border-[#333D35] overflow-hidden">
                <Image
                  src="https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=800&q=80"
                  alt="Restored lush canopy in clean urban neighborhood park"
                  fill
                  sizes="(max-width: 768px) 100vw, 300px"
                  className="object-cover"
                />
              </div>
              <div className="relative h-72 border border-[#333D35] overflow-hidden sm:col-span-2">
                <Image
                  src="https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=1200&q=80"
                  alt="Clean sorting facility and recyclable transport in operation"
                  fill
                  sizes="(max-width: 1024px) 100vw, 600px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Section 7: Closing Call to Stewardship ── */}
      <section className="py-24 lg:py-32 border-b border-[#333D35]/50 bg-[#161D18]">
        <div className="max-w-4xl mx-auto px-6 sm:px-8 text-center space-y-8">
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-5xl text-[#EBE7DF] tracking-tight">
            Begin stewardship in your neighborhood.
          </h2>
          <p className="text-[#9FA99D] text-lg leading-relaxed max-w-2xl mx-auto">
            Join thousands of residents, waste collectors, and recycling partners
            turning everyday street reports into clean, sustainable wards.
          </p>
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-5">
            <Link
              href="/auth/signup"
              className="w-full sm:w-auto px-8 py-4 bg-[#EBE7DF] text-[#161D18] font-medium text-sm hover:bg-[#DCD7CD] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EBE7DF]"
            >
              Report your first pickup
            </Link>
            <Link
              href="/auth/login"
              className="w-full sm:w-auto px-8 py-4 bg-[#232B25] hover:bg-[#2A342D] border border-[#333D35] text-[#EBE7DF] text-sm transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
            >
              Access your ward portal
            </Link>
          </div>
        </div>
      </section>

      {/* ── Section 8: Full Sitemap Footer (Mirroring Tengile's Architecture) ── */}
      <footer className="bg-[#121714] text-[#9FA99D] pt-20 pb-16">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          {/* Main Footer Sitemap Grid */}
          <div className="grid grid-cols-2 md:grid-cols-12 gap-10 lg:gap-12 pb-16 border-b border-[#333D35]/60">
            {/* Brand & Mission Statement */}
            <div className="col-span-2 md:col-span-4 space-y-4">
              <span className="font-serif text-xl text-[#EBE7DF] block">
                Neighborhood Sustainability Hub
              </span>
              <p className="text-sm text-[#9FA99D] leading-relaxed max-w-sm">
                Open civic infrastructure for hyperlocal waste management, informal
                sector dignity, and municipal accountability across urban India.
              </p>
              <div className="pt-2 text-xs text-[#9FA99D]">
                <div>Headquarters: 4th Block, Koramangala</div>
                <div>Bengaluru, Karnataka 560034</div>
                <div className="pt-1 text-[#EBE7DF]">
                  contact@neighborhood-sustainability.org
                </div>
              </div>
            </div>

            {/* Column 1: Platform */}
            <div className="col-span-1 md:col-span-2 space-y-3">
              <div className="text-xs uppercase tracking-wider text-[#EBE7DF] font-medium">
                Platform
              </div>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link href="/auth/signup" className="hover:text-[#EBE7DF] transition-colors">
                    Report Waste
                  </Link>
                </li>
                <li>
                  <Link href="/auth/signup" className="hover:text-[#EBE7DF] transition-colors">
                    Collector Dispatch
                  </Link>
                </li>
                <li>
                  <Link href="/auth/signup" className="hover:text-[#EBE7DF] transition-colors">
                    Recycler Intake
                  </Link>
                </li>
                <li>
                  <Link href="#features" className="hover:text-[#EBE7DF] transition-colors">
                    Stream Taxonomy
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 2: Civic Wards */}
            <div className="col-span-1 md:col-span-2 space-y-3">
              <div className="text-xs uppercase tracking-wider text-[#EBE7DF] font-medium">
                Active Wards
              </div>
              <ul className="space-y-2.5 text-xs">
                <li className="text-[#9FA99D]">Koramangala (Ward 151)</li>
                <li className="text-[#9FA99D]">HSR Layout (Ward 174)</li>
                <li className="text-[#9FA99D]">Indiranagar (Ward 112)</li>
                <li className="text-[#9FA99D]">Jayanagar (Ward 153)</li>
                <li className="text-[#9FA99D]">Whitefield (Ward 84)</li>
              </ul>
            </div>

            {/* Column 3: Stakeholders */}
            <div className="col-span-1 md:col-span-2 space-y-3">
              <div className="text-xs uppercase tracking-wider text-[#EBE7DF] font-medium">
                Stakeholders
              </div>
              <ul className="space-y-2.5 text-xs">
                <li>
                  <Link href="/auth/signup" className="hover:text-[#EBE7DF] transition-colors">
                    Resident Portal
                  </Link>
                </li>
                <li>
                  <Link href="/auth/signup" className="hover:text-[#EBE7DF] transition-colors">
                    Collector Network
                  </Link>
                </li>
                <li>
                  <Link href="/auth/signup" className="hover:text-[#EBE7DF] transition-colors">
                    Recycling Centers
                  </Link>
                </li>
                <li>
                  <Link href="/auth/login" className="hover:text-[#EBE7DF] transition-colors">
                    Municipal Officers
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 4: Newsletter / Ward Notifications */}
            <div className="col-span-1 md:col-span-2 space-y-3">
              <div className="text-xs uppercase tracking-wider text-[#EBE7DF] font-medium">
                Ward Updates
              </div>
              <p className="text-xs text-[#9FA99D] leading-relaxed">
                Receive monthly diversion reports and new ward onboarding alerts.
              </p>
              <form
                onSubmit={(e) => e.preventDefault()}
                className="space-y-2 pt-1"
              >
                <input
                  type="email"
                  placeholder="name@neighborhood.org"
                  className="w-full text-xs px-3 py-2 bg-[#161D18] border border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/60 focus:outline-none focus:border-[#EBE7DF]"
                  aria-label="Email address for ward updates"
                />
                <button
                  type="submit"
                  className="w-full text-xs py-2 bg-[#232B25] hover:bg-[#2A342D] border border-[#333D35] text-[#EBE7DF] transition-colors"
                >
                  Subscribe
                </button>
              </form>
            </div>
          </div>

          {/* Bottom Bar: Copyright, Open Data & Photography Credits */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9FA99D]/70">
            <div>
              © {new Date().getFullYear()} Neighborhood Sustainability Hub. Open civic infrastructure.
            </div>
            <div className="flex items-center gap-6">
              <span>Open Data Attribution: BBMP & CPCB Civic Datasets</span>
              <span>Photography: Unsplash Open License</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
