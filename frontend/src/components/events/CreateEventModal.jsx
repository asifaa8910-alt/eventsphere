import React, { useState, useEffect } from 'react';
import { CalendarPlus, AlertCircle } from 'lucide-react';
import api from '../../services/api.js';
import Modal from '../ui/Modal.jsx';

const toLocalDatetimeInput = (isoValue) => {
  if (!isoValue) return '';
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function CreateEventModal({ currentUser, initialEvent = null, onClose, onCreated }) {
  const isEditing = Boolean(initialEvent?.id);
  const defaultDeptId = initialEvent?.department_id || currentUser?.department_id || 'dept-scse';
  const [departments, setDepartments] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    title: initialEvent?.title || '',
    department_id: defaultDeptId,
    venue_name: initialEvent?.venue_name || '',
    start_date: toLocalDatetimeInput(initialEvent?.start_date),
    end_date: toLocalDatetimeInput(initialEvent?.end_date),
    registration_deadline: toLocalDatetimeInput(initialEvent?.registration_deadline),
    status: initialEvent?.status || 'RECRUITMENT_OPEN',
    description: initialEvent?.description || '',
    banner_url: initialEvent?.banner_url || ''
  });

  useEffect(() => {
    api.getDepartments()
      .then(res => {
        if (res.success && Array.isArray(res.data)) {
          setDepartments(res.data);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const title = form.title.trim();
    const venue_name = form.venue_name.trim();
    if (!title || !venue_name || !form.start_date || !form.end_date) {
      setError('Please complete all required fields (Title, Venue, Start Date, and End Date).');
      return;
    }

    const start = new Date(form.start_date);
    const end = new Date(form.end_date);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      setError('Please provide valid start and end dates.');
      return;
    }
    if (end < start) {
      setError('End date must be on or after the start date.');
      return;
    }

    let deadlineIso = start.toISOString();
    if (form.registration_deadline) {
      const deadline = new Date(form.registration_deadline);
      if (!Number.isNaN(deadline.getTime())) {
        deadlineIso = deadline.toISOString();
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        title,
        department_id: form.department_id || defaultDeptId,
        venue_name,
        start_date: start.toISOString(),
        end_date: end.toISOString(),
        registration_deadline: deadlineIso,
        description: form.description.trim(),
        banner_url: form.banner_url.trim() || undefined
      };

      if (isEditing) {
        const res = await api.updateEvent(initialEvent.id, { ...payload, status: form.status });
        if (!res.success || !res.data) throw new Error(res.error || 'Failed to update event');
        onCreated(res.data);
      } else {
        const res = await api.createEvent(payload);
        if (!res.success || !res.data) throw new Error(res.error || 'Failed to create event');

        let createdEvent = res.data;
        if (form.status && form.status !== 'DRAFT') {
          const statusRes = await api.updateEventStatus(createdEvent.id, form.status);
          if (statusRes.success && statusRes.data) {
            createdEvent = statusRes.data;
          }
        }
        onCreated(createdEvent);
      }
    } catch (err) {
      setError(err.message || `Could not ${isEditing ? 'update' : 'create'} event.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      titleId="create-event-modal-title"
      cardClass="bg-camp-paper rounded-xl border border-camp-linen max-w-xl w-full p-6 shadow-camp-sm space-y-4 max-h-[90vh] overflow-y-auto"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="pill-camp bg-camp-cream text-camp-ember mb-2">
            <CalendarPlus className="w-3.5 h-3.5 mr-1 text-camp-orange" aria-hidden="true" />
            {isEditing ? 'Edit Campus Event' : 'New Campus Event'}
          </span>
          <h3 id="create-event-modal-title" className="text-xl font-semibold text-camp-ink">
            {isEditing ? 'Update Event Details & Status' : 'Create Event & Staffing Initiative'}
          </h3>
          <p className="text-sm text-camp-slate mt-0.5">
            {isEditing
              ? 'Update schedule, venue, status, or organizing club details.'
              : 'Publish a new university event for role setup, recruitment, and shift scheduling.'}
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 p-3 rounded-lg bg-camp-alert/10 border border-camp-alert/30 text-camp-alert text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label htmlFor="new-evt-title" className="font-medium text-camp-ink block mb-1">
            Event Title *
          </label>
          <input
            id="new-evt-title"
            type="text"
            required
            placeholder="e.g., Smart India Hackathon Regional Round"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="input-camp"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="new-evt-dept" className="font-medium text-camp-ink block mb-1">
              Organizing Unit / Club
            </label>
            <select
              id="new-evt-dept"
              value={form.department_id}
              onChange={(e) => setForm({ ...form, department_id: e.target.value })}
              className="input-camp"
            >
              {departments.length === 0 ? (
                <option value={defaultDeptId}>{defaultDeptId}</option>
              ) : (
                departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="new-evt-status" className="font-medium text-camp-ink block mb-1">
              {isEditing ? 'Event Status' : 'Initial Status'}
            </label>
            <select
              id="new-evt-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="input-camp"
            >
              <option value="RECRUITMENT_OPEN">Recruitment Open</option>
              <option value="DRAFT">Draft / Pending Approval</option>
              {isEditing && (
                <>
                  <option value="RECRUITMENT_CLOSED">Recruitment Closed</option>
                  <option value="STAFFING_FINALIZED">Staffing Finalized</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="ARCHIVED">Archived</option>
                </>
              )}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="new-evt-venue" className="font-medium text-camp-ink block mb-1">
            Venue / Campus Location *
          </label>
          <input
            id="new-evt-venue"
            type="text"
            required
            placeholder="e.g., Baldev Raj Mittal Unipolis, LPU"
            value={form.venue_name}
            onChange={(e) => setForm({ ...form, venue_name: e.target.value })}
            className="input-camp"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="new-evt-start" className="font-medium text-camp-ink block mb-1">
              Start Date & Time *
            </label>
            <input
              id="new-evt-start"
              type="datetime-local"
              required
              value={form.start_date}
              onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              className="input-camp"
            />
          </div>

          <div>
            <label htmlFor="new-evt-end" className="font-medium text-camp-ink block mb-1">
              End Date & Time *
            </label>
            <input
              id="new-evt-end"
              type="datetime-local"
              required
              value={form.end_date}
              onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              className="input-camp"
            />
          </div>
        </div>

        <div>
          <label htmlFor="new-evt-deadline" className="font-medium text-camp-ink block mb-1">
            Volunteer Registration Deadline (Optional)
          </label>
          <input
            id="new-evt-deadline"
            type="datetime-local"
            value={form.registration_deadline}
            onChange={(e) => setForm({ ...form, registration_deadline: e.target.value })}
            className="input-camp"
          />
        </div>

        <div>
          <label htmlFor="new-evt-desc" className="font-medium text-camp-ink block mb-1">
            Description
          </label>
          <textarea
            id="new-evt-desc"
            rows={3}
            placeholder="Overview of event scope, expected footfall, and volunteer responsibilities..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-camp"
          />
        </div>

        <div>
          <label htmlFor="new-evt-banner" className="font-medium text-camp-ink block mb-1">
            Banner Image URL (Optional)
          </label>
          <input
            id="new-evt-banner"
            type="url"
            placeholder="https://images.unsplash.com/..."
            value={form.banner_url}
            onChange={(e) => setForm({ ...form, banner_url: e.target.value })}
            className="input-camp"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary" disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? (isEditing ? 'Saving...' : 'Creating...') : (isEditing ? 'Save Changes' : 'Create Event')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
