import React, { useState, useEffect } from 'react';
import { Video, Building2, MapPin, Calendar } from 'lucide-react';
import api from '../services/api.js';
import InterviewsMeetingsPanel from './InterviewsMeetingsPanel.jsx';
import { getEventStatusClass } from '../utils/ui.js';

export default function DeptAdminView({ currentUser }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [events, setEvents] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getEvents({ department_id: currentUser?.department_id || 'dept-scse' }),
      api.getLeaderboard()
    ])
      .then(([evtRes, leadRes]) => {
        if (evtRes.success) setEvents(evtRes.data);
        if (leadRes.success) setLeaderboard(leadRes.data);
      })
      .catch(err => console.error('Failed to load dept data:', err))
      .finally(() => setLoading(false));
  }, [currentUser?.department_id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 p-0.5 prism-mark">
          <div className="h-full w-full rounded-full bg-monday-cloud"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="bg-monday-violet rounded-3xl p-6 sm:p-8 text-white shadow-monday">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="text-white/80 text-xs font-bold uppercase tracking-[0.2em] mb-1">
              Dean / School Head Portal
            </div>
            <h1 className="text-2xl sm:text-3xl font-light tracking-tight">
              School of Computer Science & Engineering (SCSE)
            </h1>
            <p className="text-white/85 text-xs sm:text-sm mt-1 max-w-2xl">
              Coordinating technical workshops, hackathons, departmental symposiums, and review meetings.
            </p>
          </div>
          <span className="pill-status bg-white/20 text-white px-3 py-1.5">Department Code: SCSE</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-monday-mist pb-3" role="tablist" aria-label="Dean portal sections">
        {[
          { id: 'overview', label: 'Department Events & Volunteers', icon: Building2 },
          { id: 'meetings', label: 'Dean Meetings & Interviews', icon: Video }
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center space-x-1.5 px-5 py-2 rounded-full text-xs font-medium transition ${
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

      {activeTab === 'meetings' ? (
        <InterviewsMeetingsPanel currentUser={currentUser} />
      ) : (
        <>
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-monday-ink">Department Events & Staffing Quotas</h2>
              <p className="text-xs text-monday-slate">Events organized and coordinated by SCSE</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {events.map(event => (
                <div key={event.id} className="card-monday hover:shadow-monday-hover transition space-y-3">
                  <div>
                    <span className={`pill-status mb-2 ${getEventStatusClass(event.status)}`}>
                      {event.status.replace('_', ' ')}
                    </span>
                    <h3 className="font-medium text-monday-ink text-base">{event.title}</h3>
                  </div>

                  <p className="text-xs text-monday-slate line-clamp-2">{event.description}</p>

                  <div className="pt-3 border-t border-monday-pebble flex items-center justify-between text-xs text-monday-slate gap-2">
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 text-monday-violet shrink-0" aria-hidden="true" />
                      <span className="truncate">{event.venue_name}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {new Date(event.start_date).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card-monday space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-monday-pebble">
              <div>
                <h2 className="text-base font-bold text-monday-ink">Department Registered Student Volunteers</h2>
                <p className="text-xs text-monday-slate">Students with verified skills and duty hours under SCSE</p>
              </div>
              <span className="pill-status bg-monday-wash text-monday-violet font-bold">
                {leaderboard.length} Verified Volunteers
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-monday-cloud text-monday-slate font-bold border-b border-monday-mist">
                  <tr>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">LPU Reg No</th>
                    <th className="py-2.5 px-3">Total Verified Hours</th>
                    <th className="py-2.5 px-3">Events Done</th>
                    <th className="py-2.5 px-3">Rating</th>
                    <th className="py-2.5 px-3">Badges Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-monday-pebble">
                  {leaderboard.map(v => (
                    <tr key={v.profile_id} className="hover:bg-monday-cloud/60 transition">
                      <td className="py-3 px-3 font-medium text-monday-ink">{v.name}</td>
                      <td className="py-3 px-3 font-mono text-monday-slate">{v.reg_no}</td>
                      <td className="py-3 px-3 font-bold text-monday-forest">{v.total_hours} hrs</td>
                      <td className="py-3 px-3 text-monday-ink">{v.events_completed}</td>
                      <td className="py-3 px-3 font-bold text-monday-violet">★ {v.rating}</td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {v.badges?.map(b => (
                            <span key={b.id} className="pill-status bg-monday-lavender text-monday-ink">
                              {b.name}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
