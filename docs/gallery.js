/* Connects the site to the shared gallery in Supabase.
   Every visitor automatically gets an anonymous id (no account needed) and can save several pavilions;
   saving again updates the current design, 'Start new' creates a new one. Everyone can read all pavilions.
   Visitors can like pavilions (one like per person per pavilion); this needs the table from likes.sql.
   Without that table the gallery keeps working, just without likes. */
(function(){
  window.BHP_PER_DESIGN = true;   // each new design = its own row; saving again updates that design
  const TABLE = 'pavilions', LIKES = 'pavilion_likes';
  const C = window.BHP_CONFIG || {};
  const ok = C.supabaseUrl && C.supabaseKey && !/YOUR-/.test(C.supabaseUrl + C.supabaseKey);
  let sb = null, uid = null;
  const ready = !ok ? Promise.reject(new Error('Supabase has not been configured in config.js')) : (async ()=>{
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
  ready.catch(e => console.warn('Gallery not connected:', e && e.message || e));

  // Before writing: check the stored login with the server. On phones a session can be expired or no longer valid
  // (page left open in the background, cleared data, …); then sign in anonymously again.
  async function freshLogin(){
    await sb.auth.signOut({ scope: 'local' }).catch(()=>{});
    const r = await sb.auth.signInAnonymously();
    if(r.error) throw r.error;
    uid = r.data.user.id;
  }
  async function ensureAuth(){
    const { data, error } = await sb.auth.getUser();
    if(error || !data || !data.user) return freshLogin();
    uid = data.user.id;
  }
  const authProblem = e => e && (e.status === 401 || e.status === 403 || ['42501', '23503', 'PGRST301', 'PGRST303'].includes(e.code) || /jwt|token|row-level security/i.test(e.message || ''));

  const toSnap = rows => ({ metadata: { fromCache: false }, docs: rows.map(r => ({ id: r.id, data: () => r.data })) });
  const db = {
    collection: () => ({
      onSnapshot(next, onErr){
        let stop = false;
        const load = async () => {
          try{
            const [p, l] = await Promise.all([
              sb.from(TABLE).select('id,data').order('updated_at', { ascending: false }).limit(1000),
              sb.from(LIKES).select('pavilion_id,user_id').limit(50000)
            ]);
            if(p.error) throw p.error;
            let rows = p.data || [];
            if(!l.error && Array.isArray(l.data)){          // likes table present: add counts
              const n = {}, mine = new Set();
              for(const r of l.data){ n[r.pavilion_id] = (n[r.pavilion_id]||0) + 1; if(r.user_id === uid) mine.add(r.pavilion_id); }
              rows = rows.map(r => ({ id: r.id, data: { ...r.data, likes: n[r.id] || 0, liked: mine.has(r.id) } }));
            }
            if(!stop) next(toSnap(rows));
          }catch(e){ onErr && onErr(e); }
        };
        load();
        const timer = setInterval(() => { if(!document.hidden) load(); }, 20000);
        addEventListener('btp-saved', load);
        return () => { stop = true; clearInterval(timer); removeEventListener('btp-saved', load); };
      }
    }),
    doc: path => {
      const id = path.split('/')[1];
      return {
        async get(){ const { data, error } = await sb.from(TABLE).select('data').eq('id', id).maybeSingle(); if(error) throw error; return { exists: !!data, data: () => data && data.data }; },
        async set(d){
          const { likes, liked, ...clean } = d || {};
          const write = () => sb.from(TABLE).upsert({ id, user_id: uid, data: clean, updated_at: new Date().toISOString() });
          await ensureAuth();
          let { error } = await write();
          if(error && authProblem(error)){ await freshLogin(); ({ error } = await write()); }   // once more with a new login
          if(error){
            // still refused: this design id is owned by someone else (or by an older login of this phone)
            if(authProblem(error)) error.notOwner = true;
            throw error;
          }
          dispatchEvent(new Event('btp-saved'));
        },
        async delete(){ const { error } = await sb.from(TABLE).delete().eq('id', id); if(error) throw error; dispatchEvent(new Event('btp-saved')); }
      };
    },
    async like(id, on){
      await ensureAuth();
      if(on){
        const { error } = await sb.from(LIKES).insert({ pavilion_id: id });
        if(error && error.code !== '23505') throw error;      // 23505 = already liked
      } else {
        const { error } = await sb.from(LIKES).delete().eq('pavilion_id', id).eq('user_id', uid);
        if(error) throw error;
      }
    }
  };
  const user = { id: async () => uid, isOwner: async () => false, canEdit: () => false };
  window.claude = { use: async name => { try{ await ready; }catch(e){ return null; } return name === 'db' ? db : name === 'user' ? user : null; } };
})();
