CREATE FUNCTION public.register_visit(p_session uuid)
RETURNS bigint
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.visit_sessions (session)
  VALUES (p_session)
  ON CONFLICT (session) DO NOTHING;

  RETURN (SELECT count(*) FROM public.visit_sessions);
END;
$$;
--> statement-breakpoint
REVOKE ALL ON TABLE public.visit_sessions FROM PUBLIC;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION public.register_visit(uuid) FROM PUBLIC;
