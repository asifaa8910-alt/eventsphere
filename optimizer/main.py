"""
EventSphere: Optimization Microservice (FastAPI + OR-Tools)
Port: 8000
"""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from solver import WorkforceOptimizer
import os
import uvicorn

app = FastAPI(
    title="EventSphere Optimization Service",
    description="Deterministic & Multi-Constraint Workforce Optimization for University Events",
    version="1.0.0"
)

optimizer = WorkforceOptimizer()


class OptimizeRequest(BaseModel):
    shifts: List[Dict[str, Any]]
    volunteers: List[Dict[str, Any]]
    weights: Optional[Dict[str, float]] = None


class ReallocateRequest(BaseModel):
    shift: Dict[str, Any]
    available_volunteers: List[Dict[str, Any]]
    limit: Optional[int] = 3


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "eventsphere-optimizer",
        "solver": "Google OR-Tools CP-SAT"
    }


@app.post("/api/v1/optimize")
def optimize_shifts(payload: OptimizeRequest):
    try:
        opt = WorkforceOptimizer(weights=payload.weights) if payload.weights else optimizer
        result = opt.solve(payload.shifts, payload.volunteers)
        return {"success": True, "data": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/v1/reallocate")
def reallocate_standbys(payload: ReallocateRequest):
    try:
        recommendations = optimizer.reallocate_standbys(
            shift=payload.shift,
            available_volunteers=payload.available_volunteers,
            limit=payload.limit or 3
        )
        return {"success": True, "data": recommendations}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)

