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
        <div className="animate-spin rounded-full h-9 w-9 p-0.5 prism-mark">
          <div className="h-full w-full rounded-full bg-monday-cloud"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="banner-brand">
        <div className="banner-mesh absolute inset-0 opacity-25 pointer-events-none" aria-hidden="true"></div>
        <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="text-white/80 text-xs font-bold uppercase tracking-[0.2em] mb-1.5">
              Dean / School Head Portal
            </div>
            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight">
              School of Computer Science & Engineering (SCSE)
            </h1>
            <p className="text-white/85 text-sm sm:text-base mt-1.5 max-w-2xl">
              Coordinating technical workshops, hackathons, departmental symposiums, and review meetings.
            </p>
          </div>
          <span className="pill-status bg-white/20 text-white px-4 py-1.5 shrink-0">Department Code: SCSE</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 border-b border-monday-mist pb-4" role="tablist" aria-label="Dean portal sections">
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
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all ${
              activeTab === id
                ? 'bg-monday-violet text-white shadow-sm'
                : 'bg-monday-snow text-monday-slate border border-monday-pebble hover:bg-monday-periwinkle/50 hover:text-monday-ink'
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
              <h2 className="text-xl font-semibold text-monday-ink">Department Events & Staffing Quotas</h2>
              <p className="text-sm text-monday-slate">Events organized and coordinated by SCSE</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {events.map(event => (
                <article key={event.id} className="group card-monday card-interactive p-0 overflow-hidden flex flex-col justify-between">
                  {event.banner_url && (
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-monday-cloud">
                      <img
                        src={event.banner_url}
                        alt={`${event.title} banner`}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <span className={`pill-status absolute top-3.5 left-3.5 shadow-sm ${getEventStatusClass(event.status)}`}>
                        {event.status.replace('_', ' ')}
                      </span>
                    </div>
                  )}
                  <div className="p-6 space-y-3">
                    <h3 className="font-semibold text-monday-ink text-lg">{event.title}</h3>
                    <p className="text-sm text-monday-slate line-clamp-2">{event.description}</p>
                    <div className="pt-3 border-t border-monday-pebble flex items-center justify-between text-xs text-monday-slate gap-2">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapPin className="w-4 h-4 text-monday-violet shrink-0" aria-hidden="true" />
                        <span className="truncate">{event.venue_name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {new Date(event.start_date).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="card-monday space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-monday-pebble">
              <div>
                <h2 className="text-lg font-semibold text-monday-ink">Department Registered Student Volunteers</h2>
                <p className="text-sm text-monday-slate">Students with verified skills and duty hours under SCSE</p>
              </div>
              <span className="pill-status bg-monday-wash text-monday-violet font-bold">
                {leaderboard.length} Verified Volunteers
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-monday-cloud text-monday-slate font-semibold border-b border-monday-mist text-xs uppercase tracking-wider">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">Student Name</th>
                    <th scope="col" className="py-3 px-3.5">LPU Reg No</th>
                    <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                    <th scope="col" className="py-3 px-3.5">Events Done</th>
                    <th scope="col" className="py-3 px-3.5">Rating</th>
                    <th scope="col" className="py-3 px-3.5">Badges Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-monday-pebble">
                  {leaderboard.map(v => (
                    <tr key={v.profile_id} className="hover:bg-monday-cloud/70 transition-colors">
                      <td className="py-3.5 px-3.5 font-medium text-monday-ink">{v.name}</td>
                      <td className="py-3.5 px-3.5 font-mono text-monday-slate">{v.reg_no}</td>
                      <td className="py-3.5 px-3.5 font-bold text-monday-forest">{v.total_hours} hrs</td>
                      <td className="py-3.5 px-3.5 text-monday-ink">{v.events_completed}</td>
                      <td className="py-3.5 px-3.5 font-bold text-monday-violet">★ {v.rating}</td>
                      <td className="py-3.5 px-3.5">
                        <div className="flex flex-wrap gap-1.5">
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
