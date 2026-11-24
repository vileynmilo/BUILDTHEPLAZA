/* Verbindt de site met de gedeelde galerij in Supabase.
   Elke bezoeker krijgt automatisch een anonieme id (geen account nodig) en kan precies één paviljoen bewaren;
   opnieuw bewaren vervangt het vorige. Iedereen kan alle paviljoenen lezen. */
(function(){
  const C = window.BHP_CONFIG || {};
  const ok = C.supabaseUrl && C.supabaseKey && !/JOUW/.test(C.supabaseUrl + C.supabaseKey);
  let sb = null, uid = null;
  const ready = !ok ? Promise.reject(new Error('Supabase is nog niet ingesteld in config.js')) : (async ()=>{
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    sb = createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
    let { data: { session } } = await sb.auth.getSession();
    if(!session){
      const r = await sb.auth.signInAnonymously();
      if(r.error) throw r.error;
      session = r.data.session;
    }
    uid = session.user.id;
  })();
  ready.catch(e => console.warn('Galerij niet verbonden:', e && e.message || e));

  const toSnap = rows => ({ metadata: { fromCache: false }, docs: rows.map(r => ({ id: r.user_id, data: () => r.data })) });
  const db = {
    collection: () => ({
      onSnapshot(next, onErr){
        let stop = false;
        const load = async () => {
          try{
            const { data, error } = await sb.from('paviljoenen').select('user_id,data').order('updated_at', { ascending: false }).limit(1000);
            if(error) throw error;
            if(!stop) next(toSnap(data || []));
          }catch(e){ onErr && onErr(e); }
        };
        load();
        const timer = setInterval(() => { if(!document.hidden) load(); }, 20000);
        addEventListener('bhp-opgeslagen', load);
        return () => { stop = true; clearInterval(timer); removeEventListener('bhp-opgeslagen', load); };
      }
    }),
    doc: path => {
      const id = path.split('/')[1];
      return {
        async get(){ const { data, error } = await sb.from('paviljoenen').select('data').eq('user_id', id).maybeSingle(); if(error) throw error; return { exists: !!data, data: () => data && data.data }; },
        async set(d){
          if(id !== uid) throw new Error('Je kunt alleen je eigen ontwerp bewaren');
          const { error } = await sb.from('paviljoenen').upsert({ user_id: id, data: d, updated_at: new Date().toISOString() });
          if(error) throw error;
          dispatchEvent(new Event('bhp-opgeslagen'));
        },
        async delete(){ const { error } = await sb.from('paviljoenen').delete().eq('user_id', id); if(error) throw error; dispatchEvent(new Event('bhp-opgeslagen')); }
      };
    }
  };
  const user = { id: async () => uid, isOwner: async () => false, canEdit: () => false };
  window.claude = { use: async name => { try{ await ready; }catch(e){ return null; } return name === 'db' ? db : name === 'user' ? user : null; } };
})();
