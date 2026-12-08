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

      <div className="bg-monday-violet rounded-3xl p-6 sm:p-8 text-white shadow-monday">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="text-white/80 text-xs font-bold uppercase tracking-[0.2em] mb-1 flex items-center space-x-1.5">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>LPU Student Volunteer Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight">{currentUser?.full_name}</h1>
            <p className="text-white/85 text-xs mt-1">
              Registration No: <span className="font-mono font-bold text-white">{currentUser?.profile?.reg_no || '12109845'}</span> • School of Computer Science & Engineering
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <div className="bg-monday-mint text-monday-ink px-4 py-2.5 rounded-2xl text-center">
              <div className="text-xl font-bold">{currentUser?.profile?.total_verified_hours || 24.0}</div>
              <div className="text-[10px] uppercase font-bold">Verified Hours</div>
            </div>
            <div className="bg-monday-sky text-monday-ink px-4 py-2.5 rounded-2xl text-center">
              <div className="text-xl font-bold">★ {currentUser?.profile?.average_rating || 4.8}</div>
              <div className="text-[10px] uppercase font-bold">Rating</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-monday-mist pb-3" role="tablist" aria-label="Student portal sections">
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
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-full text-xs font-medium transition ${
              activeTab === id
                ? 'bg-monday-violet text-white'
                : 'bg-monday-snow text-monday-slate border border-monday-pebble hover:bg-monday-periwinkle/50'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'events' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-monday-ink">Open Volunteer Opportunities at LPU</h2>
            <span className="pill-status bg-monday-wash text-monday-violet">{events.length} Events Available</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {events.map(event => (
              <div key={event.id} className="card-monday card-interactive flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <span className={`pill-status ${getEventStatusClass(event.status)}`}>
                      {event.status.replace('_', ' ')}
                    </span>
                    <span className="text-xs text-monday-slate font-medium inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {new Date(event.start_date).toLocaleDateString()}
                    </span>
                  </div>

                  <h3 className="font-medium text-monday-ink text-base">{event.title}</h3>
                  <p className="text-xs text-monday-slate line-clamp-2">{event.description}</p>

                  <div className="text-xs text-monday-slate flex items-center space-x-1.5">
                    <MapPin className="w-3.5 h-3.5 text-monday-violet shrink-0" aria-hidden="true" />
                    <span className="truncate">{event.venue_name}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-monday-pebble flex justify-between items-center">
                  <span className="text-xs text-monday-slate font-medium">
                    Deadline: {new Date(event.registration_deadline).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEventForApply(event);
                      setShowApplyModal(true);
                    }}
                    className="btn-primary !px-4 !py-1.5 !text-xs"
                  >
                    <span>Apply Now</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'schedule' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-base font-bold text-monday-ink">Confirmed Shifts & Reporting Locations</h2>
            <span className="pill-status bg-monday-wash text-monday-violet">{schedule.length} Shift(s) Assigned</span>
          </div>

          <div className="space-y-4">
            {schedule.map(item => (
              <div key={item.assignment_id} className="card-monday space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3 border-b border-monday-pebble">
                  <div>
                    <span className="text-xs font-bold text-monday-violet">{item.event?.title}</span>
                    <h3 className="font-bold text-lg text-monday-ink mt-0.5">{item.shift?.title}</h3>
                    <div className="text-xs text-monday-slate mt-1 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-monday-violet" aria-hidden="true" />
                        {item.shift?.location || 'Auditorium Gate 1'}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-monday-forest" aria-hidden="true" />
                        {formatTime(item.shift?.start_time)}
                      </span>
                    </div>
                  </div>

                  <span className={`pill-status self-start sm:self-auto ${
                    item.status === 'CHECKED_IN' ? 'bg-monday-mint text-monday-ink' :
                    item.status === 'CHECKED_OUT' ? 'bg-monday-sky text-monday-ink' : 'bg-monday-wash text-monday-violet'
                  }`}>
                    {item.status}
                  </span>
                </div>

                <div className="bg-monday-periwinkle rounded-2xl border border-monday-mist p-4 flex flex-col sm:flex-row justify-between items-center gap-4">
                  <div className="space-y-1 text-center sm:text-left">
                    <div className="text-xs text-monday-violet font-bold uppercase tracking-wider">Duty Check-In Pass</div>
                    <div className="font-mono text-sm font-bold tracking-widest text-monday-ink">
                      TOKEN: LPU-{currentUser?.profile?.reg_no || '12109845'}
                    </div>
                    <div className="text-[11px] text-monday-slate">
                      Show this token or QR to your shift coordinator on-site for instant attendance check-in.
                    </div>
                  </div>
                  <div className="p-2.5 bg-white rounded-xl border border-monday-mist" aria-label="On-site check-in QR pass">
                    <QrCode className="w-12 h-12 text-[#333333]" aria-hidden="true" />
                  </div>
                </div>

                <div className="text-xs text-monday-slate bg-monday-cloud p-3 rounded-[6px] border border-monday-pebble italic">
                  <span className="font-bold text-monday-ink not-italic">Allocation Basis: </span>
                  "{item.explanation}"
                </div>
              </div>
            ))}

            {schedule.length === 0 && (
              <div className="card-monday border-dashed text-center space-y-2 py-10">
                <Clock className="w-8 h-8 text-monday-iron mx-auto" aria-hidden="true" />
                <div className="text-sm font-bold text-monday-ink">No shifts assigned yet</div>
                <p className="text-xs text-monday-slate">Apply to upcoming campus events to get matched to event shifts.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'interviews' && <InterviewsMeetingsPanel currentUser={currentUser} />}

      {activeTab === 'passport' && (
        <div className="space-y-6">
          <div className="card-monday space-y-3">
            <h2 className="text-sm font-bold text-monday-ink flex items-center space-x-2">
              <Award className="w-4 h-4 text-monday-violet" aria-hidden="true" />
              <span>Earned Performance & Punctuality Badges</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(passport?.badges || []).map(b => (
                <div key={b.id} className="p-4 rounded-2xl bg-monday-lavender/70 border border-monday-mist text-xs space-y-1">
                  <div className="font-bold text-monday-ink flex items-center space-x-1.5">
                    <Award className="w-4 h-4 text-monday-violet" aria-hidden="true" />
                    <span>{b.name}</span>
                  </div>
                  <p className="text-monday-slate text-[11px]">{b.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-monday space-y-4">
            <div className="pb-3 border-b border-monday-pebble">
              <h2 className="text-sm font-bold text-monday-ink">Official Duty Leave (DL) Verified Records</h2>
              <p className="text-xs text-monday-slate">Cryptographically verifiable attendance records for submission to HOD / UMS</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-monday-cloud text-monday-slate font-bold border-b border-monday-mist">
                  <tr>
                    <th scope="col" className="py-2.5 px-3">Event Name</th>
                    <th scope="col" className="py-2.5 px-3">Assigned Shift</th>
                    <th scope="col" className="py-2.5 px-3">Verified Hours</th>
                    <th scope="col" className="py-2.5 px-3">Verification Hash (SHA-256)</th>
                    <th scope="col" className="py-2.5 px-3 text-right">Official Slip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-monday-pebble">
                  {passport?.verified_duties?.map(d => (
                    <tr key={d.id} className="hover:bg-monday-cloud/60 transition">
                      <td className="py-3 px-3 font-medium text-monday-ink">{d.event_title}</td>
                      <td className="py-3 px-3 text-monday-slate">{d.shift_title}</td>
                      <td className="py-3 px-3 font-bold text-monday-forest">{d.verified_hours} hrs</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-monday-slate">
                        {d.verification_hash.substring(0, 16)}...
                      </td>
                      <td className="py-3 px-3 text-right">
                        <a
                          href={d.slip_pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary !px-3.5 !py-1 !text-xs"
                        >
                          <Download className="w-3 h-3" aria-hidden="true" />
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
        <div className="card-monday space-y-4">
          <div className="pb-3 border-b border-monday-pebble">
            <h2 className="text-sm font-bold text-monday-ink flex items-center space-x-2">
              <Trophy className="w-4 h-4 text-monday-violet" aria-hidden="true" />
              <span>LPU Volunteer Honor Roll</span>
            </h2>
            <p className="text-xs text-monday-slate">Recognizing university-wide service hours and operational excellence</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-monday-cloud text-monday-slate font-bold border-b border-monday-mist">
                <tr>
                  <th scope="col" className="py-2.5 px-3">Rank</th>
                  <th scope="col" className="py-2.5 px-3">Student</th>
                  <th scope="col" className="py-2.5 px-3">LPU Reg No</th>
                  <th scope="col" className="py-2.5 px-3">Verified Hours</th>
                  <th scope="col" className="py-2.5 px-3">Rating</th>
                  <th scope="col" className="py-2.5 px-3">Badges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-monday-pebble">
                {leaderboard.map((v, idx) => (
                  <tr key={v.profile_id} className="hover:bg-monday-cloud/60 transition">
                    <td className="py-3 px-3 font-bold text-monday-ink">#{idx + 1}</td>
                    <td className="py-3 px-3 font-medium text-monday-ink">{v.name}</td>
                    <td className="py-3 px-3 font-mono text-monday-slate">{v.reg_no}</td>
                    <td className="py-3 px-3 font-bold text-monday-forest">{v.total_hours} hrs</td>
                    <td className="py-3 px-3 font-bold text-monday-violet">★ {v.rating}</td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1">
                        {v.badges?.map(b => (
                          <span key={b.id} className="pill-status bg-monday-lavender text-monday-ink">{b.name}</span>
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
          <h3 id="apply-modal-title" className="text-base font-bold text-monday-ink">Apply for Volunteer Workforce</h3>
          <p className="text-xs text-monday-slate">Event: {selectedEventForApply?.title}</p>

          <form onSubmit={handleApply} className="space-y-3 text-xs">
            <div>
              <label htmlFor="apply-statement" className="font-medium text-monday-ink block mb-1">
                Statement of Interest & Experience
              </label>
              <textarea
                id="apply-statement"
                rows={4}
                required
                placeholder="Detail your relevant skills (e.g. stage audio, registration desk, VIP protocol, first aid)..."
                value={applyForm.statement}
                onChange={e => setApplyForm({ ...applyForm, statement: e.target.value })}
                className="input-monday"
              />
              <span className="text-[10px] text-monday-slate mt-1 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-monday-violet" aria-hidden="true" />
                EventSphere automatically extracts normalized skills from this text for shift matching.
              </span>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button type="button" onClick={() => setShowApplyModal(false)} className="btn-secondary !px-4 !py-1.5 !text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-primary !px-5 !py-1.5 !text-xs">
                Submit Application
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
