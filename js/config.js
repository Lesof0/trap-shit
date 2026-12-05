/* Réglages du site.
   Supabase : Project Settings → API (ou API Keys) dans le tableau de bord Supabase.
   - supabaseUrl : la « Project URL », https://xxxx.supabase.co
   - supabaseCle : la clé « anon » ou « publishable ». Elle est faite pour être publique : ce sont les règles RLS qui protègent les données.
   ⚠ JAMAIS la clé « service_role » ou « secret » ici : elle donne tous les droits sur la base.
   Laissés vides : le site marche sans comptes, les parties restent dans le navigateur. */
window.APPRAP_CONFIG = {
  supabaseUrl: 'https://mxyfvckijrtxtehuddvq.supabase.co',
  supabaseCle: 'sb_publishable_vb5jwVN0aMiN2W-ytZUz0g_smSEJ3A_'
};
