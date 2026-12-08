-- Blocco 13 (08/12/2026): fix matching Babysitting Libretto Famiglia.
-- La RPC richiedeva documents.babysitting_lf_inps_registered, chiave che
-- nessun endpoint scrive: POST /onboarding/lf/inps (routers/provider_onboarding.py)
-- scrive documents.lf_inps_registered. Risultato: nessuna babysitter persona_lf
-- era mai abbinabile. Ora si accetta una qualunque delle due chiavi.
-- Applicata al progetto Supabase axiemfglsjknecvwtypm con apply_migration.
CREATE OR REPLACE FUNCTION public.babysitting_compatible_providers(p_binario text DEFAULT 'persona_lf'::text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_durata_ore numeric DEFAULT 0, p_materie text[] DEFAULT NULL::text[])
 RETURNS TABLE(provider_id uuid, full_name text, business_name text, avg_rating numeric, trust_score numeric, distance_km numeric, listino jsonb, profile jsonb, casellario_ok boolean)
 LANGUAGE sql
 STABLE
AS $function$
    select
        pp.user_id as provider_id,
        u.full_name,
        pp.business_data ->> 'business_name' as business_name,
        pp.avg_rating,
        pp.trust_score,
        case when pp.location is not null and p_lat is not null and p_lng is not null
            then round((st_distance(pp.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) / 1000)::numeric, 1)
            else null
        end as distance_km,
        pp.price_list -> 'babysitting' -> 'listino' as listino,
        pp.price_list -> 'babysitting' -> 'profile' as profile,
        coalesce((pp.documents ->> 'casellario_verified')::boolean, false) as casellario_ok
    from public.profiles_provider pp
    join public.users u on u.id = pp.user_id
    where
        u.status = 'active'
        and pp.price_list -> 'babysitting' ? 'listino'
        and (pp.price_list -> 'babysitting' -> 'listino' ->> 'binario') = p_binario
        and (
            p_binario <> 'persona_lf'
            or coalesce((pp.documents ->> 'babysitting_lf_inps_registered')::boolean, false)
            or coalesce((pp.documents ->> 'lf_inps_registered')::boolean, false)
        )
        and coalesce((pp.price_list -> 'babysitting' -> 'listino' ->> 'minimo_ore')::numeric, 0) <= p_durata_ore
        and (
            p_materie is null or cardinality(p_materie) = 0
            or (pp.price_list -> 'babysitting' -> 'listino' -> 'materie') ?& p_materie
        )
        and (
            pp.location is null or p_lat is null or p_lng is null
            or st_dwithin(
                pp.location,
                st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography,
                coalesce((pp.price_list -> 'babysitting' -> 'listino' ->> 'raggio_km')::numeric, 15) * 1000
            )
        )
    order by pp.trust_score desc nulls last;
$function$;
