-- ============================================================================
-- HANYAR TSIRA: Global Hausa Account Update Broadcast to All Active Members
-- Run this script once inside Supabase SQL Editor (postgres role) to create
-- the broadcast record and send the Hausa notification to all active users.
-- ============================================================================

DO $$
DECLARE
  v_broadcast_id uuid;
  v_admin_id uuid;
  v_title text := 'Sanarwa Mai Muhimmanci: Ku Sabunta Asusunku (Update Account)';
  v_body text := E'Assalamu Alaikum \x27yan uwa masu albarka,\n\nMuna sanar da dukkan masu amfani da manhajar HANYAR TSIRA cewa an ƙara sabbin gyare-gyare da ingantattun tsare-tsare a cikin app ɗin, ciki har da damar buɗe asusu ko shiga ta hanyar Gmail da Kalmar Sirri (Password) baya ga Shiga da Google.\n\nMuna roƙon kowa ya sabunta asusunsa (Update Account) ta bin waɗannan matakan:\n1. Shiga shafin Profile (Asusu) ka danna Edit Profile domin sabunta sunanka, @username, da hotonka.\n2. Shiga shafin Settings (Saituna) -> Sabunta Asusu da Kalmar Sirri domin saita ko sabunta Password ɗinka da lambar tsaro (PIN).\n3. Tabbatar kana amfani da sabuwar manhajar Hanyar Tsira.\n\nAllah Ya sa mu dace, Amin.';
  v_sent integer := 0;
BEGIN
  SELECT user_id INTO v_admin_id
  FROM public.admin_users
  WHERE is_active = true
  ORDER BY created_at ASC
  LIMIT 1;

  INSERT INTO public.notification_broadcasts (
    title_en,
    title_ha,
    body_en,
    body_ha,
    target_audience,
    status,
    created_by,
    sent_at
  )
  VALUES (
    v_title,
    v_title,
    v_body,
    v_body,
    'all',
    'sent',
    v_admin_id,
    now()
  )
  RETURNING id INTO v_broadcast_id;

  INSERT INTO public.notifications (
    user_id,
    actor_id,
    type,
    title,
    body,
    entity_type,
    entity_id
  )
  SELECT
    p.id,
    v_admin_id,
    'broadcast',
    v_title,
    v_body,
    'broadcast',
    v_broadcast_id
  FROM public.profiles p
  WHERE p.is_suspended = false;

  GET DIAGNOSTICS v_sent = ROW_COUNT;

  UPDATE public.notification_broadcasts
  SET sent_count = v_sent
  WHERE id = v_broadcast_id;
END $$;
