sb_publishable_QrF_WWIj3ZXk6v31gQkKFA_vcgQ_uAL/* إعدادات اتصال مَدار بسوبابيس
 *Publishable Key فقط.
 * ممنوع وضع Secret Key أو Service Role Key في هذا الملف.
 */
(function(){
  const SUPABASE_URL = 'https://npawtifjxnpxosejwmws.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_QrF_WWIj3ZXk6v31gQkKFA_vcgQ_uAL';
  if (!window.supabase || !SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_')) {
    console.warn('مَدار: لم يكتمل إعداد مفتاح سوبابيس العام بعد.');
    return;
  }
  window.madarSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
})();
