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
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-camp-linen border-t-camp-orange"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="banner-editorial">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <span className="pill-camp bg-camp-orange text-white mb-2">Dean / School Head Portal</span>
            <h1 className="text-2xl sm:text-[29px] font-semibold tracking-[-0.52px] text-camp-ink">
              School of Computer Science & Engineering (SCSE)
            </h1>
            <p className="text-camp-slate text-[15px] mt-1.5 max-w-2xl">
              Coordinating technical workshops, hackathons, departmental symposiums, and review meetings.
            </p>
          </div>
          <span className="pill-camp bg-camp-cream text-camp-ember px-3.5 py-1.5 shrink-0">Department Code: SCSE</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-camp-linen pb-4" role="tablist" aria-label="Dean portal sections">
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

      {activeTab === 'meetings' ? (
        <InterviewsMeetingsPanel currentUser={currentUser} />
      ) : (
        <>
          <div className="space-y-4">
            <div>
              <h2 className="text-[22px] font-semibold tracking-[-0.37px] text-camp-ink">Department Events & Staffing Quotas</h2>
              <p className="text-sm text-camp-slate">Events organized and coordinated by SCSE</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {events.map(event => (
                <article key={event.id} className="group card-camp card-interactive border border-camp-linen p-0 overflow-hidden flex flex-col justify-between">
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
                    </div>
                  )}
                  <div className="p-6 space-y-3">
                    <h3 className="font-semibold text-camp-ink text-[18px]">{event.title}</h3>
                    <p className="text-[15px] text-camp-slate line-clamp-2">{event.description}</p>
                    <div className="pt-3 border-t border-camp-linen flex items-center justify-between text-xs text-camp-slate gap-2">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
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

          <div className="card-camp border border-camp-linen space-y-5">
            <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-camp-linen">
              <div>
                <h2 className="text-[20px] font-semibold tracking-[-0.3px] text-camp-ink">Department Registered Student Volunteers</h2>
                <p className="text-sm text-camp-slate">Students with verified skills and duty hours under SCSE</p>
              </div>
              <span className="pill-camp bg-camp-cream text-camp-ember font-semibold">
                {leaderboard.length} Verified Volunteers
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-camp-fog text-camp-slate font-medium border-b border-camp-linen text-xs uppercase tracking-[0.3px]">
                  <tr>
                    <th scope="col" className="py-3 px-3.5">Student Name</th>
                    <th scope="col" className="py-3 px-3.5">LPU Reg No</th>
                    <th scope="col" className="py-3 px-3.5">Verified Hours</th>
                    <th scope="col" className="py-3 px-3.5">Events Done</th>
                    <th scope="col" className="py-3 px-3.5">Rating</th>
                    <th scope="col" className="py-3 px-3.5">Badges Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-camp-linen">
                  {leaderboard.map(v => (
                    <tr key={v.profile_id} className="hover:bg-camp-fog/70 transition-colors">
                      <td className="py-3.5 px-3.5 font-medium text-camp-ink">{v.name}</td>
                      <td className="py-3.5 px-3.5 font-mono text-camp-slate">{v.reg_no}</td>
                      <td className="py-3.5 px-3.5 font-semibold text-camp-ink">{v.total_hours} hrs</td>
                      <td className="py-3.5 px-3.5 text-camp-ink">{v.events_completed}</td>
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
        </>
      )}
    </div>
  );
}
