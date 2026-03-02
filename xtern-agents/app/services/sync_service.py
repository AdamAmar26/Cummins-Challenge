"""
Offline reconciliation service.

When a field device reconnects it posts a batch of mutations that happened
while it was offline.  This module replays them in order, applying a
last-write-wins strategy based on client_timestamp vs server updated_at.
"""

import json
import uuid
from datetime import datetime
from typing import List

from sqlalchemy.orm import Session

from app.db.models import ServiceTicket
from app.schemas.approval import OfflineMutation


def reconcile_mutations(
    db: Session,
    mutations: List[OfflineMutation],
    device_id: str,
) -> dict:
    results = []
    conflicts = []

    for mutation in mutations:
        try:
            _process_mutation(db, mutation, results, conflicts)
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
        "server_timestamp": datetime.utcnow().isoformat(),
    }


def _process_mutation(
    db: Session,
    mutation: OfflineMutation,
    results: list,
    conflicts: list,
) -> None:
    op = mutation.operation
    payload = mutation.payload

    if op == "create_ticket":
        existing = db.query(ServiceTicket).filter(
            ServiceTicket.ticket_id == payload.get("ticket_id")
        ).first()

        if existing:
            # Ticket already exists on server — apply last-write-wins
            try:
                client_ts = datetime.fromisoformat(mutation.client_timestamp)
            except ValueError:
                client_ts = datetime.utcnow()

            server_ts = existing.updated_at or existing.created_at
            if server_ts is None or client_ts > server_ts:
                existing.issue_text = payload.get("issue_text", existing.issue_text)
                existing.evidence_json = json.dumps(payload.get("evidence", {}))
                existing.updated_at = datetime.utcnow()
                existing.synced_at = datetime.utcnow()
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
        else:
            db_ticket = ServiceTicket(
                ticket_id=payload.get("ticket_id") or str(uuid.uuid4()),
                workflow_id=payload.get("workflow_id") or str(uuid.uuid4()),
                status=payload.get("status", "DRAFT"),
                priority=payload.get("priority", "medium"),
                issue_text=payload.get("issue_text", ""),
                location_context=payload.get("location_context"),
                assigned_tech=payload.get("assigned_tech"),
                evidence_json=json.dumps(payload.get("evidence", {})),
                offline_created=True,
                synced_at=datetime.utcnow(),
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

    elif op == "update_ticket":
        ticket_id = payload.get("ticket_id")
        existing = db.query(ServiceTicket).filter(
            ServiceTicket.ticket_id == ticket_id
        ).first()

        if existing:
            if payload.get("evidence") is not None:
                existing.evidence_json = json.dumps(payload["evidence"])
            if payload.get("status"):
                existing.status = payload["status"]
            existing.updated_at = datetime.utcnow()
            existing.synced_at = datetime.utcnow()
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
                    "reason": "TICKET_NOT_FOUND",
                    "ticket_id": ticket_id,
                }
            )

    elif op == "add_evidence":
        ticket_id = payload.get("ticket_id")
        existing = db.query(ServiceTicket).filter(
            ServiceTicket.ticket_id == ticket_id
        ).first()

        if existing:
            try:
                current = json.loads(existing.evidence_json or "{}")
            except json.JSONDecodeError:
                current = {}
            current.update(payload.get("evidence", {}))
            existing.evidence_json = json.dumps(current)
            existing.updated_at = datetime.utcnow()
            existing.synced_at = datetime.utcnow()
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
                    "reason": "TICKET_NOT_FOUND",
                    "ticket_id": ticket_id,
                }
            )
    else:
        conflicts.append(
            {
                "local_id": mutation.local_id,
                "reason": f"UNKNOWN_OPERATION: {op}",
            }
        )
