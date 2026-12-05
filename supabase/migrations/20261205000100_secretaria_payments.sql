-- S18: a secretaria can register payments on behalf of a doctor.
-- Before (S17): INSERT only when doctor_id = registered_by = auth.uid() AND role = 'odontologa'
--   (policy "movements_insert_own_account"), so a secretaria could not insert anything.
-- After: that rule OR the secretaria rule: type = 'pago', registered_by = auth.uid(),
--   and doctor_id is a profile with role 'odontologa'. Cargos stay doctor-only.
--   profiles_select_all lets every authenticated user read profiles, so a plain EXISTS works.
--   UPDATE/DELETE stay denied (no policy).
DROP POLICY "movements_insert_own_account" ON public.account_movements;

CREATE POLICY "movements_insert_by_role" ON public.account_movements
  FOR INSERT TO authenticated
  WITH CHECK (
    registered_by = auth.uid()
    AND (
      (
        public.get_my_role() = 'odontologa'
        AND doctor_id = auth.uid()
      )
      OR (
        public.get_my_role() = 'secretaria'
        AND type = 'pago'
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = doctor_id AND p.role = 'odontologa'
        )
      )
    )
  );
