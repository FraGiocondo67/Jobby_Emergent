"""Vista admin di sola lettura su public.missions, cross-verticale (pagina
"Missioni" di jobby-admin, che sostituisce la stessa vista di Retool).

Gli endpoint di verticale /admin/{pulizie|artigiani|babysitting|driver}/
richieste restano come sono: servono all'assegnazione manuale dei provider e
restituiscono solo le richieste aperte di una verticale. Questi invece
coprono tutte le missioni, in ogni stato, per supporto/diagnosi. Nessuna
azione scrivente qui.

I filtri usano la colonna `status` di primo livello (enum mission_status),
non `brief_answers.stato` (stato di business specifico di ogni verticale).
Nella lista `brief_answers` non viene selezionato (può contenere foto in
base64): arriva solo nel dettaglio.
"""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from core_pg import db
from deps_pg import require_admin

router = APIRouter()

MISSION_STATUSES = (
    "draft", "published", "matched", "confirmed", "in_progress",
    "completed", "reviewed", "disputed", "cancelled",
)

_PEOPLE = (
    "client:users!missions_client_id_fkey(id, full_name, email, phone), "
    "provider:users!missions_provider_id_fkey(id, full_name, email, phone), "
    "service_categories(name_it, slug)"
)

_LIST_COLS = (
    "id, title, category_id, client_id, provider_id, status, payment_status, address, "
    "scheduled_at, duration_hours, price_agreed, created_at, confirmed_at, checkin_at, "
    "checkout_at, cancelled_at, " + _PEOPLE
)


@router.get("/admin/missions")
async def admin_list_missions(
    status: Optional[str] = None,
    category_id: Optional[str] = None,
    category_slug: Optional[str] = None,
    client_id: Optional[str] = None,
    provider_id: Optional[str] = None,
    user_id: Optional[str] = Query(None, description="Cliente O provider"),
    created_from: Optional[str] = Query(None, description="ISO date/datetime, incluso"),
    created_to: Optional[str] = Query(None, description="ISO date/datetime, escluso"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    _=Depends(require_admin),
):
    if status and status not in MISSION_STATUSES:
        raise HTTPException(status_code=400, detail="invalid_status")
    if category_slug and not category_id:
        cat = db.table("service_categories").select("id").eq("slug", category_slug).limit(1).execute()
        if not cat.data:
            return {"items": [], "total": 0, "limit": limit, "offset": offset}
        category_id = cat.data[0]["id"]

    q = db.table("missions").select(_LIST_COLS, count="exact")
    if status:
        q = q.eq("status", status)
    if category_id:
        q = q.eq("category_id", category_id)
    if client_id:
        q = q.eq("client_id", client_id)
    if provider_id:
        q = q.eq("provider_id", provider_id)
    if user_id:
        q = q.or_(f"client_id.eq.{user_id},provider_id.eq.{user_id}")
    if created_from:
        q = q.gte("created_at", created_from)
    if created_to:
        q = q.lt("created_at", created_to)
    res = q.order("created_at", desc=True).range(offset, offset + limit - 1).execute()
    return {"items": res.data or [], "total": res.count or 0, "limit": limit, "offset": offset}


@router.get("/admin/missions/{mission_id}")
async def admin_get_mission(mission_id: str, _=Depends(require_admin)):
    """Dettaglio completo, senza il controllo di appartenenza cliente/provider
    degli endpoint normali. Include eventuali claims/dispute della missione."""
    res = (
        db.table("missions")
        .select("*, " + _PEOPLE + ", cancelled_by_user:users!missions_cancelled_by_fkey(full_name, email)")
        .eq("id", mission_id).limit(1).execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="mission_not_found")
    mission = res.data[0]
    mission.pop("location", None)  # geography WKB, illeggibile in UI
    claims = db.table("claims").select("*").eq("mission_id", mission_id).order("created_at", desc=True).execute().data or []
    disputes = db.table("disputes").select("*").eq("mission_id", mission_id).order("created_at", desc=True).execute().data or []
    return {"mission": mission, "claims": claims, "disputes": disputes}
