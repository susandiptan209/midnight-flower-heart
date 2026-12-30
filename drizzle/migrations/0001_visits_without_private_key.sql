ALTER FUNCTION public.register_visit(uuid) SECURITY DEFINER;
ALTER FUNCTION public.register_visit(uuid) SET search_path = public, pg_temp;
GRANT EXECUTE ON FUNCTION public.register_visit(uuid) TO anon;