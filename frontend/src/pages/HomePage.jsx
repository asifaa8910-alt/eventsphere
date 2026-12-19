import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus, ArrowRight, Music, Search, MapPin, Clock, X,
  ChevronRight, Building2, Calendar, Users, ShieldCheck,
  Code2, Cpu, CheckCircle2, Award
} from 'lucide-react';
import api from '../services/api.js';
import Modal from '../components/ui/Modal.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import { getEventStatusClass } from '../utils/ui.js';

const INITIAL_CLUB_FORM = {
  name: '',
  code: '',
  category: 'Technical & Innovation Club',
  contact_email: '',
  lead_name: '',
  description: '',
  logo_url: ''
};

const KPI_ITEMS = [
  { value: '25,000+', label: 'Sartaaj Fest Crowd', icon: Music },
  { value: '100+', label: 'LPU Student Clubs', icon: Users },
  { value: '5,400+', label: 'Verified Duty Hours', icon: Clock },
  { value: '100%', label: 'SHA-256 DL Slips', icon: ShieldCheck }
];

const HERO_BOARD_ROWS = [
  { shift: 'Main Stage Audio & Console', team: '4 Marshals', status: 'Checked In', tone: 'bg-camp-pulse text-white', initials: ['RS', 'AD'], time: '2m ago' },
  { shift: 'Gate 1 Delegate Desk', team: '6 Volunteers', status: 'Matched 98%', tone: 'bg-camp-cream text-camp-ember', initials: ['PV', 'SP'], time: '6m ago' },
  { shift: 'VIP Lounge & Protocol', team: '3 Leads', status: 'DL Verified', tone: 'bg-camp-fog text-camp-ink', initials: ['VR', 'HK'], time: '12m ago' }
];

const getClubIcon = (code = '') => {
  if (code.includes('CODING')) return Code2;
  if (code.includes('ROBOT')) return Cpu;
  if (code.includes('CULTUR')) return Music;
  if (code === 'DSO') return Award;
  return Building2;
};

export default function HomePage({ onSelectRole }) {
  const [events, setEvents] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddClubModal, setShowAddClubModal] = useState(false);
  const [submittingClub, setSubmittingClub] = useState(false);
  const [clubForm, setClubForm] = useState(INITIAL_CLUB_FORM);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    Promise.all([api.getEvents(), api.getDepartments()])
      .then(([eventsRes, clubsRes]) => {
        if (eventsRes.success) setEvents(eventsRes.data);
        if (clubsRes.success) setClubs(clubsRes.data);
      })
      .catch(err => setFeedback({ type: 'error', message: `Failed to load campus data: ${err.message}` }));
  }, []);

  const handleCreateClub = async (e) => {
    e.preventDefault();
    if (!clubForm.name.trim() || !clubForm.code.trim()) {
      setFeedback({ type: 'error', message: 'Please enter both club name and short code.' });
      return;
    }

    setSubmittingClub(true);
    try {
      const res = await api.createDepartment(clubForm);
      if (res.success) {
        setFeedback({ type: 'success', message: `Club "${clubForm.name}" registered successfully.` });
        setShowAddClubModal(false);
        setClubForm(INITIAL_CLUB_FORM);
        const clubsRes = await api.getDepartments();
        if (clubsRes.success) setClubs(clubsRes.data);
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Failed to add club: ${err.message}` });
    } finally {
      setSubmittingClub(false);
    }
  };

  const sartaajEvent = events.find(e => e.id === 'evt-sartaaj-live') || events[0];
  const otherEvents = events.filter(e => e.id !== sartaajEvent?.id);

  const filteredClubs = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return clubs.filter(c => {
      const matchesCat = selectedCategory === 'ALL' || c.category?.toLowerCase().includes(selectedCategory.toLowerCase()) || c.code?.includes(selectedCategory);
      const matchesSearch = !q || c.name?.toLowerCase().includes(q) || c.code?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [clubs, selectedCategory, searchQuery]);

  return (
    <div className="space-y-16 pb-12 animate-fade-up relative">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. SUNLIT EDITORIAL HERO WITH PAINT SPLASH ACCENTS & APP PREVIEW FRAME */}
      <section className="relative overflow-hidden py-6 sm:py-10">
        {/* Decorative Paint Splashes clipped at viewport edges */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 260"
          className="hidden lg:block pointer-events-none absolute -left-8 top-4 w-36 h-52 opacity-90"
        >
          <path d="M24,42 C68,18 118,46 96,94 C78,132 138,154 92,196 C54,230 12,188 18,132 Z" fill="rgb(var(--color-campfire-orange))" fillOpacity="0.16" />
          <circle cx="116" cy="54" r="10" fill="rgb(var(--color-campfire-orange))" fillOpacity="0.28" />
          <circle cx="88" cy="218" r="7" fill="rgb(var(--color-ember-brown))" fillOpacity="0.16" />
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 180 260"
          className="hidden lg:block pointer-events-none absolute -right-8 bottom-4 w-36 h-52 opacity-90"
        >
          <path d="M150,36 C106,18 68,62 92,108 C112,148 56,174 102,216 C140,248 172,198 164,132 Z" fill="rgb(var(--color-campfire-orange))" fillOpacity="0.14" />
          <circle cx="58" cy="186" r="11" fill="rgb(var(--color-campfire-orange))" fillOpacity="0.24" />
        </svg>

        <div className="relative space-y-10">
          <div className="text-center max-w-4xl mx-auto space-y-5">
            {/* Campfire Orange Notification Pill */}
            <div className="inline-flex items-center gap-2 rounded-full bg-camp-orange text-white px-4 py-1.5 text-[13px] font-medium shadow-camp-chip">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-semibold tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-white" aria-hidden="true"></span>
                NEW
              </span>
              <span>Lovely Professional University • Event Operations</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-semibold tracking-[-1.8px] leading-[1.04] text-camp-ink">
              Orchestrate mega-fests with EventSphere
            </h1>

            <p className="text-base sm:text-[18px] font-normal text-camp-slate max-w-2xl mx-auto leading-[1.56]">
              A calm, structured workforce workspace for university events, student clubs, shift matching, and SHA-256 verified Duty Leave slips.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button type="button" onClick={() => onSelectRole('EVENT_COORDINATOR')} className="btn-primary group">
                <span>Launch Operations Console</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onSelectRole('VOLUNTEER')} className="btn-secondary group">
                <span>Student Volunteer Portal</span>
                <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => setShowAddClubModal(true)} className="btn-secondary">
                <Plus className="w-4 h-4 text-camp-orange" aria-hidden="true" />
                <span>Register New Club</span>
              </button>
            </div>
          </div>

          {/* App Preview Frame */}
          <div className="bg-camp-paper rounded-xl shadow-camp-sm border border-camp-linen overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-camp-linen bg-camp-fog/60">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-camp-alert/70"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-camp-orange/80"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-camp-pulse/80"></span>
                </div>
                <span className="text-xs font-medium text-camp-slate ml-2">EventSphere — Live Campus Shift Feed</span>
              </div>
              <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">OPTIMAL • 98% Fill</span>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-2.5">
                {HERO_BOARD_ROWS.map((row, idx) => (
                  <div
                    key={row.shift}
                    className={`bg-camp-paper rounded-xl border border-camp-linen p-4 flex flex-wrap items-center justify-between gap-3 transition-all duration-200 hover:bg-camp-fog/60 animate-fade-up stagger-${idx + 1}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex -space-x-2 shrink-0" aria-hidden="true">
                        {row.initials.map(init => (
                          <span key={init} className="w-7 h-7 rounded-full bg-camp-cream border-2 border-camp-paper text-[11px] font-semibold text-camp-ember flex items-center justify-center">
                            {init}
                          </span>
                        ))}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-camp-ink truncate">{row.shift}</div>
                        <div className="text-xs text-camp-slate">{row.team}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className={`pill-camp ${row.tone}`}>{row.status}</span>
                      <span className="text-xs text-camp-ash font-mono">{row.time}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-4 bg-camp-fog rounded-xl p-4 sm:p-5 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-[0.3px] text-camp-slate">Campus Snapshot</div>
                <div className="grid grid-cols-2 gap-3">
                  {KPI_ITEMS.map(({ value, label, icon: Icon }) => (
                    <div key={label} className="bg-camp-paper rounded-lg p-3 shadow-camp-chip">
                      <Icon className="w-4 h-4 text-camp-slate mb-1.5" aria-hidden="true" />
                      <div className="font-semibold text-lg text-camp-ink leading-tight">{value}</div>
                      <div className="text-[11px] text-camp-slate mt-0.5">{label}</div>
                    </div>
                  ))}
                </div>
                <div className="pt-1 flex items-center justify-between text-xs text-camp-stone">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-camp-pulse" aria-hidden="true" />
                    CP-SAT Fairness Active
                  </span>
                  <span className="font-mono text-[11px] text-camp-ash">SHA-256</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. RECENT LANDMARK EVENTS */}
      <section className="space-y-7" aria-labelledby="recent-events-heading">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3">
          <div>
            <span className="pill-camp bg-camp-cream text-camp-ember mb-2">Campus Live Track</span>
            <h2 id="recent-events-heading" className="text-[26px] sm:text-[29px] font-semibold tracking-[-0.52px] leading-[1.2] text-camp-ink">
              Recent Landmark Events at LPU
            </h2>
          </div>
          <p className="text-[15px] text-camp-slate max-w-md">
            Grand cultural fests, star nights, and technical conclaves coordinated end-to-end via EventSphere.
          </p>
        </div>

        {sartaajEvent && (
          <article className="group card-camp card-interactive p-0 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 h-72 sm:h-80 lg:h-[390px] p-4">
                <div className="relative h-full w-full overflow-hidden rounded-lg bg-camp-fog">
                  <img
                    src={sartaajEvent.banner_url || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80'}
                    alt={`${sartaajEvent.title} stage showcase`}
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                    <span className="pill-camp bg-camp-orange text-white shadow-camp-chip">
                      <Music className="w-3 h-3 mr-1" aria-hidden="true" />
                      Mega Musical Night
                    </span>
                    <span className="pill-camp bg-camp-paper text-camp-ink shadow-camp-chip">25,000+ Attendees</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
                <div className="flex items-center space-x-2 text-xs font-medium text-camp-stone uppercase tracking-[0.3px]">
                  <Building2 className="w-4 h-4 text-camp-orange" aria-hidden="true" />
                  <span>Division of Student Organization (DSO) & DSW Showcase</span>
                </div>

                <h3 className="text-2xl sm:text-[26px] font-semibold tracking-[-0.37px] text-camp-ink leading-snug">
                  {sartaajEvent.title}
                </h3>

                <p className="text-[15px] text-camp-slate leading-[1.6]">{sartaajEvent.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-camp-graphite">
                  <div className="flex items-center space-x-2.5 bg-camp-fog p-3 rounded-lg">
                    <MapPin className="w-4 h-4 text-camp-slate shrink-0" aria-hidden="true" />
                    <span className="truncate">{sartaajEvent.venue_name}</span>
                  </div>
                  <div className="flex items-center space-x-2.5 bg-camp-fog p-3 rounded-lg">
                    <Clock className="w-4 h-4 text-camp-slate shrink-0" aria-hidden="true" />
                    <span>{new Date(sartaajEvent.start_date).toLocaleDateString()} • Live Sufi Symphony</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="pill-camp bg-camp-cream text-camp-ember">320+ Volunteer Marshals</span>
                  <span className="pill-camp bg-camp-fog text-camp-graphite">Stage Sound & Lighting Crew</span>
                  <span className="pill-camp bg-camp-fog text-camp-graphite">100% Verified DL Slips</span>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => onSelectRole('EVENT_COORDINATOR')} className="btn-primary group/btn">
                    <span>View Workforce Roster</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover/btn:translate-x-1" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => onSelectRole('VOLUNTEER')} className="btn-secondary">
                    Download Sartaaj DL Slip
                  </button>
                </div>
              </div>
            </div>
          </article>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {otherEvents.map(event => (
            <article key={event.id} className="group card-camp card-interactive p-0 overflow-hidden flex flex-col justify-between">
              {event.banner_url && (
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-camp-fog">
                  <img
                    src={event.banner_url}
                    alt={`${event.title} banner`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <span className={`pill-camp absolute top-3 left-3 shadow-camp-chip ${getEventStatusClass(event.status)}`}>
                    {event.status?.replace('_', ' ')}
                  </span>
                  <span className="pill-camp absolute bottom-3 right-3 bg-camp-paper/95 text-camp-ink shadow-camp-chip inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-camp-slate" aria-hidden="true" />
                    {new Date(event.start_date).toLocaleDateString()}
                  </span>
                </div>
              )}

              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <h3 className="text-[20px] font-semibold tracking-[-0.3px] text-camp-ink leading-snug">
                    {event.title}
                  </h3>
                  <p className="text-[15px] text-camp-slate line-clamp-2 leading-relaxed">{event.description}</p>
                  <div className="flex items-center space-x-2 text-sm text-camp-graphite pt-1">
                    <MapPin className="w-4 h-4 text-camp-slate shrink-0" aria-hidden="true" />
                    <span className="truncate">{event.venue_name}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-camp-linen flex justify-between items-center">
                  <span className="text-sm text-camp-slate font-medium inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4" aria-hidden="true" />
                    {event.attendees_count || '5,000+ Attendees'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectRole('EVENT_COORDINATOR')}
                    className="btn-secondary !px-3.5 !py-1.5 !text-xs group/link"
                  >
                    <span>Operations Console</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-0.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. LPU CLUBS & STUDENT ORGANIZATIONS DIRECTORY */}
      <section className="space-y-7" aria-labelledby="clubs-heading">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-5 border-b border-camp-linen">
          <div>
            <span className="pill-camp bg-camp-cream text-camp-ember mb-2">Campus Ecosystem</span>
            <h2 id="clubs-heading" className="text-[26px] sm:text-[29px] font-semibold tracking-[-0.52px] leading-[1.2] text-camp-ink">
              Student Organizations & Clubs
            </h2>
            <p className="text-[15px] text-camp-slate mt-1">
              Featuring DSO, DSW, Coding Blocks, Robotics, and university technical councils.
            </p>
          </div>

          <button type="button" onClick={() => setShowAddClubModal(true)} className="btn-primary shrink-0">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add New Club</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter clubs by category">
            {[
              { id: 'ALL', label: 'All Organizations' },
              { id: 'DSO', label: 'DSO (Division of Student Org)' },
              { id: 'DSW', label: 'DSW (Student Welfare)' },
              { id: 'Technical', label: 'Coding & Tech' },
              { id: 'Cultural', label: 'Cultural & Arts' }
            ].map(cat => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={selectedCategory === cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-camp-ink text-camp-inkText shadow-camp-chip'
                    : 'bg-camp-paper text-camp-slate border border-camp-linen hover:bg-camp-fog hover:text-camp-ink'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <label htmlFor="club-search" className="sr-only">Search clubs by name or code</label>
            <Search className="w-4 h-4 text-camp-ash absolute left-3.5 top-3" aria-hidden="true" />
            <input
              id="club-search"
              type="search"
              placeholder="Search club name or code..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-camp !pl-10"
            />
          </div>
        </div>

        {filteredClubs.length === 0 ? (
          <div className="card-camp text-center py-12 space-y-2 border border-camp-linen">
            <Building2 className="w-9 h-9 text-camp-ash mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-camp-ink">No matching clubs found</p>
            <p className="text-sm text-camp-slate">Try clearing your search or selecting another category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClubs.map(club => {
              const ClubIcon = getClubIcon(club.code);
              return (
                <article
                  key={club.id}
                  className="group card-camp card-interactive border border-camp-linen space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {club.logo_url ? (
                          <img
                            src={club.logo_url}
                            alt={`${club.name} emblem`}
                            loading="lazy"
                            decoding="async"
                            className="w-10 h-10 rounded-full object-cover border border-camp-linen transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-camp-fog flex items-center justify-center text-camp-ink">
                            <ClubIcon className="w-5 h-5" aria-hidden="true" />
                          </div>
                        )}
                        <span className="pill-camp bg-camp-fog text-camp-ink font-mono">{club.code}</span>
                      </div>

                      {club.code === 'DSO' && (
                        <span className="pill-camp bg-camp-orange text-white">Apex Body</span>
                      )}
                      {club.code === 'CODING_BLOCKS' && (
                        <span className="pill-camp bg-camp-cream text-camp-ember">Tech Hub</span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-semibold text-camp-ink text-[18px] leading-snug">{club.name}</h3>
                      <p className="text-xs font-medium text-camp-stone mt-0.5">{club.category || 'Student Organization'}</p>
                    </div>

                    <p className="text-[15px] text-camp-slate line-clamp-3 leading-relaxed">{club.description}</p>
                  </div>

                  <div className="pt-3.5 border-t border-camp-linen space-y-1.5 text-xs">
                    {club.lead_name && (
                      <div className="text-camp-slate">
                        Lead: <span className="font-medium text-camp-ink">{club.lead_name}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-camp-slate">
                      <span className="truncate pr-2">{club.contact_email}</span>
                      <span className="font-semibold text-camp-ink shrink-0">{club.events_count || 1} Event(s)</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. ADD NEW CLUB MODAL */}
      {showAddClubModal && (
        <Modal
          onClose={() => setShowAddClubModal(false)}
          titleId="add-club-title"
          cardClass="bg-camp-paper rounded-xl border border-camp-linen max-w-lg w-full p-6 sm:p-7 shadow-camp-sm space-y-5"
        >
          <div className="flex justify-between items-start">
            <div>
              <span className="pill-camp bg-camp-cream text-camp-ember mb-1.5">Organization Registry</span>
              <h3 id="add-club-title" className="text-xl font-semibold text-camp-ink">Register New Club / Student Body</h3>
              <p className="text-sm text-camp-slate">Add an autonomous student society to LPU EventSphere</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddClubModal(false)}
              aria-label="Close registration modal"
              className="p-1.5 rounded-full hover:bg-camp-fog text-camp-slate"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleCreateClub} className="space-y-4 text-sm">
            <div>
              <label htmlFor="club-name" className="font-medium text-camp-ink block mb-1">Club / Organization Full Name *</label>
              <input
                id="club-name"
                type="text"
                required
                placeholder="e.g. Google Developer Student Club LPU, Drama Society..."
                value={clubForm.name}
                onChange={e => setClubForm({ ...clubForm, name: e.target.value })}
                className="input-camp"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="club-code" className="font-medium text-camp-ink block mb-1">Short Code *</label>
                <input
                  id="club-code"
                  type="text"
                  required
                  placeholder="e.g. GDSC, LIT_CLUB"
                  value={clubForm.code}
                  onChange={e => setClubForm({ ...clubForm, code: e.target.value })}
                  className="input-camp uppercase font-mono"
                />
              </div>
              <div>
                <label htmlFor="club-category" className="font-medium text-camp-ink block mb-1">Category</label>
                <select
                  id="club-category"
                  value={clubForm.category}
                  onChange={e => setClubForm({ ...clubForm, category: e.target.value })}
                  className="input-camp"
                >
                  <option value="Technical & Innovation Club">Technical & Innovation Club</option>
                  <option value="Cultural & Arts Society">Cultural & Arts Society</option>
                  <option value="Student Welfare & Social">Student Welfare & Social</option>
                  <option value="Sports & Athletics Council">Sports & Athletics Council</option>
                  <option value="Academic & Departmental Body">Academic & Departmental Body</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="club-lead" className="font-medium text-camp-ink block mb-1">Lead Coordinator / Mentor</label>
                <input
                  id="club-lead"
                  type="text"
                  placeholder="Faculty/Student Lead Name"
                  value={clubForm.lead_name}
                  onChange={e => setClubForm({ ...clubForm, lead_name: e.target.value })}
                  className="input-camp"
                />
              </div>
              <div>
                <label htmlFor="club-email" className="font-medium text-camp-ink block mb-1">Official Contact Email</label>
                <input
                  id="club-email"
                  type="email"
                  placeholder="club@lpu.in"
                  value={clubForm.contact_email}
                  onChange={e => setClubForm({ ...clubForm, contact_email: e.target.value })}
                  className="input-camp"
                />
              </div>
            </div>

            <div>
              <label htmlFor="club-desc" className="font-medium text-camp-ink block mb-1">Description & Mandate</label>
              <textarea
                id="club-desc"
                rows={3}
                placeholder="Summarize the club's mission, regular events, and student volunteer opportunities..."
                value={clubForm.description}
                onChange={e => setClubForm({ ...clubForm, description: e.target.value })}
                className="input-camp"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-camp-linen">
              <button type="button" onClick={() => setShowAddClubModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={submittingClub} className="btn-primary">
                {submittingClub ? 'Registering...' : 'Confirm Registration'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
