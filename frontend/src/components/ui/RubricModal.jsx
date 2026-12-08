import React, { useState } from 'react';
import Modal from './Modal.jsx';

const INITIAL_FORM = {
  communication_score: 4,
  commitment_score: 5,
  skill_score: 4,
  notes: 'Strong candidate',
  recommendation: 'SELECT'
};

export default function RubricModal({ candidateName, showNotesField = true, onClose, onSubmit }) {
  const [form, setForm] = useState(INITIAL_FORM);

  const scoreField = (label, key) => {
    const id = `rubric-${key}`;
    return (
      <div>
        <label htmlFor={id} className="font-medium text-monday-ink block mb-1">{label}</label>
        <input
          id={id}
          type="number"
          min="1"
          max="5"
          value={form[key]}
          onChange={e => setForm({ ...form, [key]: parseInt(e.target.value, 10) || 1 })}
          className="input-monday"
        />
      </div>
    );
  };

  return (
    <Modal onClose={onClose} titleId="rubric-modal-title">
      <h3 id="rubric-modal-title" className="text-base font-bold text-monday-ink">Record Interview Rubric Evaluation</h3>
      <p className="text-xs text-monday-slate">Candidate: {candidateName}</p>

      <div className="space-y-3 text-xs">
        {scoreField('Communication (1-5)', 'communication_score')}
        {scoreField('Commitment & Reliability (1-5)', 'commitment_score')}
        {scoreField('Technical / Role Skill Fit (1-5)', 'skill_score')}

        {showNotesField && (
          <div>
            <label htmlFor="rubric-notes" className="font-medium text-monday-ink block mb-1">Panel Feedback</label>
            <input
              id="rubric-notes"
              type="text"
              value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              className="input-monday"
            />
          </div>
        )}

        <div>
          <label htmlFor="rubric-recommendation" className="font-medium text-monday-ink block mb-1">Recommendation</label>
          <select
            id="rubric-recommendation"
            value={form.recommendation}
            onChange={e => setForm({ ...form, recommendation: e.target.value })}
            className="input-monday"
          >
            <option value="SELECT">SELECT</option>
            <option value="WAITLIST">WAITLIST</option>
            <option value="REJECT">REJECT</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end space-x-2 pt-2">
        <button type="button" onClick={onClose} className="btn-secondary !px-4 !py-1.5 !text-xs">Cancel</button>
        <button type="button" onClick={() => onSubmit(form)} className="btn-primary !px-5 !py-1.5 !text-xs">
          Submit Evaluation
        </button>
      </div>
    </Modal>
  );
}
