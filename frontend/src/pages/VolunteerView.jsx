import React, { useState, useEffect } from 'react';
import {
  Calendar, Clock, Award, QrCode, Download,
  Trophy, ChevronRight, MapPin, ShieldCheck, Video, CheckCircle2
} from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import Modal from '../components/ui/Modal.jsx';
import StatusBanner from '../components/ui/StatusBanner.jsx';
import { formatTime, getEventStatusClass } from '../utils/ui.js';

export default function VolunteerView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('events');
  const [events, setEvents] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [passport, setPassport] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedEventForApply, setSelectedEventForApply] = useState(null);
  const [applyForm, setApplyForm] = useState({ preferred_role_id: '', statement: '' });

  useEffect(() => {
    if (activeTab === 'interviews') return;
    const loaders = {
      events: () => api.getEvents().then(r => r.success && setEvents(r.data)),
      schedule: () => api.getVolunteerSchedule().then(r => r.success && setSchedule(r.data)),
      passport: () => api.getVolunteerPassport().then(r => r.success && setPassport(r.data)),
      leaderboard: () => api.getLeaderboard().then(r => r.success && setLeaderboard(r.data))
    };
    loaders[activeTab]?.().catch(err => setFeedback({ type: 'error', message: `Failed to load data: ${err.message}` }));
  }, [activeTab]);

  const handleApply = async (e) => {
    e.preventDefault();
    if (!applyForm.statement.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a brief statement of interest.' });
      return;
    }
    try {
      const res = await api.applyToEvent(selectedEventForApply.id, applyForm);
      if (res.success) {
        setFeedback({ type: 'success', message: 'Application submitted! Skills extracted for shift matching.' });
        setShowApplyModal(false);
        setApplyForm({ preferred_role_id: '', statement: '' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: `Application failed: ${err.message}` });
    }
  };

  return (
    <div className="space-y-8 animate-fade-up">
      <StatusBanner feedback={feedback} onDismiss={() => setFeedback(null)} />

      <div className="banner-editorial">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-5">
          <div>
            <span className="pill-camp bg-camp-orange text-white mb-2">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
              LPU Student Volunteer Portal
            </span>
            <h1 className="text-2xl sm:text-[29px] font-semibold tracking-[-0.52px] text-camp-ink">{currentUser?.full_name}</h1>
            <p className="text-camp-slate text-sm mt-1">
              Registration No: <span className="font-mono font-semibold text-camp-ink">{currentUser?.profile?.reg_no || '12109845'}</span> • School of Computer Science & Engineering
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <div className="bg-camp-fog px-5 py-3 rounded-xl text-center border border-camp-linen">
              <div className="text-2xl font-semibold text-camp-ink">{currentUser?.profile?.total_verified_hours || 24.0}</div>
              <div className="text-[11px] uppercase font-medium text-camp-slate">Verified Hours</div>
            </div>
            <div className="bg-camp-cream px-5 py-3 rounded-xl text-center">
              <div className="text-2xl font-semibold text-camp-ember">★ {currentUser?.profile?.average_rating || 4.8}</div>
              <div className="text-[11px] uppercase font-medium text-camp-ember">Rating</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-camp-linen pb-4" role="tablist" aria-label="Student portal sections">
        {[
          { id: 'events', label: 'Explore Events & Apply', icon: Calendar },
          { id: 'schedule', label: 'My Assigned Shifts & Check-In', icon: Clock },
          { id: 'interviews', label: 'Interviews & Meetings', icon: Video },
          { id: 'passport', label: 'Volunteer Passport & DL Slips', icon: Award },
          { id: 'leaderboard', label: 'Campus Leaderboard', icon: Trophy }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === id
                ? 'bg-camp-ink text-camp-inkText shadow-camp-chip'
                : 'bg-camp-paper text-camp-slate border border-camp-linen hover:bg-camp-fog hover:text-camp-ink'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'events' && (
        <div className="space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h2 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">Open Volunteer Opportunities at LPU</h2>
            <span className="pill-camp bg-camp-cream text-camp-ember">{events.length} Events Available</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map(event => (
              <div key={event.id} className="group card-camp card-interactive border border-camp-linen p-0 overflow-hidden flex flex-col justify-between">
                {event.banner_url && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-camp-fog">
                    <img
                      src={event.banner_url}
                      alt={`${event.title} banner`}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <span className={`pill-camp absolute top-3 left-3 shadow-camp-chip ${getEventStatusClass(event.status)}`}>
                      {event.status.replace('_', ' ')}
                    </span>
                    <span className="pill-camp absolute bottom-3 right-3 bg-camp-paper/95 text-camp-ink shadow-camp-chip inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-camp-slate" aria-hidden="true" />
                      {new Date(event.start_date).toLocaleDateString()}
                    </span>
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-2.5">
                    <h3 className="font-semibold text-camp-ink text-[18px] leading-snug">{event.title}</h3>
                    <p className="text-[15px] text-camp-slate line-clamp-2 leading-relaxed">{event.description}</p>
                    <div className="text-sm text-camp-graphite flex items-center space-x-2">
                      <MapPin className="w-4 h-4 text-camp-slate shrink-0" aria-hidden="true" />
                      <span className="truncate">{event.venue_name}</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-camp-linen flex justify-between items-center gap-2">
                    <span className="text-xs text-camp-slate font-medium">
                      Deadline: {new Date(event.registration_deadline).toLocaleDateString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEventForApply(event);
                        setShowApplyModal(true);
                      }}
                      className="btn-primary !px-4 !py-1.5 !text-xs group/btn"
                    >
                      <span>Apply Now</span>
                      <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-0.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-5">
          <div className="flex justify-between items-center">
            <h2 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">Confirmed Shifts & Reporting Locations</h2>
            <span className="pill-camp bg-camp-cream text-camp-ember">{schedule.length} Shift(s) Assigned</span>
          </div>

          <div className="space-y-5">
            {schedule.map(item => (
              <div key={item.assignment_id} className="card-camp card-interactive border border-camp-linen space-y-5">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-4 border-b border-camp-linen">
                  <div>
                    <span className="text-xs font-semibold text-camp-orange uppercase tracking-wider">{item.event?.title}</span>
                    <h3 className="font-semibold text-[20px] text-camp-ink mt-1">{item.shift?.title}</h3>
                    <div className="text-sm text-camp-slate mt-1.5 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4" aria-hidden="true" />
                        {item.shift?.location || 'Auditorium Gate 1'}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                        {formatTime(item.shift?.start_time)}
                      </span>
                    </div>
                  </div>

                  <span className={`pill-camp self-start sm:self-auto ${
                    item.status === 'CHECKED_IN' ? 'bg-camp-pulse text-white' :
                    item.status === 'CHECKED_OUT' ? 'bg-camp-ink text-camp-inkText' : 'bg-camp-cream text-camp-ember'
                  }`}>
                    {item.status}
                  </span>
                </div>

                <div className="bg-camp-fog rounded-xl border border-camp-linen p-5 flex flex-col sm:flex-row justify-between items-center gap-4">
                  <div className="space-y-1.5 text-center sm:text-left">
                    <div className="text-xs text-camp-orange font-semibold uppercase tracking-wider">Duty Check-In Pass</div>
                    <div className="font-mono text-base font-semibold tracking-widest text-camp-ink">
                      TOKEN: LPU-{currentUser?.profile?.reg_no || '12109845'}
                    </div>
                    <div className="text-xs text-camp-slate">
                      Show this token or QR to your shift coordinator on-site for instant attendance check-in.
                    </div>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-camp-linen shadow-camp-chip" aria-label="On-site check-in QR pass">
                    <QrCode className="w-14 h-14 text-[#171717]" aria-hidden="true" />
                  </div>
                </div>

                <div className="text-[15px] text-camp-stone bg-camp-cream/50 p-3.5 rounded-lg">
                  <span className="font-semibold text-camp-ember">Allocation Basis: </span>
                  "{item.explanation}"
                </div>
              </div>
            ))}

            {schedule.length === 0 && (
              <div className="card-camp border border-camp-linen text-center space-y-2 py-12">
                <Clock className="w-9 h-9 text-camp-ash mx-auto" aria-hidden="true" />
                <div className="text-base font-semibold text-camp-ink">No shifts assigned yet</div>
                <p className="text-sm text-camp-slate">Apply to upcoming campus events to get matched to event shifts.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'interviews' && <InterviewsMeetingsPanel currentUser={currentUser} />}

      {activeTab === 'passport' && (
        <div className="space-y-6">
          <div className="card-camp border border-camp-linen space-y-4">
            <h2 className="text-[20px] font-semibold text-camp-ink flex items-center space-x-2">
              <Award className="w-5 h-5 text-camp-orange" aria-hidden="true" />
              <span>Earned Performance & Punctuality Badges</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(passport?.badges || []).map(b => (
                <div key={b.id} className="group p-5 rounded-xl bg-camp-cream/65 border border-camp-linen space-y-1.5 card-interactive">
                  <div className="font-semibold text-sm text-camp-ember flex items-center space-x-2">
                    <Award className="w-4 h-4 text-camp-orange transition-transform group-hover:scale-110" aria-hidden="true" />
                    <span>{b.name}</span>
                  </div>
                  <p className="text-camp-stone text-xs leading-relaxed">{b.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-camp border border-camp-linen space-y-5">
            <div className="pb-4 border-b border-camp-linen">
              <h2 className="text-[20px] font-semibold text-camp-ink">Official Duty Leave (DL) Verified Records</h2>
              <p className="text-sm text-camp-slate">Cryptographically verifiable attendance records for submission to HOD / UMS</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">Event Name</th>
                    <th scope="col" className="py-3 px-3.5">Assigned Shift</th>
                    <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                    <th scope="col" className="py-3 px-3.5">Verification Hash (SHA-256)</th>
                    <th scope="col" className="py-3 px-3.5 text-right">Official Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-camp-linen">
                  {passport?.verified_duties?.map(d => (
                    <tr key={d.id} className="hover:bg-camp-fog/70 transition-colors">
                      <td className="py-3.5 px-3.5 font-medium text-camp-ink">{d.event_title}</td>
                      <td className="py-3.5 px-3.5 text-camp-slate">{d.shift_title}</td>
                      <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{d.verified_hours} hrs</td>
                      <td className="py-3.5 px-3.5 font-mono text-xs text-camp-slate">
                        {d.verification_hash.substring(0, 16)}...
                      </td>
                      <td className="py-3.5 px-3.5 text-right">
                        <a
                          href={d.slip_pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary !px-4 !py-1.5 !text-xs"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>PDF Slip</span>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'leaderboard' && (
        <div className="card-camp border border-camp-linen space-y-5">
          <div className="pb-4 border-b border-camp-linen">
            <h2 className="text-[20px] font-semibold text-camp-ink flex items-center space-x-2">
              <Trophy className="w-5 h-5 text-camp-orange" aria-hidden="true" />
              <span>LPU Volunteer Honor Roll</span>
            </h2>
            <p className="text-sm text-camp-slate">Recognizing university-wide service hours and operational excellence</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                <tr>
                  <th scope="col" className="py-3 px-3.5">Rank</th>
                  <th scope="col" className="py-3 px-3.5">Student</th>
                  <th scope="col" className="py-3 px-3.5">LPU Reg No</th>
                  <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                  <th scope="col" className="py-3 px-3.5">Rating</th>
                  <th scope="col" className="py-3 px-3.5">Badges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-camp-linen">
                {leaderboard.map((v, idx) => (
                  <tr key={v.profile_id} className="hover:bg-camp-fog/70 transition-colors">
                    <td className="py-3.5 px-3.5 font-semibold text-camp-ink">#{idx + 1}</td>
                    <td className="py-3.5 px-3.5 font-medium text-camp-ink">{v.name}</td>
                    <td className="py-3.5 px-3.5 font-mono text-camp-slate">{v.reg_no}</td>
                    <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{v.total_hours} hrs</td>
                    <td className="py-3.5 px-3.5 font-semibold text-camp-ember">★ {v.rating}</td>
                    <td className="py-3.5 px-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {v.badges?.map(b => (
                          <span key={b.id} className="pill-camp bg-camp-cream text-camp-ember">{b.name}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showApplyModal && (
        <Modal onClose={() => setShowApplyModal(false)} titleId="apply-modal-title">
          <h3 id="apply-modal-title" className="text-xl font-semibold text-camp-ink">Apply for Volunteer Workforce</h3>
          <p className="text-sm text-camp-slate">Event: {selectedEventForApply?.title}</p>

          <form onSubmit={handleApply} className="space-y-4 text-sm">
            <div>
              <label htmlFor="apply-statement" className="font-medium text-camp-ink block mb-1.5">
                Statement of Interest & Experience
              </label>
              <textarea
                id="apply-statement"
                rows={4}
                required
                placeholder="Detail your relevant skills (e.g. stage audio, registration desk, VIP protocol, first aid)..."
                value={applyForm.statement}
                onChange={e => setApplyForm({ ...applyForm, statement: e.target.value })}
                className="input-camp"
              />
              <span className="text-xs text-camp-slate mt-1.5 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-camp-pulse" aria-hidden="true" />
                EventSphere automatically extracts normalized skills from this text for shift matching.
              </span>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowApplyModal(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Submit Application
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
