import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus, ArrowRight, Music, Search, MapPin, Clock, X,
  ChevronRight, Building2, Flame, Calendar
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
  { value: '25,000+', label: 'Sartaaj Fest Crowd', bg: 'bg-monday-mint' },
  { value: '100+', label: 'LPU Student Clubs', bg: 'bg-monday-sky' },
  { value: '5,400+', label: 'Verified Duty Hours', bg: 'bg-monday-lavender' },
  { value: '100%', label: 'SHA-256 DL Slips', bg: 'bg-monday-periwinkle' }
];

const CLUB_PASTELS = ['bg-monday-periwinkle/60', 'bg-monday-aqua/60', 'bg-monday-lavender/60'];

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
    <div className="space-y-14 pb-12 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      {/* 1. WHITE WORKSHOP HERO SECTION */}
      <section className="card-monday p-8 sm:p-14 text-center space-y-10">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-[6px] bg-monday-wash text-monday-violet text-xs font-semibold">
            <span>Lovely Professional University • LPU Event Operations</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[64px] font-light tracking-[-0.03em] leading-[1.12] text-monday-ink">
            Run campus events with{' '}
            <span className="hero-gradient-text font-semibold">EventSphere</span>
          </h1>

          <p className="text-base sm:text-lg text-monday-slate max-w-2xl mx-auto leading-relaxed">
            The intelligent workforce and operations platform for university mega-fests, student clubs, shift matching, and SHA-256 verified Duty Leave slips.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button type="button" onClick={() => onSelectRole('EVENT_COORDINATOR')} className="btn-primary">
              <span>Get Started — Operations</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => onSelectRole('VOLUNTEER')} className="btn-secondary">
              <span>Student Volunteer Portal</span>
              <ChevronRight className="w-4 h-4 text-monday-slate" aria-hidden="true" />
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

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 pt-8 border-t border-monday-pebble">
          {PASTEL_KPINOTES.map(kpi => (
            <div key={kpi.label} className={`${kpi.bg} rounded-3xl p-6 text-left card-interactive transition-all`}>
              <div className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-monday-ink">{kpi.value}</div>
              <div className="text-xs text-monday-ink/80 font-medium mt-1.5">{kpi.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. FEATURED BOARD MOCKUP & RECENT EVENTS */}
      <section className="space-y-6" aria-labelledby="recent-events-heading">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-2">
          <div>
            <div className="text-xs font-bold text-monday-violet uppercase tracking-[0.2em] flex items-center space-x-1.5 mb-1">
              <Flame className="w-4 h-4" aria-hidden="true" />
              <span>Campus Live Track</span>
            </div>
            <h2 id="recent-events-heading" className="text-2xl sm:text-3xl font-light tracking-[-0.015em] text-monday-ink">
              Recent Landmark Events at LPU
            </h2>
          </div>
          <p className="text-xs text-monday-slate max-w-sm">
            Grand cultural fests, star nights, and technical conclaves coordinated end-to-end via EventSphere.
          </p>
        </div>

        {sartaajEvent && (
          <article className="card-monday card-interactive p-0 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 h-64 sm:h-72 lg:h-96 p-4">
                <div className="relative h-full w-full overflow-hidden rounded-xl bg-monday-cloud">
                  <img
                    src={sartaajEvent.banner_url || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80'}
                    alt={`${sartaajEvent.title} stage showcase`}
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-2">
                    <span className="pill-status bg-monday-mint text-monday-ink font-bold flex items-center space-x-1">
                      <Music className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mega Musical Night</span>
                    </span>
                    <span className="pill-status bg-monday-snow text-monday-ink font-bold">25,000+ Attendees</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 p-6 sm:p-8 space-y-4">
                <div className="flex items-center space-x-2 text-xs font-bold text-monday-violet uppercase tracking-wider">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  <span>Division of Student Organization (DSO) & DSW Showcase</span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-medium tracking-tight text-monday-ink leading-tight">
                  {sartaajEvent.title}
                </h3>

                <p className="text-sm text-monday-slate leading-relaxed">{sartaajEvent.description}</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-monday-slate">
                  <div className="flex items-center space-x-2 bg-monday-cloud p-3 rounded-[6px] border border-monday-pebble">
                    <MapPin className="w-4 h-4 text-monday-violet shrink-0" aria-hidden="true" />
                    <span className="truncate">{sartaajEvent.venue_name}</span>
                  </div>
                  <div className="flex items-center space-x-2 bg-monday-cloud p-3 rounded-[6px] border border-monday-pebble">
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
                  <button type="button" onClick={() => onSelectRole('EVENT_COORDINATOR')} className="btn-primary !text-xs">
                    <span>View Workforce Roster</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => onSelectRole('VOLUNTEER')} className="btn-secondary !text-xs">
                    Download Sartaaj DL Slip
                  </button>
                </div>
              </div>
            </div>
          </article>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {otherEvents.map(event => (
            <article key={event.id} className="card-monday card-interactive space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <span className={`pill-status ${getEventStatusClass(event.status)}`}>
                    {event.status?.replace('_', ' ')}
                  </span>
                  <span className="text-xs font-medium text-monday-slate inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    {new Date(event.start_date).toLocaleDateString()}
                  </span>
                </div>

                <h3 className="text-lg font-medium text-monday-ink leading-snug">{event.title}</h3>
                <p className="text-xs text-monday-slate line-clamp-2">{event.description}</p>

                <div className="flex items-center space-x-2 text-xs text-monday-slate pt-1">
                  <MapPin className="w-3.5 h-3.5 text-monday-violet shrink-0" aria-hidden="true" />
                  <span className="truncate">{event.venue_name}</span>
                </div>
              </div>

              <div className="pt-4 border-t border-monday-pebble flex justify-between items-center">
                <span className="text-xs text-monday-slate font-medium">
                  {event.attendees_count || '5,000+ Attendees'}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectRole('EVENT_COORDINATOR')}
                  className="text-xs font-bold text-monday-violet hover:underline flex items-center space-x-1"
                >
                  <span>Operations Console</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. LPU CLUBS & STUDENT ORGANIZATIONS DIRECTORY */}
      <section className="space-y-6" aria-labelledby="clubs-heading">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-4 border-b border-monday-mist">
          <div>
            <div className="text-xs font-bold text-monday-violet uppercase tracking-[0.2em] flex items-center space-x-1.5 mb-1">
              <Building2 className="w-4 h-4" aria-hidden="true" />
              <span>Campus Ecosystem</span>
            </div>
            <h2 id="clubs-heading" className="text-2xl sm:text-3xl font-light tracking-[-0.015em] text-monday-ink">
              Student Organizations & Clubs
            </h2>
            <p className="text-xs text-monday-slate mt-1">
              Featuring DSO, DSW, Coding Blocks, Robotics, and university technical councils.
            </p>
          </div>

          <button type="button" onClick={() => setShowAddClubModal(true)} className="btn-primary !text-xs shrink-0">
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add New Club</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter clubs by category">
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
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                  selectedCategory === cat.id
                    ? 'bg-monday-violet text-white'
                    : 'bg-monday-snow text-monday-slate border border-monday-pebble hover:bg-monday-periwinkle/50'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <label htmlFor="club-search" className="sr-only">Search clubs by name or code</label>
            <Search className="w-4 h-4 text-monday-iron absolute left-3 top-2.5" aria-hidden="true" />
            <input
              id="club-search"
              type="search"
              placeholder="Search club name or code..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="input-monday !pl-9"
            />
          </div>
        </div>

        {filteredClubs.length === 0 ? (
          <div className="card-monday border-dashed text-center py-10 space-y-2">
            <Building2 className="w-8 h-8 text-monday-iron mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-monday-ink">No matching clubs found</p>
            <p className="text-xs text-monday-slate">Try clearing your search or selecting another category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClubs.map((club, idx) => (
              <article
                key={club.id}
                className={`${CLUB_PASTELS[idx % CLUB_PASTELS.length]} rounded-3xl border border-monday-mist p-6 sm:p-7 shadow-monday card-interactive transition-all space-y-4 flex flex-col justify-between`}
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <span className="pill-status bg-monday-snow text-monday-ink font-mono font-bold border border-monday-pebble">
                      {club.code}
                    </span>
                    {club.code === 'DSO' && (
                      <span className="pill-status bg-monday-mint text-monday-ink font-bold">Apex Body</span>
                    )}
                    {club.code === 'CODING_BLOCKS' && (
                      <span className="pill-status bg-monday-sky text-monday-ink font-bold">Tech Hub</span>
                    )}
                  </div>

                  <div>
                    <h3 className="font-medium text-monday-ink text-base leading-snug">{club.name}</h3>
                    <p className="text-[11px] font-medium text-monday-violet mt-0.5">{club.category || 'Student Organization'}</p>
                  </div>

                  <p className="text-xs text-monday-slate line-clamp-3 leading-relaxed">{club.description}</p>
                </div>

                <div className="pt-3 border-t border-monday-mist/70 space-y-1.5 text-xs">
                  {club.lead_name && (
                    <div className="text-[11px] text-monday-slate">
                      Lead: <span className="font-medium text-monday-ink">{club.lead_name}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-[11px] text-monday-slate">
                    <span className="truncate pr-2">{club.contact_email}</span>
                    <span className="font-bold text-monday-ink shrink-0">{club.events_count || 1} Event(s)</span>
                  </div>
                </div>
              </article>
            ))}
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
              <p className="text-xs text-monday-slate">Add an autonomous student society to LPU EventSphere</p>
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

          <form onSubmit={handleCreateClub} className="space-y-4 text-xs">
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
              <button type="button" onClick={() => setShowAddClubModal(false)} className="btn-secondary !px-4 !py-2 !text-xs">
                Cancel
              </button>
              <button type="submit" disabled={submittingClub} className="btn-primary !px-5 !py-2 !text-xs">
                {submittingClub ? 'Registering...' : 'Confirm Registration'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
