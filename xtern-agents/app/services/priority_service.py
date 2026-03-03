from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.schemas.intel import PendingApprovalIntelView
from app.schemas.views import PendingApprovalView


SLA_MINUTES = 30


REASON_WEIGHTS: dict[str, float] = {
    "CONFIDENCE_FLOOR_BREACH": 25.0,
    "LLM_UNAVAILABLE": 22.0,
    "HIGH_RISK": 20.0,
    "SAFETY_ACTION": 14.0,
    "LOW_CONFIDENCE": 10.0,
}


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_pending_intel(
    item: PendingApprovalView,
    now: datetime | None = None,
) -> PendingApprovalIntelView:
    now = now or datetime.now(timezone.utc)
    raw_log_ts = item.log.get("timestamp") if isinstance(item.log, dict) else None
    if isinstance(raw_log_ts, str):
        try:
            raw_log_ts = datetime.fromisoformat(raw_log_ts.replace("Z", "+00:00"))
        except ValueError:
            raw_log_ts = now
    log_ts = _as_utc(raw_log_ts if isinstance(raw_log_ts, datetime) else now)

    age_minutes = max(0, int((now - log_ts).total_seconds() // 60))
    sla_due_at = log_ts + timedelta(minutes=SLA_MINUTES)
    sla_minutes_remaining = int((sla_due_at - now).total_seconds() // 60)

    triage = item.triage
    escalation = item.escalation
    ticket = item.ticket or {}

    score = 0.0
    reasons: list[str] = []

    risk = (triage.risk_level if triage else "unknown") or "unknown"
    if risk == "high":
        score += 38
        reasons.append("HIGH risk triage")
    elif risk == "medium":
        score += 20
        reasons.append("MEDIUM risk triage")
    elif risk == "low":
        score += 8
    else:
        score += 12
        reasons.append("Risk unresolved")

    if triage and triage.confidence is not None:
        conf_penalty = max(0.0, (0.80 - triage.confidence) * 70.0)
        score += conf_penalty
        if triage.confidence < 0.80:
            reasons.append(f"Confidence below threshold ({int(round(triage.confidence * 100))}%)")
    else:
        score += 12
        reasons.append("No confidence value available")

    for code in (escalation.reason_codes if escalation else []):
        weight = REASON_WEIGHTS.get(code, 4.0)
        score += weight
        if code in REASON_WEIGHTS:
            reasons.append(f"Escalation reason: {code}")

    age_component = min(25.0, age_minutes * 0.5)
    score += age_component
    if age_minutes >= 10:
        reasons.append(f"Open for {age_minutes} minutes")

    if bool(ticket.get("offline_created")):
        score += 8.0
        reasons.append("Originated offline; requires extra verification")

    if sla_minutes_remaining <= 0:
        score += 15.0
        reasons.append("SLA breach risk: overdue")
    elif sla_minutes_remaining <= 5:
        score += 8.0
        reasons.append("SLA deadline approaching")

    urgency_tier = "low"
    if score >= 85:
        urgency_tier = "critical"
    elif score >= 60:
        urgency_tier = "high"
    elif score >= 35:
        urgency_tier = "medium"

    return PendingApprovalIntelView(
        **item.model_dump(),
        priority_score=round(score, 2),
        urgency_tier=urgency_tier,
        sla_due_at=sla_due_at,
        sla_minutes_remaining=sla_minutes_remaining,
        ranking_reasons=reasons,
        age_minutes=age_minutes,
    )
