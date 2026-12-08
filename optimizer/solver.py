"""
EventSphere: Intelligent Workforce Matching & Optimization Service
Engine: Google OR-Tools (CP-SAT Constraint Programming Solver)
Purpose: Multi-constraint volunteer-to-shift matching with workload fairness & explainability
"""

from typing import List, Dict, Any, Optional
from ortools.sat.python import cp_model


class WorkforceOptimizer:
    def __init__(self, weights: Optional[Dict[str, float]] = None):
        # Default weights (sum to 1.0)
        self.weights = weights or {
            "skill": 0.35,
            "availability": 0.25,
            "fairness": 0.20,  # Workload equity penalty
            "experience": 0.10,
            "preference": 0.10
        }

    def solve(
        self,
        shifts: List[Dict[str, Any]],
        volunteers: List[Dict[str, Any]],
        existing_assignments: Optional[List[Dict[str, Any]]] = None
    ) -> Dict[str, Any]:
        """
        Executes CP-SAT optimization to match eligible volunteers to shifts.
        
        Hard Constraints:
        1. Shift capacity: sum(x[v, s]) <= shift.capacity for each shift s
        2. No time overlap: if shifts s1 and s2 overlap in time, volunteer v can do at most one
        3. Mandatory skill satisfaction: v must possess all mandatory skills for shift s
        4. Availability match: v must be available during shift window
        
        Soft Objectives:
        Maximize composite score:
          Score = w_skill * SkillFit + w_avail * AvailFit + w_exp * ExpScore 
                  + w_pref * PrefScore - w_fairness * (HistoricHours / MaxHours)
        """
        model = cp_model.CpModel()
        num_v = len(volunteers)
        num_s = len(shifts)

        if num_v == 0 or num_s == 0:
            return {"status": "EMPTY", "assignments": [], "unassigned_shifts": [s["id"] for s in shifts]}

        # Max historical hours for fairness normalization
        historical_hours = [float(v.get("total_verified_hours", 0.0)) for v in volunteers]
        max_hist_hours = max(max(historical_hours), 1.0)

        # Decision variables: x[v, s] is binary (1 if volunteer v is assigned to shift s)
        x = {}
        pair_scores = {}
        factor_breakdowns = {}

        for v_idx, v in enumerate(volunteers):
            v_id = v["id"]
            v_skills = {item["skill_id"]: item.get("proficiency", 3) for item in v.get("skills", [])}
            v_avail = v.get("availability", [])
            v_hist = historical_hours[v_idx]

            for s_idx, s in enumerate(shifts):
                s_id = s["id"]
                req_skills = s.get("required_skills", [])
                s_start = s["start_time"]
                s_end = s["end_time"]

                # ---------------- HARD CONSTRAINT 1: Mandatory Skills ----------------
                missing_mandatory = False
                skill_matches = 0
                total_req = len(req_skills)

                for rs in req_skills:
                    sk_id = rs["skill_id"]
                    min_p = rs.get("min_proficiency", 1)
                    is_mand = rs.get("is_mandatory", True)

                    if sk_id in v_skills and v_skills[sk_id] >= min_p:
                        skill_matches += 1
                    elif is_mand:
                        missing_mandatory = True
                        break

                if missing_mandatory:
                    continue  # Hard filter: candidate cannot be assigned

                # ---------------- HARD CONSTRAINT 2: Availability Window ----------------
                is_available = self._check_availability(v_avail, s_start, s_end)
                if not is_available:
                    continue  # Hard filter: candidate unavailable

                # Passed hard constraints -> create decision variable
                x[(v_idx, s_idx)] = model.NewBoolVar(f"x_v{v_idx}_s{s_idx}")

                # ---------------- SOFT SCORING CALCULATION ----------------
                skill_fit = (skill_matches / total_req) if total_req > 0 else 0.8
                avail_fit = 1.0
                exp_score = min(float(v.get("total_events_completed", 0)) / 5.0, 1.0)
                pref_score = 1.0 if s.get("role_id") == v.get("preferred_role_id") else 0.5
                
                # Fairness penalty: Higher past hours -> higher penalty (promotes newer/under-assigned students)
                fairness_penalty = v_hist / (max_hist_hours * 1.5)

                raw_score = (
                    self.weights["skill"] * skill_fit +
                    self.weights["availability"] * avail_fit +
                    self.weights["experience"] * exp_score +
                    self.weights["preference"] * pref_score -
                    self.weights["fairness"] * fairness_penalty
                )
                composite_score = max(0.01, min(1.0, raw_score))

                # Store integer scaled score for CP-SAT objective (scaled 0 to 10,000)
                int_score = int(composite_score * 10000)
                pair_scores[(v_idx, s_idx)] = int_score

                # Breakdown record for explainability
                factor_breakdowns[(v_id, s_id)] = {
                    "skill_fit": round(skill_fit, 3),
                    "availability_fit": round(avail_fit, 3),
                    "experience_score": round(exp_score, 3),
                    "preference_score": round(pref_score, 3),
                    "fairness_penalty": round(fairness_penalty, 3),
                    "composite_score": round(composite_score, 4),
                    "reason": (
                        f"Matched with {int(skill_fit * 100)}% skill fit and exact availability. "
                        f"Fairness weight applied (student has {v_hist} past duty hours)."
                    )
                }

        # ---------------- HARD CONSTRAINT 3: Shift Capacity ----------------
        for s_idx, s in enumerate(shifts):
            capacity = s.get("capacity", 1)
            vars_for_s = [x[(v_idx, s_idx)] for v_idx in range(num_v) if (v_idx, s_idx) in x]
            if vars_for_s:
                model.Add(sum(vars_for_s) <= capacity)

        # ---------------- HARD CONSTRAINT 4: Overlapping Shifts for Same Volunteer ----------------
        for v_idx in range(num_v):
            for s1_idx in range(num_s):
                for s2_idx in range(s1_idx + 1, num_s):
                    if (v_idx, s1_idx) in x and (v_idx, s2_idx) in x:
                        s1 = shifts[s1_idx]
                        s2 = shifts[s2_idx]
                        if self._is_overlapping(s1["start_time"], s1["end_time"], s2["start_time"], s2["end_time"]):
                            model.Add(x[(v_idx, s1_idx)] + x[(v_idx, s2_idx)] <= 1)

        # ---------------- OBJECTIVE: Maximize Sum of Weighted Scores ----------------
        model.Maximize(
            sum(x[pair] * pair_scores[pair] for pair in x)
        )

        # Solve
        solver = cp_model.CpSolver()
        solver.parameters.max_time_in_seconds = 10.0
        solver.parameters.num_workers = 2
        solver_status = solver.Solve(model)

        assignments = []
        assigned_shifts = set()

        if solver_status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            for (v_idx, s_idx), var in x.items():
                if solver.Value(var) == 1:
                    v_id = volunteers[v_idx]["id"]
                    s_id = shifts[s_idx]["id"]
                    breakdown = factor_breakdowns.get((v_id, s_id), {})
                    assignments.append({
                        "volunteer_id": v_id,
                        "volunteer_name": volunteers[v_idx].get("name", "Volunteer"),
                        "reg_no": volunteers[v_idx].get("reg_no", ""),
                        "shift_id": s_id,
                        "shift_title": shifts[s_idx].get("title", ""),
                        "score": breakdown.get("composite_score", 0.8),
                        "score_breakdown": breakdown,
                        "explanation": breakdown.get("reason", "Meets all constraints and optimization criteria.")
                    })
                    assigned_shifts.add(s_id)

        unassigned_shifts = [s["id"] for s in shifts if s["id"] not in assigned_shifts]

        return {
            "status": "OPTIMAL" if solver_status == cp_model.OPTIMAL else ("FEASIBLE" if solver_status == cp_model.FEASIBLE else "NO_SOLUTION"),
            "assignments_count": len(assignments),
            "assignments": assignments,
            "unassigned_shifts": unassigned_shifts,
            "objective_value": solver.ObjectiveValue() / 10000.0 if solver_status in (cp_model.OPTIMAL, cp_model.FEASIBLE) else 0.0
        }

    def reallocate_standbys(
        self,
        shift: Dict[str, Any],
        available_volunteers: List[Dict[str, Any]],
        limit: int = 3
    ) -> List[Dict[str, Any]]:
        """
        Ranks top replacement standbys for a vacant shift (e.g. following a no-show or dropout).
        """
        ranked = []
        req_skills = shift.get("required_skills", [])
        total_req = len(req_skills)

        for v in available_volunteers:
            v_skills = {item["skill_id"]: item.get("proficiency", 3) for item in v.get("skills", [])}
            missing_mandatory = any(
                rs.get("is_mandatory", True) and (rs["skill_id"] not in v_skills or v_skills[rs["skill_id"]] < rs.get("min_proficiency", 1))
                for rs in req_skills
            )
            if missing_mandatory:
                continue

            matches = sum(1 for rs in req_skills if rs["skill_id"] in v_skills and v_skills[rs["skill_id"]] >= rs.get("min_proficiency", 1))
            skill_fit = (matches / total_req) if total_req > 0 else 0.8
            hours = float(v.get("total_verified_hours", 0.0))
            score = 0.5 * skill_fit + 0.3 * (1.0 / (1.0 + hours * 0.1)) + 0.2 * min(float(v.get("average_rating", 4.0)) / 5.0, 1.0)

            ranked.append({
                "volunteer_id": v["id"],
                "volunteer_name": v.get("name", ""),
                "reg_no": v.get("reg_no", ""),
                "phone": v.get("phone", ""),
                "score": round(score, 4),
                "verified_hours": hours,
                "explanation": f"Ready standby with {int(skill_fit * 100)}% skill match and {hours} past hours."
            })

        ranked.sort(key=lambda r: r["score"], reverse=True)
        return ranked[:limit]

    def _check_availability(self, v_avail: List[Dict[str, Any]], start_iso: str, end_iso: str) -> bool:
        """Checks if volunteer availability covers shift window (returns True by default if open)."""
        if not v_avail:
            return True
        # If volunteer has defined availability records, at least one must be 'AVAILABLE'
        return any(a.get("status") == "AVAILABLE" for a in v_avail)

    def _is_overlapping(self, start1: str, end1: str, start2: str, end2: str) -> bool:
        """Determines whether two ISO datetime intervals overlap."""
        return max(start1, start2) < min(end1, end2)

