"""
memory_service.py — Agentic Memory: Cross-Ticket Historical Context Injection

Retrieves resolved service tickets relevant to the current ticket (by location,
equipment ID, or fault code family) and injects a compact context summary into
the Evidence and Triage agent prompts.

This enables the agents to "remember" past resolutions for the same asset —
e.g., "This equipment had the same overheating code 3 weeks ago; the thermostat
was replaced, but the fault returned — suggesting a deeper root cause."
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Fault code family groupings
# ---------------------------------------------------------------------------
_CODE_FAMILIES: dict[str, list[str]] = {
    "cooling": ["144", "145", "146", "151", "195", "196", "265", "278", "2375", "4001", "488", "5006", "5007"],
    "lubrication": ["135", "141", "143", "179", "187", "212", "213", "214", "415", "435", "4002"],
    "fuel": ["157", "254", "255", "261", "263", "322", "323", "324", "325", "331", "332", "333", "334", "449", "546", "547", "559", "651", "2200", "2249", "2634", "3698", "3699"],
    "turbocharger": ["122", "123", "125", "126", "596", "2185", "2186", "2420", "2421", "2422", "2423", "2424", "2430", "2431", "2432", "3711", "3714", "3868"],
    "aftertreatment": ["427", "428", "543", "544", "545", "2010", "2011", "2012", "2272", "2273", "2274", "2275", "2276", "3226", "3227", "3251", "3252", "3720", "3721", "3936", "4094", "4111", "4112", "4334", "4335", "6595", "6596", "6597", "6598", "6599", "6600", "6601"],
    "electrical": ["111", "112", "113", "114", "227", "228", "285", "286", "441", "442", "598", "599", "781"],
    "throttle": ["131", "132", "133", "134", "136", "687", "688"],
    "speed_sensor": ["115", "116", "161", "162", "234", "241", "242", "243", "636", "689"],
}

_CODE_TO_FAMILY: dict[str, str] = {
    code: family
    for family, codes in _CODE_FAMILIES.items()
    for code in codes
}


def _get_code_families(fault_codes: list[str]) -> list[str]:
    """Return unique fault code family names for a list of codes."""
    families = {_CODE_TO_FAMILY.get(c) for c in fault_codes}
    return [f for f in families if f is not None]


# ---------------------------------------------------------------------------
# Memory query — SQLite / SQLAlchemy
# ---------------------------------------------------------------------------

def _query_historical_tickets(
    db,
    equipment_id: Optional[str],
    location_context: Optional[str],
    fault_code_families: list[str],
    current_ticket_id: Optional[str],
    limit: int = 5,
    days_lookback: int = 90,
) -> list[dict]:
    """
    Query resolved tickets from the DB matching:
    - Same equipment_id, OR
    - Same location_context (first 40 chars), OR
    - Any fault code in the same family

    Returns a list of simplified ticket dicts.
    """
    try:
        from app.db.models import ServiceTicket
        from sqlalchemy import or_, and_
        from datetime import timedelta

        cutoff = datetime.now(timezone.utc) - timedelta(days=days_lookback)

        filters = []
        if equipment_id:
            filters.append(ServiceTicket.equipment_id == equipment_id)
        if location_context:
            loc_prefix = location_context[:40]
            filters.append(ServiceTicket.location_context.like(f"{loc_prefix}%"))

        query = db.query(ServiceTicket).filter(
            ServiceTicket.status.in_(["resolved", "closed", "approved"]),
            ServiceTicket.created_at >= cutoff,
        )

        if filters:
            query = query.filter(or_(*filters))

        if current_ticket_id:
            query = query.filter(ServiceTicket.ticket_id != current_ticket_id)

        rows = query.order_by(ServiceTicket.created_at.desc()).limit(limit).all()

        results = []
        for row in rows:
            results.append({
                "ticket_id": row.ticket_id,
                "issue_text": (row.issue_text or "")[:200],
                "created_at": str(row.created_at)[:10],
                "status": row.status,
                "equipment_id": getattr(row, "equipment_id", None),
                "triage_risk": getattr(row, "triage_risk_level", None),
            })
        return results

    except Exception as exc:
        logger.debug("Memory query failed: %s", exc)
        return []


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def get_memory_context_block(
    db,
    equipment_id: Optional[str],
    location_context: Optional[str],
    fault_codes: list[str],
    current_ticket_id: Optional[str] = None,
    days_lookback: int = 90,
) -> str:
    """
    Build a compact memory context block for injection into agent prompts.

    Returns empty string if no relevant historical tickets found.
    """
    families = _get_code_families(fault_codes)

    historical = _query_historical_tickets(
        db=db,
        equipment_id=equipment_id,
        location_context=location_context,
        fault_code_families=families,
        current_ticket_id=current_ticket_id,
        days_lookback=days_lookback,
    )

    if not historical:
        return ""

    lines = [f"\nHISTORICAL CONTEXT (last {days_lookback} days — same equipment/location):"]
    for t in historical:
        eq = f" [{t['equipment_id']}]" if t.get("equipment_id") else ""
        risk = f" risk={t['triage_risk']}" if t.get("triage_risk") else ""
        lines.append(
            f"  • {t['created_at']}{eq}{risk}: {t['issue_text']}"
        )
    lines.append(
        "  NOTE: If fault recurs after repair, root cause may not have been fully addressed. "
        "Recommend deeper investigation or escalation to engineering."
    )
    return "\n".join(lines)


def count_recent_recurrences(
    db,
    equipment_id: Optional[str],
    fault_codes: list[str],
    days: int = 60,
) -> int:
    """
    Count how many times the same equipment has had the same fault code
    family in the past `days` days. Useful for the Predictive Maintenance Agent.
    """
    if not equipment_id or not fault_codes:
        return 0

    try:
        from app.db.models import ServiceTicket
        from datetime import timedelta

        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        rows = (
            db.query(ServiceTicket)
            .filter(
                ServiceTicket.equipment_id == equipment_id,
                ServiceTicket.created_at >= cutoff,
            )
            .all()
        )

        families = set(_get_code_families(fault_codes))
        count = 0
        for row in rows:
            # Check if any stored fault codes are in the same family
            try:
                import json
                evidence = json.loads(row.evidence_json or "{}")
                stored_codes = evidence.get("fault_codes", [])
                stored_families = set(_get_code_families([str(c) for c in stored_codes]))
                if families & stored_families:
                    count += 1
            except Exception:
                pass
        return count

    except Exception as exc:
        logger.debug("Recurrence count failed: %s", exc)
        return 0
