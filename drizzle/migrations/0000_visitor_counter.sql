CREATE TABLE public.site_stats (
  id text PRIMARY KEY,
  visits bigint NOT NULL DEFAULT 0
);
CREATE TABLE public.visitor_sessions (
  session_id uuid PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.site_stats, public.visitor_sessions TO service_role;
ALTER TABLE public.site_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;

INSERT INTO public.site_stats (id, visits) VALUES ('site', 0);

CREATE FUNCTION public.register_visit(p_session uuid)
RETURNS bigint
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v bigint;
  n integer;
BEGIN
  INSERT INTO public.visitor_sessions (session_id) VALUES (p_session)
  ON CONFLICT (session_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN
    UPDATE public.site_stats SET visits = visits + 1 WHERE id = 'site' RETURNING visits INTO v;
  ELSE
    SELECT visits INTO v FROM public.site_stats WHERE id = 'site';
  END IF;
  RETURN v;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.register_visit(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_visit(uuid) TO service_role;