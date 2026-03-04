from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from statistics import median

from sqlalchemy.orm import Session

from app.db.models import ApprovalRecord, DecisionLog, ServiceTicket, WorkflowEvent
from app.schemas.analytics import (
    AgentPerformanceResponse,
    AgentPerformanceRow,
    AnalyticsOverviewResponse,
    ApprovalSlaPoint,
    ApprovalSlaResponse,
    ConfidenceBin,
    EscalationHotspotsResponse,
    NamedCount,
    TimeSeriesPoint,
    WorkflowModeStats,
)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _safe_json(raw: str | None, default):
    try:
        return json.loads(raw) if raw else default
    except json.JSONDecodeError:
        return default


def _window_start(now: datetime, window: str) -> datetime:
    mapping = {"24h": timedelta(hours=24), "7d": timedelta(days=7), "30d": timedelta(days=30)}
    return now - mapping.get(window, timedelta(hours=24))


def _bucket_key(dt: datetime, bucket: str) -> datetime:
    dt = _as_utc(dt) or datetime.now(timezone.utc)
    if bucket == "day":
        return dt.replace(hour=0, minute=0, second=0, microsecond=0)
    return dt.replace(minute=0, second=0, microsecond=0)


def _p95(values: list[int]) -> int | None:
    if not values:
        return None
    ordered = sorted(values)
    idx = int(round((len(ordered) - 1) * 0.95))
    return ordered[idx]


def _agent_performance_rows(events: list[WorkflowEvent]) -> list[AgentPerformanceRow]:
    grouped: dict[str, list[int]] = defaultdict(list)
    for event in events:
        if event.event_type != "AGENT_COMPLETED":
            continue
        if not event.agent_name or event.duration_ms is None:
            continue
        grouped[event.agent_name].append(event.duration_ms)

    rows: list[AgentPerformanceRow] = []
    for agent_name, durations in sorted(grouped.items()):
        rows.append(
            AgentPerformanceRow(
                agent_name=agent_name,
                runs=len(durations),
                p50_duration_ms=int(median(durations)) if durations else None,
                p95_duration_ms=_p95(durations),
            )
        )
    return rows


def build_overview(db: Session, *, window: str = "24h", bucket: str = "hour") -> AnalyticsOverviewResponse:
    now = datetime.now(timezone.utc)
    start = _window_start(now, window)
    bucket = "day" if bucket == "day" else "hour"

    logs = db.query(DecisionLog).all()
    approvals = db.query(ApprovalRecord).all()
    tickets = db.query(ServiceTicket).all()
    events = db.query(WorkflowEvent).all()

    logs_in_window = [log for log in logs if (_as_utc(log.timestamp) or now) >= start]
    approvals_in_window = [a for a in approvals if (_as_utc(a.created_at) or now) >= start]
    events_in_window = [e for e in events if (_as_utc(e.timestamp) or now) >= start]

    # Escalations series
    escalations_bucket: dict[datetime, int] = defaultdict(int)
    for log in logs_in_window:
        if log.agent_name == "EscalationAgent" and bool(log.escalation_required):
            escalations_bucket[_bucket_key(_as_utc(log.timestamp) or now, bucket)] += 1

    # Confidence trend
    confidence_bucket: dict[datetime, list[float]] = defaultdict(list)
    for log in logs_in_window:
        if log.confidence is not None:
            confidence_bucket[_bucket_key(_as_utc(log.timestamp) or now, bucket)].append(log.confidence * 100.0)

    # Resolved trend (bucket by updated_at if present, else created_at)
    resolved_bucket: dict[datetime, int] = defaultdict(int)
    for ticket in tickets:
        if ticket.status != "RESOLVED":
            continue
        ts = _as_utc(ticket.updated_at) or _as_utc(ticket.created_at)
        if ts and ts >= start:
            resolved_bucket[_bucket_key(ts, bucket)] += 1

    # Approval turnaround
    logs_by_id = {log.id: log for log in logs}
    approval_turnaround_bucket: dict[datetime, list[float]] = defaultdict(list)
    for approval in approvals_in_window:
        decision_log = logs_by_id.get(approval.decision_log_id)
        if not decision_log:
            continue
        start_ts = _as_utc(decision_log.timestamp)
        end_ts = _as_utc(approval.created_at)
        if not start_ts or not end_ts:
            continue
        minutes = max(0.0, (end_ts - start_ts).total_seconds() / 60.0)
        approval_turnaround_bucket[_bucket_key(end_ts, bucket)].append(minutes)

    # Distributions
    confidence_hist = [0, 0, 0, 0, 0]
    risk_dist: dict[str, int] = defaultdict(int)
    reason_freq: dict[str, int] = defaultdict(int)

    for log in logs_in_window:
        if log.confidence is not None:
            pct = max(0.0, min(100.0, log.confidence * 100.0))
            idx = min(4, int(pct // 20))
            confidence_hist[idx] += 1
        if log.agent_name == "TriageAgent":
            out = _safe_json(log.output_json, {})
            risk = str(out.get("risk_level", "unknown")).lower()
            risk_dist[risk] += 1
        if log.agent_name == "EscalationAgent":
            out = _safe_json(log.output_json, {})
            for code in out.get("reason_codes", []) or []:
                reason_freq[str(code)] += 1

    # Workflow mode stats
    mode_counts: dict[str, int] = defaultdict(int)
    for event in events_in_window:
        if event.event_type != "WORKFLOW_COMPLETED":
            continue
        payload = _safe_json(event.payload_json, {})
        mode = str(payload.get("source_mode", "llm"))
        mode_counts[mode] += 1

    escalations = [TimeSeriesPoint(bucket_start=k, value=float(v)) for k, v in sorted(escalations_bucket.items())]
    confidence_pct = [
        TimeSeriesPoint(bucket_start=k, value=round(sum(vals) / len(vals), 2))
        for k, vals in sorted(confidence_bucket.items())
        if vals
    ]
    resolved = [TimeSeriesPoint(bucket_start=k, value=float(v)) for k, v in sorted(resolved_bucket.items())]
    approval_turnaround = [
        TimeSeriesPoint(bucket_start=k, value=round(sum(vals) / len(vals), 2))
        for k, vals in sorted(approval_turnaround_bucket.items())
        if vals
    ]

    return AnalyticsOverviewResponse(
        window=window,
        bucket=bucket,
        escalations=escalations,
        approval_turnaround_minutes=approval_turnaround,
        confidence_pct=confidence_pct,
        resolved_tickets=resolved,
        confidence_histogram=[
            ConfidenceBin(label="0-20", count=confidence_hist[0]),
            ConfidenceBin(label="20-40", count=confidence_hist[1]),
            ConfidenceBin(label="40-60", count=confidence_hist[2]),
            ConfidenceBin(label="60-80", count=confidence_hist[3]),
            ConfidenceBin(label="80-100", count=confidence_hist[4]),
        ],
        risk_distribution=[NamedCount(name=k, count=v) for k, v in sorted(risk_dist.items(), key=lambda i: (-i[1], i[0]))],
        reason_code_frequency=[NamedCount(name=k, count=v) for k, v in sorted(reason_freq.items(), key=lambda i: (-i[1], i[0]))],
        agent_performance=_agent_performance_rows(events_in_window),
        workflow_mode_stats=[WorkflowModeStats(source_mode=k, runs=v) for k, v in sorted(mode_counts.items(), key=lambda i: (-i[1], i[0]))],
    )


def build_escalation_hotspots(db: Session, *, window: str = "7d") -> EscalationHotspotsResponse:
    now = datetime.now(timezone.utc)
    start = _window_start(now, window)

    logs = db.query(DecisionLog).all()
    tickets = {t.ticket_id: t for t in db.query(ServiceTicket).all()}

    reason_freq: dict[str, int] = defaultdict(int)
    location_freq: dict[str, int] = defaultdict(int)

    for log in logs:
        ts = _as_utc(log.timestamp) or now
        if ts < start:
            continue
        if log.agent_name != "EscalationAgent":
            continue
        out = _safe_json(log.output_json, {})
        for code in out.get("reason_codes", []) or []:
            reason_freq[str(code)] += 1
        ticket = tickets.get(log.ticket_id)
        if ticket and ticket.location_context:
            location_freq[ticket.location_context] += 1

    return EscalationHotspotsResponse(
        window=window,
        top_reason_codes=[NamedCount(name=k, count=v) for k, v in sorted(reason_freq.items(), key=lambda i: (-i[1], i[0]))[:10]],
        top_locations=[NamedCount(name=k, count=v) for k, v in sorted(location_freq.items(), key=lambda i: (-i[1], i[0]))[:10]],
    )


def build_agent_performance(db: Session, *, window: str = "24h") -> AgentPerformanceResponse:
    now = datetime.now(timezone.utc)
    start = _window_start(now, window)
    events = [e for e in db.query(WorkflowEvent).all() if (_as_utc(e.timestamp) or now) >= start]
    return AgentPerformanceResponse(window=window, agents=_agent_performance_rows(events))


def build_approval_sla(db: Session, *, window: str = "24h", bucket: str = "hour") -> ApprovalSlaResponse:
    now = datetime.now(timezone.utc)
    start = _window_start(now, window)
    bucket = "day" if bucket == "day" else "hour"

    approvals = [a for a in db.query(ApprovalRecord).all() if (_as_utc(a.created_at) or now) >= start]
    logs_by_id = {log.id: log for log in db.query(DecisionLog).all()}

    grouped: dict[datetime, list[float]] = defaultdict(list)
    breaches: dict[datetime, int] = defaultdict(int)
    counts: dict[datetime, int] = defaultdict(int)

    for approval in approvals:
        decision_log = logs_by_id.get(approval.decision_log_id)
        if not decision_log:
            continue
        start_ts = _as_utc(decision_log.timestamp)
        end_ts = _as_utc(approval.created_at)
        if not start_ts or not end_ts:
            continue
        minutes = max(0.0, (end_ts - start_ts).total_seconds() / 60.0)
        key = _bucket_key(end_ts, bucket)
        grouped[key].append(minutes)
        counts[key] += 1
        if minutes > 30:
            breaches[key] += 1

    points: list[ApprovalSlaPoint] = []
    for key in sorted(grouped.keys()):
        vals = grouped[key]
        points.append(
            ApprovalSlaPoint(
                bucket_start=key,
                avg_minutes=round(sum(vals) / len(vals), 2),
                breaches=breaches.get(key, 0),
                approvals=counts.get(key, 0),
            )
        )

    return ApprovalSlaResponse(window=window, bucket=bucket, points=points)
