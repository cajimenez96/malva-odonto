-- MAL-18: new role 'administrador' (user management only, no clinical access).
-- ALTER TYPE ... ADD VALUE cannot be used in the transaction that adds it, so the
-- policies that rely on the new value live in 20261206000100_admin_role_policies.sql.
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'administrador';
