import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus, ArrowRight, Music, Search, MapPin, Clock, X,
  ChevronRight, Building2, Flame, Calendar, Users, ShieldCheck,
  Code2, Cpu, Sparkles, CheckCircle2, Award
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

const PASTEL_KPINOTES = [
  { value: '25,000+', label: 'Sartaaj Fest Crowd', bg: 'bg-monday-mint', icon: Music },
  { value: '100+', label: 'LPU Student Clubs', bg: 'bg-monday-sky', icon: Users },
  { value: '5,400+', label: 'Verified Duty Hours', bg: 'bg-monday-lavender', icon: Clock },
  { value: '100%', label: 'SHA-256 DL Slips', bg: 'bg-monday-periwinkle', icon: ShieldCheck }
];

const CLUB_PASTELS = ['bg-monday-periwinkle/65', 'bg-monday-aqua/65', 'bg-monday-lavender/65'];

const HERO_BOARD_ROWS = [
  { shift: 'Main Stage Audio & Console', team: '4 Marshals', status: 'Checked In', tone: 'bg-monday-mint text-monday-ink', initials: ['RS', 'AD'] },
  { shift: 'Gate 1 Delegate Desk', team: '6 Volunteers', status: 'Matched 98%', tone: 'bg-monday-sky text-monday-ink', initials: ['PV', 'SP'] },
  { shift: 'VIP Lounge & Protocol', team: '3 Leads', status: 'DL Verified', tone: 'bg-monday-lavender text-monday-ink', initials: ['VR', 'HK'] }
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
    <div className="space-y-16 pb-12 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. FULL-WIDTH HERO WITH LIVE WORKFORCE BOARD PREVIEW */}
      <section className="card-monday p-8 sm:p-12 lg:p-14 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6 text-left">
            <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-monday-wash text-monday-violet text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lovely Professional University • Event Operations</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-medium tracking-[-0.03em] leading-[1.08] text-monday-ink">
              Orchestrate mega-fests with{' '}
              <span className="hero-gradient-text font-semibold">EventSphere</span>
            </h1>

            <p className="text-base sm:text-lg text-monday-slate max-w-2xl leading-relaxed">
              The intelligent workforce and operations platform for university events, student clubs, multi-constraint shift matching, and SHA-256 verified Duty Leave slips.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button type="button" onClick={() => onSelectRole('EVENT_COORDINATOR')} className="btn-primary group">
                <span>Launch Operations Console</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onSelectRole('VOLUNTEER')} className="btn-secondary group">
                <span>Student Volunteer Portal</span>
                <ChevronRight className="w-4 h-4 text-monday-slate transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setShowAddClubModal(true)}
                className="btn-secondary !border-monday-mist !bg-monday-periwinkle/50 hover:!bg-monday-periwinkle"
              >
                <Plus className="w-4 h-4 text-monday-violet" aria-hidden="true" />
                <span>Register New Club</span>
              </button>
            </div>
          </div>

          {/* Floating Live Operations Board Preview */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl border border-monday-mist bg-monday-cloud/80 p-5 sm:p-6 shadow-monday space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-monday-pebble">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-monday-violet animate-pulse" aria-hidden="true"></span>
                  <span className="font-display font-semibold text-sm text-monday-ink">Live Campus Shift Board</span>
                </div>
                <span className="pill-status bg-monday-mint text-monday-ink">OPTIMAL • 98% Fill</span>
              </div>

              <div className="space-y-2.5">
                {HERO_BOARD_ROWS.map((row, idx) => (
                  <div
                    key={row.shift}
                    className={`bg-monday-snow rounded-2xl border border-monday-mist p-3.5 flex items-center justify-between gap-3 transition-transform duration-300 hover:translate-x-1 animate-fade-up stagger-${idx + 1}`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-monday-ink truncate">{row.shift}</div>
                      <div className="text-xs text-monday-slate">{row.team}</div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="flex -space-x-2" aria-hidden="true">
                        {row.initials.map(init => (
                          <span key={init} className="w-7 h-7 rounded-full bg-monday-periwinkle border-2 border-monday-snow text-[10px] font-bold text-monday-violet flex items-center justify-center">
                            {init}
                          </span>
                        ))}
                      </div>
                      <span className={`pill-status ${row.tone}`}>{row.status}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 text-xs text-monday-slate">
                <span className="inline-flex items-center gap-1.5 font-medium text-monday-forest">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  OR-Tools CP-SAT Fairness Active
                </span>
                <span className="font-mono text-[11px]">SHA-256 Sealed</span>
              </div>
            </div>
          </div>
        </div>

        {/* Pastel Sticky-Note KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-8 border-t border-monday-pebble">
          {PASTEL_KPINOTES.map(({ value, label, bg, icon: Icon }, idx) => (
            <div key={label} className={`${bg} group rounded-3xl p-6 text-left card-interactive animate-fade-up stagger-${idx + 1}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-2xl bg-monday-snow/85 text-monday-violet flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
              </div>
              <div className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-monday-ink">{value}</div>
              <div className="text-sm text-monday-ink/80 font-medium mt-1">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. FEATURED BOARD MOCKUP & RECENT EVENTS */}
      <section className="space-y-7" aria-labelledby="recent-events-heading">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3">
          <div>
            <div className="text-xs font-bold text-monday-violet uppercase tracking-[0.2em] flex items-center space-x-1.5 mb-1.5">
              <Flame className="w-4 h-4" aria-hidden="true" />
              <span>Campus Live Track</span>
            </div>
            <h2 id="recent-events-heading" className="text-3xl sm:text-4xl font-semibold tracking-tight text-monday-ink">
              Recent Landmark Events at LPU
            </h2>
          </div>
          <p className="text-sm text-monday-slate max-w-md">
            Grand cultural fests, star nights, and technical conclaves coordinated end-to-end via EventSphere.
          </p>
        </div>

        {sartaajEvent && (
          <article className="group card-monday card-interactive p-0 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 h-72 sm:h-80 lg:h-[410px] p-4 sm:p-5">
                <div className="relative h-full w-full overflow-hidden rounded-2xl bg-monday-cloud">
                  <img
                    src={sartaajEvent.banner_url || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80'}
                    alt={`${sartaajEvent.title} stage showcase`}
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none"></div>
                  <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-2">
                    <span className="pill-status bg-monday-mint text-monday-ink font-bold flex items-center space-x-1 shadow-sm">
                      <Music className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mega Musical Night</span>
                    </span>
                    <span className="pill-status bg-monday-snow text-monday-ink font-bold shadow-sm">25,000+ Attendees</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 space-y-5">
                <div className="flex items-center space-x-2 text-xs font-bold text-monday-violet uppercase tracking-wider">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  <span>Division of Student Organization (DSO) & DSW Showcase</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-monday-ink leading-snug">
                  {sartaajEvent.title}
                </h3>

                <p className="text-sm sm:text-[15px] text-monday-slate leading-relaxed">{sartaajEvent.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-monday-slate">
                  <div className="flex items-center space-x-2.5 bg-monday-cloud p-3.5 rounded-xl border border-monday-pebble">
                    <MapPin className="w-4 h-4 text-monday-violet shrink-0" aria-hidden="true" />
                    <span className="truncate">{sartaajEvent.venue_name}</span>
                  </div>
                  <div className="flex items-center space-x-2.5 bg-monday-cloud p-3.5 rounded-xl border border-monday-pebble">
                    <Clock className="w-4 h-4 text-monday-forest shrink-0" aria-hidden="true" />
                    <span>{new Date(sartaajEvent.start_date).toLocaleDateString()} • Live Sufi Symphony</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="pill-status bg-monday-mint text-monday-ink">320+ Volunteer Marshals</span>
                  <span className="pill-status bg-monday-sky text-monday-ink">Stage Sound & Lighting Crew</span>
                  <span className="pill-status bg-monday-lavender text-monday-ink">100% Verified DL Slips</span>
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
            <article key={event.id} className="group card-monday card-interactive p-0 overflow-hidden flex flex-col justify-between">
              {event.banner_url && (
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-monday-cloud">
                  <img
                    src={event.banner_url}
                    alt={`${event.title} banner`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent pointer-events-none"></div>
                  <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                    <span className={`pill-status ${getEventStatusClass(event.status)} shadow-sm`}>
                      {event.status?.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="absolute bottom-3.5 right-3.5 pill-status bg-monday-snow/95 text-monday-ink shadow-sm inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-monday-violet" aria-hidden="true" />
                    {new Date(event.start_date).toLocaleDateString()}
                  </div>
                </div>
              )}

              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <h3 className="text-xl font-semibold text-monday-ink leading-snug group-hover:text-monday-violet transition-colors">
                    {event.title}
                  </h3>
                  <p className="text-sm text-monday-slate line-clamp-2 leading-relaxed">{event.description}</p>

                  <div className="flex items-center space-x-2 text-sm text-monday-slate pt-1">
                    <MapPin className="w-4 h-4 text-monday-violet shrink-0" aria-hidden="true" />
                    <span className="truncate">{event.venue_name}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-monday-pebble flex justify-between items-center">
                  <span className="text-sm text-monday-slate font-semibold inline-flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-monday-violet" aria-hidden="true" />
                    {event.attendees_count || '5,000+ Attendees'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectRole('EVENT_COORDINATOR')}
                    className="text-sm font-bold text-monday-violet hover:underline inline-flex items-center gap-1 group/link"
                  >
                    <span>Operations Console</span>
                    <ChevronRight className="w-4 h-4 transition-transform group-hover/link:translate-x-1" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. LPU CLUBS & STUDENT ORGANIZATIONS DIRECTORY */}
      <section className="space-y-7" aria-labelledby="clubs-heading">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-5 border-b border-monday-mist">
          <div>
            <div className="text-xs font-bold text-monday-violet uppercase tracking-[0.2em] flex items-center space-x-1.5 mb-1.5">
              <Building2 className="w-4 h-4" aria-hidden="true" />
              <span>Campus Ecosystem</span>
            </div>
            <h2 id="clubs-heading" className="text-3xl sm:text-4xl font-semibold tracking-tight text-monday-ink">
              Student Organizations & Clubs
            </h2>
            <p className="text-sm text-monday-slate mt-1">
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
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-monday-violet text-white shadow-sm'
                    : 'bg-monday-snow text-monday-slate border border-monday-pebble hover:bg-monday-periwinkle/50 hover:text-monday-ink'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <label htmlFor="club-search" className="sr-only">Search clubs by name or code</label>
            <Search className="w-4 h-4 text-monday-iron absolute left-3.5 top-3" aria-hidden="true" />
            <input
              id="club-search"
              type="search"
              placeholder="Search club name or code..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-monday !pl-10"
            />
          </div>
        </div>

        {filteredClubs.length === 0 ? (
          <div className="card-monday border-dashed text-center py-12 space-y-2">
            <Building2 className="w-9 h-9 text-monday-iron mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-monday-ink">No matching clubs found</p>
            <p className="text-sm text-monday-slate">Try clearing your search or selecting another category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClubs.map((club, idx) => {
              const ClubIcon = getClubIcon(club.code);
              return (
                <article
                  key={club.id}
                  className={`${CLUB_PASTELS[idx % CLUB_PASTELS.length]} group rounded-3xl border border-monday-mist p-6 sm:p-7 shadow-monday card-interactive space-y-4 flex flex-col justify-between`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {club.logo_url ? (
                          <img
                            src={club.logo_url}
                            alt={`${club.name} emblem`}
                            loading="lazy"
                            decoding="async"
                            className="w-12 h-12 rounded-2xl object-cover border border-monday-mist shadow-sm transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-2xl bg-monday-snow border border-monday-mist flex items-center justify-center text-monday-violet transition-transform duration-300 group-hover:scale-105">
                            <ClubIcon className="w-6 h-6" aria-hidden="true" />
                          </div>
                        )}
                        <span className="pill-status bg-monday-snow text-monday-ink font-mono font-bold border border-monday-pebble">
                          {club.code}
                        </span>
                      </div>

                      {club.code === 'DSO' && (
                        <span className="pill-status bg-monday-mint text-monday-ink font-bold">Apex Body</span>
                      )}
                      {club.code === 'CODING_BLOCKS' && (
                        <span className="pill-status bg-monday-sky text-monday-ink font-bold">Tech Hub</span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-semibold text-monday-ink text-lg leading-snug">{club.name}</h3>
                      <p className="text-xs font-semibold text-monday-violet mt-1">{club.category || 'Student Organization'}</p>
                    </div>

                    <p className="text-sm text-monday-slate line-clamp-3 leading-relaxed">{club.description}</p>
                  </div>

                  <div className="pt-4 border-t border-monday-mist/70 space-y-1.5 text-xs">
                    {club.lead_name && (
                      <div className="text-xs text-monday-slate">
                        Lead: <span className="font-semibold text-monday-ink">{club.lead_name}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-xs text-monday-slate">
                      <span className="truncate pr-2">{club.contact_email}</span>
                      <span className="font-bold text-monday-ink shrink-0">{club.events_count || 1} Event(s)</span>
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
          cardClass="bg-monday-snow rounded-3xl border border-monday-mist max-w-lg w-full p-6 sm:p-8 shadow-monday-hover space-y-5"
        >
          <div className="flex justify-between items-start">
            <div>
              <div className="text-xs font-bold text-monday-violet uppercase tracking-wider mb-1">Organization Registry</div>
              <h3 id="add-club-title" className="text-xl font-bold text-monday-ink">Register New Club / Student Body</h3>
              <p className="text-sm text-monday-slate">Add an autonomous student society to LPU EventSphere</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddClubModal(false)}
              aria-label="Close registration modal"
              className="p-1.5 rounded-full hover:bg-monday-cloud text-monday-slate"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleCreateClub} className="space-y-4 text-sm">
            <div>
              <label htmlFor="club-name" className="font-medium text-monday-ink block mb-1">Club / Organization Full Name *</label>
              <input
                id="club-name"
                type="text"
                required
                placeholder="e.g. Google Developer Student Club LPU, Drama Society..."
                value={clubForm.name}
                onChange={e => setClubForm({ ...clubForm, name: e.target.value })}
                className="input-monday"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="club-code" className="font-medium text-monday-ink block mb-1">Short Code *</label>
                <input
                  id="club-code"
                  type="text"
                  required
                  placeholder="e.g. GDSC, LIT_CLUB"
                  value={clubForm.code}
                  onChange={e => setClubForm({ ...clubForm, code: e.target.value })}
                  className="input-monday uppercase font-mono"
                />
              </div>
              <div>
                <label htmlFor="club-category" className="font-medium text-monday-ink block mb-1">Category</label>
                <select
                  id="club-category"
                  value={clubForm.category}
                  onChange={e => setClubForm({ ...clubForm, category: e.target.value })}
                  className="input-monday"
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
                <label htmlFor="club-lead" className="font-medium text-monday-ink block mb-1">Lead Coordinator / Mentor</label>
                <input
                  id="club-lead"
                  type="text"
                  placeholder="Faculty/Student Lead Name"
                  value={clubForm.lead_name}
                  onChange={e => setClubForm({ ...clubForm, lead_name: e.target.value })}
                  className="input-monday"
                />
              </div>
              <div>
                <label htmlFor="club-email" className="font-medium text-monday-ink block mb-1">Official Contact Email</label>
                <input
                  id="club-email"
                  type="email"
                  placeholder="club@lpu.in"
                  value={clubForm.contact_email}
                  onChange={e => setClubForm({ ...clubForm, contact_email: e.target.value })}
                  className="input-monday"
                />
              </div>
            </div>

            <div>
              <label htmlFor="club-desc" className="font-medium text-monday-ink block mb-1">Description & Mandate</label>
              <textarea
                id="club-desc"
                rows={3}
                placeholder="Summarize the club's mission, regular events, and student volunteer opportunities..."
                value={clubForm.description}
                onChange={e => setClubForm({ ...clubForm, description: e.target.value })}
                className="input-monday"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-monday-pebble">
              <button type="button" onClick={() => setShowAddClubModal(false)} className="btn-secondary !px-4 !py-2">
                Cancel
              </button>
              <button type="submit" disabled={submittingClub} className="btn-primary !px-5 !py-2">
                {submittingClub ? 'Registering...' : 'Confirm Registration'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
