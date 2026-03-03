"""
Offline reconciliation service.

When a field device reconnects it posts a batch of mutations that happened
while it was offline.  This module replays them in order, applying a
last-write-wins strategy based on client_timestamp vs server updated_at.

After reconciliation, the caller is responsible for triggering the AI
workflow on any newly created tickets (see /sync/reconcile in main.py).
"""

import json
import uuid
from datetime import datetime, timezone
from typing import List

from sqlalchemy.orm import Session

from app.db.models import ServiceTicket
from app.schemas.approval import OfflineMutation


def _parse_client_timestamp(value: str | None, fallback: datetime) -> datetime:
    try:
        parsed = datetime.fromisoformat(value or "")
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed
    except (ValueError, TypeError):
        return fallback


def _server_timestamp(ticket: ServiceTicket, fallback: datetime) -> datetime:
    ts = ticket.updated_at or ticket.created_at or fallback
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts


def _is_client_newer(mutation: OfflineMutation, ticket: ServiceTicket, fallback_now: datetime) -> bool:
    client_ts = _parse_client_timestamp(mutation.client_timestamp, fallback_now)
    server_ts = _server_timestamp(ticket, fallback_now)
    return client_ts > server_ts


def reconcile_mutations(
    db: Session,
    mutations: List[OfflineMutation],
    device_id: str,
) -> dict:
    results = []
    conflicts = []
    new_ticket_ids: list[str] = []

    for mutation in mutations:
        try:
            was_created = _process_mutation(db, mutation, results, conflicts)
            if was_created:
                # Extract the ticket_id from the last results entry
                if results and results[-1].get("status") == "created":
                    new_ticket_ids.append(results[-1]["ticket_id"])
        except Exception as exc:
            conflicts.append(
                {
                    "local_id": mutation.local_id,
                    "reason": f"UNEXPECTED_ERROR: {exc}",
                }
            )

    return {
        "device_id": device_id,
        "processed": len(results),
        "conflicts": len(conflicts),
        "results": results,
        "conflict_details": conflicts,
        "new_ticket_ids": new_ticket_ids,
        "server_timestamp": datetime.now(timezone.utc).isoformat(),
    }


def _process_mutation(
    db: Session,
    mutation: OfflineMutation,
    results: list,
    conflicts: list,
) -> bool:
    """
    Process a single mutation.

    Returns True if a new ticket was created (so the caller can trigger AI workflow).
    """
    op = mutation.operation
    payload = mutation.payload
    now = datetime.now(timezone.utc)

    if op == "create_ticket":
        existing = db.query(ServiceTicket).filter(
            ServiceTicket.ticket_id == payload.get("ticket_id")
        ).first()

        if existing:
            # Ticket already exists on server — apply last-write-wins
            try:
                client_ts = datetime.fromisoformat(mutation.client_timestamp)
                # Make timezone-aware if naive
                if client_ts.tzinfo is None:
                    client_ts = client_ts.replace(tzinfo=timezone.utc)
            except (ValueError, AttributeError):
                client_ts = now

            server_ts = existing.updated_at or existing.created_at
            if server_ts is not None and server_ts.tzinfo is None:
                server_ts = server_ts.replace(tzinfo=timezone.utc)

            if server_ts is None or client_ts > server_ts:
                existing.issue_text = payload.get("issue_text", existing.issue_text)
                existing.evidence_json = json.dumps(payload.get("evidence", {}))
                existing.updated_at = now
                existing.synced_at = now
                db.commit()
                results.append(
                    {
                        "local_id": mutation.local_id,
                        "status": "merged",
                        "ticket_id": existing.ticket_id,
                    }
                )
            else:
                conflicts.append(
                    {
                        "local_id": mutation.local_id,
                        "reason": "SERVER_NEWER",
                        "ticket_id": existing.ticket_id,
                    }
                )
            return False
        else:
            db_ticket = ServiceTicket(
                ticket_id=payload.get("ticket_id") or str(uuid.uuid4()),
                workflow_id=payload.get("workflow_id") or str(uuid.uuid4()),
                status="DRAFT",
                priority=payload.get("priority", "medium"),
                issue_text=payload.get("issue_text", ""),
                location_context=payload.get("location_context"),
                assigned_tech=payload.get("assigned_tech"),
                evidence_json=json.dumps(payload.get("evidence", {})),
                offline_created=True,
                synced_at=now,
            )
            db.add(db_ticket)
            db.commit()
            results.append(
                {
                    "local_id": mutation.local_id,
                    "status": "created",
                    "ticket_id": db_ticket.ticket_id,
                }
            )
            return True

    elif op == "update_ticket":
        ticket_id = payload.get("ticket_id")
        existing = db.query(ServiceTicket).filter(
            ServiceTicket.ticket_id == ticket_id
        ).first()

        if existing:
            if _is_client_newer(mutation, existing, now):
                if payload.get("evidence") is not None:
                    existing.evidence_json = json.dumps(payload["evidence"])
                if payload.get("status"):
                    existing.status = payload["status"]
                existing.updated_at = now
                existing.synced_at = now
                db.commit()
                results.append(
                    {
                        "local_id": mutation.local_id,
                        "status": "updated",
                        "ticket_id": ticket_id,
                    }
                )
            else:
                conflicts.append(
                    {
                        "local_id": mutation.local_id,
                        "reason": "SERVER_NEWER",
                        "ticket_id": ticket_id,
                    }
                )
        else:
            conflicts.append(
                {
                    "local_id": mutation.local_id,
                    "reason": "TICKET_NOT_FOUND",
                    "ticket_id": ticket_id,
                }
            )
        return False

    elif op == "add_evidence":
        ticket_id = payload.get("ticket_id")
        existing = db.query(ServiceTicket).filter(
            ServiceTicket.ticket_id == ticket_id
        ).first()

        if existing:
            if _is_client_newer(mutation, existing, now):
                try:
                    current = json.loads(existing.evidence_json or "{}")
                except json.JSONDecodeError:
                    current = {}
                current.update(payload.get("evidence", {}))
                existing.evidence_json = json.dumps(current)
                existing.updated_at = now
                existing.synced_at = now
                db.commit()
                results.append(
                    {
                        "local_id": mutation.local_id,
                        "status": "evidence_merged",
                        "ticket_id": ticket_id,
                    }
                )
            else:
                conflicts.append(
                    {
                        "local_id": mutation.local_id,
                        "reason": "SERVER_NEWER",
                        "ticket_id": ticket_id,
                    }
                )
        else:
            conflicts.append(
                {
                    "local_id": mutation.local_id,
                    "reason": "TICKET_NOT_FOUND",
                    "ticket_id": ticket_id,
                }
            )
        return False

    else:
        conflicts.append(
            {
                "local_id": mutation.local_id,
                "reason": f"UNKNOWN_OPERATION: {op}",
            }
        )
        return False
