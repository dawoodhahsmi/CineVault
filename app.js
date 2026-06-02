/* =====================================================
   CINEVAULT · app.js — Premium v6
   APIs:
   • TMDB    — Movies/Shows metadata (free key)
   • Deezer  — Music search, artwork, 30s preview (free, no key, CORS ✓)
   • iTunes  — Music fallback (free, no key, CORS ✓)
   • YouTube — Embed via listType=search (NO API KEY needed!)
   ===================================================== */

const TMDB_KEY = '2dca580c2a14b55200e784d157207b4d';
const TMDB     = 'https://api.themoviedb.org/3';
const W500     = 'https://image.tmdb.org/t/p/w500';
const W780     = 'https://image.tmdb.org/t/p/w780';
const ORIG     = 'https://image.tmdb.org/t/p/original';
const NO_IMG   = 'https://placehold.co/500x750/0d0d1e/555?text=No+Poster';
const NO_FACE  = 'https://placehold.co/80x80/0d0d1e/555?text=?';

// Free APIs — no key needed
const DEEZER   = 'https://api.deezer.com';
const ITUNES   = 'https://itunes.apple.com/search';
const CORS     = 'https://corsproxy.io/?';

/* ---- STATE ---- */
let state = {
  section:    'trending',
  page:       1,
  totalPages: 1,
  genre:      '',
  sort:       '',
  search:     '',
  searchType: 'movie',
  viewMode:   'grid',
  heroMovies: [],
  heroIdx:    0,
  watchlist:  JSON.parse(localStorage.getItem('cv_wl')  || '[]'),
  recent:     JSON.parse(localStorage.getItem('cv_rec') || '[]'),
  theme:      localStorage.getItem('cv_theme') || 'default',
  navLoaded:  false,
};

/* ---- HELPERS ---- */
const $  = id  => document.getElementById(id);
const qs = sel => document.querySelector(sel);
const qa = sel => document.querySelectorAll(sel);
function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function toast(msg, type=''){
  const el = document.createElement('div');
  el.className = `toast-item ${type}`; el.textContent = msg;
  $('toastStack').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 400); }, 3400);
}
function fmtTime(sec){ const m=Math.floor(sec/60),s=String(sec%60).padStart(2,'0'); return `${m}:${s}`; }

/* =========================================================
   INTRO
   ========================================================= */
setTimeout(() => {
  const ov = $('introOverlay');
  if(ov){ ov.classList.add('hide'); setTimeout(() => ov.remove(), 900); }
}, 2600);

/* =========================================================
   CANVAS BACKGROUND
   ========================================================= */
(function(){
  const cv = $('bgCanvas'), cx = cv.getContext('2d');
  let W, H, pts = [];
  const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  const mkPt = () => ({ x:Math.random()*W, y:Math.random()*H, r:Math.random()*1.4+.3, vx:(Math.random()-.5)*.25, vy:(Math.random()-.5)*.25, a:Math.random()*.45+.06 });
  resize(); pts = Array.from({length:120}, mkPt);
  window.addEventListener('resize', resize);
  (function draw(){
    cx.clearRect(0,0,W,H);
    [[.18,.28,.36,'rgba(200,40,50,'],[.82,.6,.3,'rgba(20,50,180,'],[.5,.9,.26,'rgba(90,15,140,']].forEach(([bx,by,br,c]) => {
      const g = cx.createRadialGradient(bx*W,by*H,0,bx*W,by*H,br*Math.max(W,H));
      g.addColorStop(0,c+'.14)'); g.addColorStop(1,c+'0)');
      cx.fillStyle=g; cx.fillRect(0,0,W,H);
    });
    pts.forEach(p => { p.x+=p.vx; p.y+=p.vy; if(p.x<0)p.x=W; if(p.x>W)p.x=0; if(p.y<0)p.y=H; if(p.y>H)p.y=0; cx.beginPath(); cx.arc(p.x,p.y,p.r,0,Math.PI*2); cx.fillStyle=`rgba(255,255,255,${p.a})`; cx.fill(); });
    requestAnimationFrame(draw);
  })();
})();

/* =========================================================
   CURSOR
   ========================================================= */
(function(){
  if(matchMedia('(hover:none)').matches){ document.body.style.cursor='default'; qa('.cursor-ring,.cursor-dot').forEach(e => e.style.display='none'); return; }
  const ring = $('cursorRing'), dot = $('cursorDot');
  let mx=-200, my=-200, rx=-200, ry=-200;
  document.addEventListener('mousemove', e => { mx=e.clientX; my=e.clientY; dot.style.left=mx+'px'; dot.style.top=my+'px'; });
  document.addEventListener('mousedown', () => ring.classList.add('click'));
  document.addEventListener('mouseup',   () => ring.classList.remove('click'));
  document.addEventListener('mouseover', e => ring.classList.toggle('hover', !!e.target.closest('a,button,.movie-card,.music-card,.thumb-item,.cat-btn')));
  (function loop(){ rx+=(mx-rx)*.1; ry+=(my-ry)*.1; ring.style.left=rx+'px'; ring.style.top=ry+'px'; requestAnimationFrame(loop); })();
})();

/* =========================================================
   SCROLL
   ========================================================= */
window.addEventListener('scroll', () => {
  const p = $('scrollProg'), s = scrollY, h = document.body.scrollHeight - innerHeight;
  if(p) p.style.width = (h>0 ? Math.min(s/h*100,100) : 0) + '%';
  $('navbar').classList.toggle('scrolled', s > 40);
});

/* =========================================================
   THEME
   ========================================================= */
function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t==='default' ? '' : t);
  state.theme = t; localStorage.setItem('cv_theme', t);
  qa('.theme-opt').forEach(b => b.classList.toggle('active', b.dataset.theme===t));
}
applyTheme(state.theme);
$('themeBtn').addEventListener('click', e => { e.stopPropagation(); $('themeMenu').classList.toggle('open'); });
qa('.theme-opt').forEach(b => b.addEventListener('click', () => { applyTheme(b.dataset.theme); $('themeMenu').classList.remove('open'); }));
document.addEventListener('click', e => {
  if(!e.target.closest('.theme-btn-wrap')) $('themeMenu').classList.remove('open');
  if(!e.target.closest('.search-wrap'))    closeDropdown();
  if(!e.target.closest('.nav-playable-wrap')) $('navPlayablePanel')?.classList.remove('open');
});

/* =========================================================
   TMDB API
   ========================================================= */
async function tmdb(path, p={}){
  const u = new URL(TMDB + path);
  u.searchParams.set('api_key', TMDB_KEY);
  u.searchParams.set('language', 'en-US');
  for(const [k,v] of Object.entries(p)) u.searchParams.set(k, v);
  const r = await fetch(u); if(!r.ok) throw new Error('TMDB '+r.status);
  return r.json();
}

/* =========================================================
   DEEZER MUSIC SEARCH
   Free, no auth, returns: id, title, artist, album, preview(30s), cover
   ========================================================= */
async function deezerSearch(query, limit=20){
  try{
    const url = `${CORS}${encodeURIComponent(`${DEEZER}/search?q=${encodeURIComponent(query)}&limit=${limit}`)}`;
    const r = await fetch(url);
    if(!r.ok) throw new Error('Deezer ' + r.status);
    const d = await r.json();
    return (d.data || []).map(t => ({
      id:        t.id,
      title:     t.title,
      artist:    t.artist?.name || '—',
      album:     t.album?.title || '',
      cover:     t.album?.cover_xl || t.album?.cover_big || t.album?.cover || NO_IMG,
      preview:   t.preview,   // 30 second MP3 URL
      duration:  t.duration,
      deezerUrl: t.link,
      source:    'deezer',
    }));
  } catch(e){
    console.warn('Deezer failed, trying iTunes:', e.message);
    return itunesSearch(query, limit);
  }
}

/* =========================================================
   ITUNES MUSIC SEARCH — Free fallback
   ========================================================= */
async function itunesSearch(query, limit=20){
  try{
    const url = `${ITUNES}?term=${encodeURIComponent(query)}&media=music&limit=${limit}&entity=musicTrack`;
    const r = await fetch(url);
    if(!r.ok) throw new Error('iTunes ' + r.status);
    const d = await r.json();
    return (d.results || []).map(t => ({
      id:        t.trackId,
      title:     t.trackName || '—',
      artist:    t.artistName || '—',
      album:     t.collectionName || '',
      cover:     (t.artworkUrl100||'').replace('100x100','600x600'),
      preview:   t.previewUrl,   // 30 second AAC/M4A
      duration:  Math.round((t.trackTimeMillis||0)/1000),
      deezerUrl: t.trackViewUrl,
      source:    'itunes',
    }));
  } catch(e){
    console.error('iTunes also failed:', e.message);
    return [];
  }
}

/* =========================================================
   YOUTUBE EMBED — No API Key Needed!
   listType=search embeds a YouTube playlist search result directly
   ========================================================= */
function ytEmbedSearch(query, autoplay=true){
  const q = encodeURIComponent(query);
  return `https://www.youtube.com/embed?listType=search&list=${q}&autoplay=${autoplay?1:0}&rel=0&modestbranding=1`;
}

function ytEmbedVideo(videoId, autoplay=true){
  return `https://www.youtube.com/embed/${videoId}?autoplay=${autoplay?1:0}&rel=0&modestbranding=1`;
}

/* =========================================================
   PLAYER — Two modes:
   1. musicMode: Deezer/iTunes 30s preview + album art + full YT embed
   2. videoMode: YouTube embed (search or direct ID)
   ========================================================= */
let currentAudio = null; // For Deezer 30s preview

function openPlayer(src, title, badge='🎬 Movie', isMusicMode=false, musicData=null){
  $('playerTitle').textContent = title;
  $('playerBadge').textContent = badge;
  $('playerLoading').classList.remove('hide');
  $('playerWrap').classList.add('open');
  document.body.style.overflow = 'hidden';

  // Stop any playing audio
  if(currentAudio){ currentAudio.pause(); currentAudio = null; }

  if(isMusicMode && musicData){
    buildMusicPlayer(musicData);
  } else {
    // Video mode — YouTube embed
    $('ytFrame').src = src;
    $('ytFrame').style.display = 'block';
    const musicPl = $('musicPlayerUI');
    if(musicPl) musicPl.style.display = 'none';
    setTimeout(() => $('playerLoading').classList.add('hide'), 1800);
  }

  // Info row
  $('playerInfoRow').innerHTML = '';

  // YT fallback link
  let fa = $('ytFallbackArea');
  if(!fa){ fa = document.createElement('div'); fa.id='ytFallbackArea'; fa.style.cssText='padding:4px 20px 14px;display:flex;gap:10px;justify-content:flex-end;'; $('playerBox').appendChild(fa); }
  const ytQ = encodeURIComponent(title + (badge.includes('Music') ? ' official music video' : ' full movie'));
  fa.innerHTML = `<a href="https://www.youtube.com/results?search_query=${ytQ}" target="_blank" rel="noopener" class="yt-fallback-btn">Watch on YouTube ↗</a>`;
}

function buildMusicPlayer(track){
  const frame = $('ytFrame');
  frame.style.display = 'none';

  let ui = $('musicPlayerUI');
  if(!ui){ ui = document.createElement('div'); ui.id = 'musicPlayerUI'; $('ytPlayerContainer').parentNode.insertBefore(ui, $('ytPlayerContainer').nextSibling); }

  ui.style.display = 'flex';
  ui.innerHTML = `
    <div class="mp-left">
      <img class="mp-cover" src="${esc(track.cover)}" alt="${esc(track.title)}" onerror="this.src='${NO_IMG}'"/>
      <div class="mp-badge">🎵 Now Playing</div>
    </div>
    <div class="mp-right">
      <div class="mp-title">${esc(track.title)}</div>
      <div class="mp-artist">${esc(track.artist)}</div>
      <div class="mp-album">${esc(track.album)}</div>
      <div class="mp-preview-note">
        <span class="mpn-icon">🎧</span>
        <span>30-second preview playing below</span>
      </div>
      ${track.preview ? `
        <audio id="mpAudio" controls style="width:100%;margin-top:10px;filter:invert(.85) hue-rotate(180deg)">
          <source src="${esc(track.preview)}" type="audio/mpeg"/>
        </audio>` : '<p style="color:var(--c-muted);font-size:13px;margin-top:10px">Preview not available</p>'}
      <div class="mp-yt-label">Full Music Video on YouTube:</div>
    </div>`;

  // Autoplay audio preview
  const audio = $('mpAudio');
  if(audio){ currentAudio = audio; audio.play().catch(()=>{}); }

  // Load YT embed for full video below
  const ytQ = `${track.artist} ${track.title} official music video`;
  frame.src = ytEmbedSearch(ytQ, false); // autoplay false so preview plays first
  frame.style.display = 'block';
  frame.style.height = '260px';

  $('playerLoading').classList.add('hide');
}

function closePlayer(){
  $('playerWrap').classList.remove('open');
  document.body.style.overflow = '';
  $('ytFrame').src = '';
  $('ytFrame').style.height = '';
  if(currentAudio){ currentAudio.pause(); currentAudio = null; }
  const ui = $('musicPlayerUI'); if(ui) ui.style.display = 'none';
}
$('playerClose').addEventListener('click', closePlayer);
$('playerWrap').addEventListener('click', e => { if(e.target === $('playerWrap')) closePlayer(); });

/* =========================================================
   PLAY MOVIE / SHOW — Smart system
   1. Get TMDB video IDs
   2. Best: direct YouTube embed with known ID
   3. Fallback: YouTube embed search (no API key!)
   ========================================================= */
async function playContent(tmdbId, type, title, year){
  openPlayer('', title, type==='tv' ? '📺 Series' : '🎬 Movie');
  $('playerLoading').classList.remove('hide');
  const loadTxt = qs('.player-loading p');
  if(loadTxt) loadTxt.textContent = 'Finding best source…';

  try{
    const vdata = await tmdb(`/${type}/${tmdbId}/videos`);
    const vids = (vdata.results || []).filter(v => v.site === 'YouTube');

    // Priority: full clip > trailer > any
    const best = vids.find(v => v.type === 'Clip')
              || vids.find(v => v.type === 'Trailer')
              || vids.find(v => v.type === 'Featurette')
              || vids[0];

    if(best){
      if(loadTxt) loadTxt.textContent = 'Loading…';
      openPlayer(ytEmbedVideo(best.key), title, type==='tv' ? '📺 Series' : '🎬 Movie');
    } else {
      // No TMDB video — use YouTube embed search (no API key)
      const q = `${title} ${year} ${type==='tv' ? 'full episode' : 'full movie'}`;
      if(loadTxt) loadTxt.textContent = 'Searching YouTube…';
      openPlayer(ytEmbedSearch(q), title, type==='tv' ? '📺 Series' : '🎬 Movie');
    }
  } catch(e){
    console.error(e);
    // Final fallback — search embed
    const q = `${title} ${year} full movie`;
    openPlayer(ytEmbedSearch(q), title, '🎬 Movie');
  }
}

/* =========================================================
   PLAY MUSIC — Deezer preview + YT full video
   ========================================================= */
async function playMusic(track){
  openPlayer('', track.title, '🎵 Music', true, track);
}

async function playMusicQuery(query, displayTitle){
  openPlayer('', displayTitle || query, '🎵 Music');
  $('playerLoading').classList.remove('hide');
  try{
    const tracks = await deezerSearch(query, 1);
    if(tracks.length){
      buildMusicPlayer(tracks[0]);
    } else {
      // Just embed YT search
      openPlayer(ytEmbedSearch(query + ' official music video'), displayTitle || query, '🎵 Music');
    }
  } catch(e){
    openPlayer(ytEmbedSearch(query + ' official music video'), displayTitle || query, '🎵 Music');
  }
}

/* =========================================================
   NAV PLAYABLE — 5 seconds mein check
   Shows which trending movies have embeddable trailers
   ========================================================= */
async function loadNavPlayable(){
  if(state.navLoaded) return;
  const wrap = $('navPlayableWrap'); if(!wrap) return;

  wrap.innerHTML = `<div class="npw-loading"><span class="npw-spinner"></span>Checking sources…</div>`;

  try{
    const data = await tmdb('/trending/movie/week');
    const movies = (data.results || []).filter(m => m.poster_path).slice(0, 8);

    // Get video info for all movies in parallel
    const results = await Promise.allSettled(
      movies.map(async m => {
        const vdata = await tmdb(`/movie/${m.id}/videos`);
        const vid = (vdata.results || []).find(v => v.site === 'YouTube' && v.type === 'Trailer')
                 || (vdata.results || [])[0];
        return { ...m, videoKey: vid?.key || null, hasVideo: !!vid };
      })
    );

    const withVideo    = results.filter(r => r.status === 'fulfilled' && r.value?.hasVideo).map(r => r.value);
    const withoutVideo = results.filter(r => r.status === 'fulfilled' && !r.value?.hasVideo).map(r => r.value).slice(0, 3);

    wrap.innerHTML = '';
    state.navLoaded = true;

    if(withVideo.length){
      const sect = document.createElement('div'); sect.className = 'npw-section';
      sect.innerHTML = `
        <div class="npw-label npw-label-green">
          <span class="npw-dot green"></span> Plays Here (${withVideo.length})
        </div>
        ${withVideo.map(m => `
          <button class="npw-item npw-here"
            data-vid="${m.videoKey||''}"
            data-id="${m.id}"
            data-title="${esc(m.title||'')}">
            <img src="${W500+m.poster_path}" onerror="this.style.display='none'" alt=""/>
            <span class="npw-item-title">${esc(m.title||'—')}</span>
            <span class="npw-play-icon">▶</span>
          </button>`).join('')}`;
      wrap.appendChild(sect);
    }

    if(withoutVideo.length){
      const sect2 = document.createElement('div'); sect2.className = 'npw-section';
      sect2.innerHTML = `
        <div class="npw-label npw-label-red">
          <span class="npw-dot red"></span> Opens on YouTube
        </div>
        ${withoutVideo.map(m => `
          <a class="npw-item npw-yt"
            href="https://www.youtube.com/results?search_query=${encodeURIComponent((m.title||'')+' full movie')}"
            target="_blank" rel="noopener">
            <img src="${W500+m.poster_path}" onerror="this.style.display='none'" alt=""/>
            <span class="npw-item-title">${esc(m.title||'—')}</span>
            <span class="npw-yt-icon">↗</span>
          </a>`).join('')}`;
      wrap.appendChild(sect2);
    }

    if(!withVideo.length && !withoutVideo.length){
      wrap.innerHTML = `<div style="padding:16px;color:var(--c-dim);font-size:13px;text-align:center">No content available right now.</div>`;
    }

    // Click handlers
    wrap.querySelectorAll('.npw-here').forEach(btn => {
      btn.addEventListener('click', () => {
        $('navPlayablePanel').classList.remove('open');
        const title = btn.dataset.title;
        const vid = btn.dataset.vid;
        if(vid){
          openPlayer(ytEmbedVideo(vid), title, '🎬 Movie');
        } else {
          openPlayer(ytEmbedSearch(title + ' full movie'), title, '🎬 Movie');
        }
      });
    });

  } catch(e){
    console.error(e);
    wrap.innerHTML = `<div style="padding:16px;color:var(--c-dim);font-size:13px">Failed to check. Please retry.</div>`;
  }
}

/* =========================================================
   HERO
   ========================================================= */
async function loadHero(){
  try{
    const d = await tmdb('/trending/movie/week');
    state.heroMovies = d.results.filter(m => m.poster_path && m.backdrop_path).slice(0, 6);
    buildHeroDots(); setHero(0);
    setInterval(() => setHero((state.heroIdx+1) % state.heroMovies.length), 9000);
    // Particles
    const c = $('heroParticles'); if(!c) return;
    c.innerHTML = '';
    for(let i=0;i<18;i++){
      const p = document.createElement('div');
      p.style.cssText = `position:absolute;width:${Math.random()*2.5+1}px;height:${Math.random()*2.5+1}px;border-radius:50%;background:rgba(201,168,76,${Math.random()*.5+.1});left:${Math.random()*100}%;top:${Math.random()*100}%;animation:heroFloat ${Math.random()*8+6}s ease-in-out infinite ${Math.random()*4}s;pointer-events:none;`;
      c.appendChild(p);
    }
  } catch(e){ console.warn(e); }
}
const hpStyle = document.createElement('style');
hpStyle.textContent = '@keyframes heroFloat{0%,100%{transform:translateY(0);opacity:.3}50%{transform:translateY(-38px);opacity:.8}}';
document.head.appendChild(hpStyle);

function buildHeroDots(){
  $('heroCounter').innerHTML = state.heroMovies.map((_,i) => `<div class="hc-dot${i===0?' active':''}" data-i="${i}"></div>`).join('');
  qa('.hc-dot').forEach(d => d.addEventListener('click', () => setHero(+d.dataset.i)));
}

function setHero(idx){
  state.heroIdx = idx;
  const m = state.heroMovies[idx]; if(!m) return;
  qa('.hc-dot').forEach((d,i) => d.classList.toggle('active', i===idx));
  const bg = $('heroBg'), bgO = $('heroBgOld');
  if(bgO && bg.style.backgroundImage){ bgO.style.backgroundImage = bg.style.backgroundImage; bgO.classList.add('fading'); setTimeout(() => bgO.classList.remove('fading'), 1200); }
  bg.style.backgroundImage = `url(${ORIG+m.backdrop_path})`;
  const title = m.title || m.name || '—';
  const year  = (m.release_date || '').slice(0,4);
  $('heroTitle').textContent    = title;
  $('heroType').textContent     = '🔥 TRENDING NOW';
  $('heroTagline').textContent  = m.tagline || '';
  $('heroOverview').textContent = m.overview ? (m.overview.length>200 ? m.overview.slice(0,197)+'…' : m.overview) : '';
  $('heroStats').innerHTML = `<span class="hs-rating">★ ${m.vote_average?.toFixed(1)||'—'}</span><span class="hs-dot"></span><span class="hs-item">${year||'—'}</span><span class="hs-dot"></span><span class="hs-item">${((m.vote_count||0)/1000).toFixed(1)}K votes</span>`;
  $('heroPoster').src = W500 + m.poster_path; $('heroPoster').alt = title;
  $('thumbStrip').innerHTML = state.heroMovies.filter((_,i) => i!==idx).slice(0,3).map(t => `<div class="thumb-item" data-id="${t.id}" data-type="movie"><img src="${W500+t.poster_path}" loading="lazy"/></div>`).join('');
  qa('.thumb-item').forEach(el => el.addEventListener('click', () => openModal(el.dataset.id, el.dataset.type)));
  $('heroPlay').onclick = () => playContent(m.id, 'movie', title, year);
  $('heroMore').onclick = () => openModal(m.id, 'movie');
  $('heroWL').onclick   = () => toggleWL(m);
}

/* =========================================================
   MOVIE SECTIONS
   ========================================================= */
const TITLES = {trending:'🔥 Trending This Week', movies:'🎬 Popular Movies', tvshows:'📺 Popular Series', toprated:'⭐ Top Rated', upcoming:'🗓 Coming Soon', music:'🎵 Music'};

function getEndpoint(){
  const p = {page:state.page};
  if(state.sort)  p.sort_by      = state.sort;
  if(state.genre) p.with_genres  = state.genre;
  if(state.section==='search')   return {path:'/search/multi', params:{query:state.search, page:state.page}};
  if(state.section==='tvshows')  return {path:'/discover/tv',    params:{...p, sort_by:state.sort||'popularity.desc'}};
  if(state.section==='movies')   return {path:'/discover/movie', params:{...p, sort_by:state.sort||'popularity.desc'}};
  if(state.section==='toprated') return {path:'/movie/top_rated', params:p};
  if(state.section==='upcoming') return {path:'/movie/upcoming',  params:p};
  return {path:'/trending/all/week', params:{page:state.page}};
}

async function loadMovies(){
  if(state.section === 'music'){ loadMusicSection(); return; }
  const grid = $('cardsGrid');
  grid.innerHTML = Array(12).fill(`<div class="skel"></div>`).join('');
  removeMusicHero();
  try{
    const {path, params} = getEndpoint();
    const data = await tmdb(path, params);
    const results = (data.results || []).filter(m => m.poster_path || m.backdrop_path);
    state.totalPages = Math.min(data.total_pages || 1, 500);
    $('mainCount').textContent = `${(data.total_results||0).toLocaleString()} titles`;
    grid.innerHTML = '';
    if(!results.length){ grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:80px 0;color:var(--c-muted)">No results found.</p>`; return; }
    results.forEach((item, i) => grid.appendChild(buildMovieCard(item, i)));
    buildPagination();
    window.scrollTo({top: $('mainContent').offsetTop - 80, behavior:'smooth'});
  } catch(e){
    console.error(e);
    grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:80px 0;color:var(--c-muted)">Failed to load.</p>`;
  }
}

function buildMovieCard(item, idx){
  const div = document.createElement('div');
  div.className = 'movie-card'; div.style.animationDelay = `${idx*.04}s`;
  const title  = item.title || item.name || '—';
  const year   = (item.release_date || item.first_air_date || '').slice(0,4);
  const rating = item.vote_average?.toFixed(1) || '—';
  const type   = item.media_type==='tv' || item.first_air_date ? 'tv' : 'movie';
  const poster = item.poster_path ? W500+item.poster_path : NO_IMG;
  const inWL   = state.watchlist.some(w => w.id === item.id);

  div.innerHTML = `
    <div class="card-glow"></div>
    <div class="card-img-wrap">
      <span class="card-badge badge-${type==='tv'?'tv':'movie'}">${type==='tv'?'SERIES':'FILM'}</span>
      <span class="card-rank">${String(idx+1).padStart(2,'0')}</span>
      <img class="card-poster" src="${poster}" alt="${esc(title)}" loading="lazy"/>
      <div class="card-overlay">
        <div class="card-title">${esc(title)}</div>
        <div class="card-row"><span>${year||'—'}</span><span class="card-star">★ ${rating}</span></div>
        <div class="card-actions">
          <button class="ca-btn red card-play-btn">▶ Watch</button>
          <button class="ca-btn card-wl-btn" style="flex:.6">${inWL?'✓':'＋'}</button>
        </div>
      </div>
    </div>`;

  div.addEventListener('mousemove', e => {
    const r = div.getBoundingClientRect();
    div.style.setProperty('--mx', ((e.clientX-r.left)/r.width*100).toFixed(1)+'%');
    div.style.setProperty('--my', ((e.clientY-r.top)/r.height*100).toFixed(1)+'%');
  });
  div.addEventListener('click', e => {
    if(e.target.closest('.card-play-btn')){ e.stopPropagation(); playContent(item.id, type, title, year); return; }
    if(e.target.closest('.card-wl-btn')) { e.stopPropagation(); toggleWL(item, div); return; }
    openModal(item.id, type);
  });
  return div;
}

/* =========================================================
   MUSIC SECTION — Powered by Deezer + iTunes
   ========================================================= */
const MUSIC_GENRES = [
  {label:'🔥 Viral',     q:'viral hits 2024'},
  {label:'🎤 Pop',       q:'pop hits'},
  {label:'🎻 Bollywood', q:'bollywood 2024'},
  {label:'🎸 Rock',      q:'rock classics'},
  {label:'🌙 Chill',     q:'chill vibes lofi'},
  {label:'💃 Dance',     q:'dance hits'},
  {label:'🎵 K-Pop',     q:'kpop 2024'},
  {label:'🌍 Hits',      q:'top global hits'},
];
let curMusicQ = MUSIC_GENRES[0];

function removeMusicHero(){ const o = qs('.music-hero'); if(o) o.remove(); }

async function loadMusicSection(customQ){
  const grid = $('cardsGrid');
  const query = customQ || curMusicQ.q;
  grid.innerHTML = Array(12).fill(`<div class="skel" style="aspect-ratio:1/1"></div>`).join('');
  removeMusicHero();

  const hero = document.createElement('div'); hero.className = 'music-hero';
  hero.innerHTML = `
    <div class="music-hero-icon">🎵</div>
    <div class="music-hero-text">
      <h2>Music</h2>
      <p>Powered by Deezer · 30-second previews + full YouTube video inside CineVault.</p>
      <div class="music-genres">
        ${MUSIC_GENRES.map(m => `<button class="music-genre-btn${m.q===curMusicQ.q?' active':''}" data-q="${esc(m.q)}">${m.label}</button>`).join('')}
      </div>
    </div>`;
  $('mainContent').insertBefore(hero, $('mainContent').querySelector('.cards-grid'));

  qa('.music-genre-btn').forEach(b => {
    b.addEventListener('click', () => {
      curMusicQ = MUSIC_GENRES.find(m => m.q===b.dataset.q) || curMusicQ;
      qa('.music-genre-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      loadMusicSection(b.dataset.q);
    });
  });

  try{
    const tracks = await deezerSearch(query, 20);
    $('mainCount').textContent = `${tracks.length} tracks`;
    grid.innerHTML = '';
    if(!tracks.length){
      grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:60px 0;color:var(--c-muted)">No tracks found. Try another genre.</p>`;
      return;
    }
    tracks.forEach((track, i) => grid.appendChild(buildMusicCard(track, i)));
    $('pgPrev').disabled = true; $('pgNext').disabled = true; $('pgNumbers').innerHTML = '';
    window.scrollTo({top: $('mainContent').offsetTop - 80, behavior:'smooth'});
  } catch(e){
    console.error(e);
    grid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:60px 0;color:var(--c-muted)">Music failed to load. Check connection.</p>`;
  }
}

function buildMusicCard(track, idx){
  const div = document.createElement('div');
  div.className = 'music-card'; div.style.animationDelay = `${idx*.04}s`;
  const dur = track.duration ? fmtTime(track.duration) : '';

  div.innerHTML = `
    <div class="music-thumb-wrap">
      <span class="music-note-badge">♪ ${track.source==='itunes'?'iTunes':'Deezer'}</span>
      ${dur ? `<span class="music-dur">${dur}</span>` : ''}
      <img class="music-thumb" src="${esc(track.cover)}" alt="${esc(track.title)}" loading="lazy" onerror="this.src='${NO_IMG}'"/>
      <div class="music-play-overlay">
        <button class="music-play-btn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><polygon points="6,3 20,12 6,21"/></svg>
        </button>
      </div>
    </div>
    <div class="music-info">
      <div class="music-title" title="${esc(track.title)}">${esc(track.title)}</div>
      <div class="music-artist">${esc(track.artist)}</div>
    </div>
    <div class="music-actions">
      <button class="ca-btn red music-play-card-btn" style="font-size:11px">▶ Play</button>
      <a class="ca-btn" style="font-size:11px;text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center"
         href="https://www.youtube.com/results?search_query=${encodeURIComponent(track.artist+' '+track.title+' official')}"
         target="_blank" rel="noopener">YT ↗</a>
    </div>`;

  div.querySelector('.music-play-card-btn').addEventListener('click', e => { e.stopPropagation(); playMusic(track); });
  div.querySelector('.music-thumb-wrap').addEventListener('click', e => { if(e.target.tagName==='A') return; playMusic(track); });
  return div;
}

/* =========================================================
   PAGINATION
   ========================================================= */
function buildPagination(){
  const p = state.page, t = state.totalPages;
  $('pgPrev').disabled = p<=1; $('pgNext').disabled = p>=t;
  let pages = p<=4 ? [1,2,3,4,5,'…',t] : p>=t-3 ? [1,'…',t-4,t-3,t-2,t-1,t] : [1,'…',p-1,p,p+1,'…',t];
  if(t<=7){ pages=[]; for(let i=1;i<=t;i++) pages.push(i); }
  $('pgNumbers').innerHTML = pages.map(n => n==='…'
    ? `<span style="color:var(--c-dim);padding:0 4px">…</span>`
    : `<button class="pg-num${n===p?' active':''}" data-n="${n}">${n}</button>`
  ).join('');
  qa('.pg-num').forEach(b => b.addEventListener('click', () => { state.page=+b.dataset.n; loadMovies(); }));
}
$('pgPrev').addEventListener('click', () => { if(state.page>1){ state.page--; loadMovies(); } });
$('pgNext').addEventListener('click', () => { if(state.page<state.totalPages){ state.page++; loadMovies(); } });

/* =========================================================
   MODAL
   ========================================================= */
async function openModal(id, type){
  $('modalWrap').classList.add('open');
  document.body.style.overflow = 'hidden';
  $('modalScroll').innerHTML = `<div style="text-align:center;padding:80px;color:var(--c-muted)"><div style="font-size:36px;margin-bottom:12px;animation:pulseGlow 1.5s infinite">◈</div><p>Loading…</p></div>`;
  try{
    const [detail, vids, similar] = await Promise.all([
      tmdb(`/${type}/${id}`, {append_to_response:'credits'}),
      tmdb(`/${type}/${id}/videos`),
      tmdb(`/${type}/${id}/similar`, {page:1}),
    ]);
    const title  = detail.title || detail.name || '—';
    const year   = (detail.release_date || detail.first_air_date || '').slice(0,4);
    const trailer = (vids.results||[]).find(v => v.type==='Trailer' && v.site==='YouTube') || (vids.results||[])[0];
    const cast    = (detail.credits?.cast || []).slice(0, 10);
    const inWL    = state.watchlist.some(w => w.id === detail.id);

    $('modalScroll').innerHTML = `
      ${detail.backdrop_path ? `<img class="mi-backdrop" src="${W780+detail.backdrop_path}" alt=""/>` : ''}
      <div class="mi-body">
        <div class="mi-poster"><img src="${detail.poster_path ? W500+detail.poster_path : NO_IMG}" alt="${esc(title)}"/></div>
        <div class="mi-info">
          <h2 class="mi-title">${esc(title)}</h2>
          ${detail.tagline ? `<div class="mi-tagline">"${esc(detail.tagline)}"</div>` : ''}
          <div class="mi-stats">
            <span class="mi-stat gold">★ ${detail.vote_average?.toFixed(1)||'—'}</span>
            ${year ? `<span class="mi-stat">${year}</span>` : ''}
            ${detail.runtime ? `<span class="mi-stat">${detail.runtime}m</span>` : ''}
            <span class="mi-stat">${((detail.vote_count||0)/1000).toFixed(1)}K votes</span>
          </div>
          <div class="mi-genres">${(detail.genres||[]).map(g=>`<span class="mi-genre">${g.name}</span>`).join('')}</div>
          <p class="mi-overview">${esc(detail.overview || 'No overview.')}</p>
          ${cast.length ? `<div class="mi-cast"><h4>Cast</h4><div class="mi-cast-list">${cast.map(a=>`<div class="cast-item"><img src="${a.profile_path?W500+a.profile_path:NO_FACE}" loading="lazy"/><div class="cast-name">${esc(a.name)}</div></div>`).join('')}</div></div>` : ''}
          ${(similar.results||[]).filter(s=>s.poster_path).slice(0,5).length ? `
            <h4 style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--c-dim);margin-bottom:10px">Similar</h4>
            <div style="display:flex;gap:10px;margin-bottom:24px;overflow-x:auto;scrollbar-width:none">
              ${(similar.results||[]).filter(s=>s.poster_path).slice(0,5).map(s=>`<div class="thumb-item" style="width:80px;flex-shrink:0" data-id="${s.id}" data-type="${type}"><img src="${W500+s.poster_path}" loading="lazy"/></div>`).join('')}
            </div>` : ''}
          <div class="mi-btns">
            <button class="cta-play" id="mPlayBtn">
              <div class="play-circle"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,3 20,12 6,21"/></svg></div>
              <span>▶ Watch Now</span>
            </button>
            ${trailer ? `<button class="cta-info" id="mTrailerBtn">🎞 Trailer</button>` : ''}
            <button class="cta-info" id="modalWLBtn">${inWL?'✓ Watchlist':'+ Watchlist'}</button>
          </div>
        </div>
      </div>`;

    $('mPlayBtn').addEventListener('click', () => { closeModal(); playContent(detail.id, type, title, year); });
    if(trailer) $('mTrailerBtn')?.addEventListener('click', () => { closeModal(); openPlayer(ytEmbedVideo(trailer.key), title, '▶ Trailer'); });
    const mwlBtn = $('modalWLBtn');
    mwlBtn?.addEventListener('click', () => { toggleWL(detail); mwlBtn.textContent = state.watchlist.some(w=>w.id===detail.id) ? '✓ Watchlist' : '+ Watchlist'; });
    $('modalScroll').querySelectorAll('.thumb-item[data-id]').forEach(el => el.addEventListener('click', () => openModal(el.dataset.id, el.dataset.type)));
  } catch(e){
    console.error(e);
    $('modalScroll').innerHTML = `<p style="padding:60px;text-align:center;color:var(--c-muted)">Failed to load details.</p>`;
  }
}
function closeModal(){ $('modalWrap').classList.remove('open'); document.body.style.overflow=''; }
$('modalX').addEventListener('click', closeModal);
$('modalWrap').addEventListener('click', e => { if(e.target===$('modalWrap')) closeModal(); });
document.addEventListener('keydown', e => { if(e.key==='Escape'){ closeModal(); closePlayer(); closeWL(); } });

/* =========================================================
   WATCHLIST
   ========================================================= */
function toggleWL(item, cardEl){
  const idx = state.watchlist.findIndex(w => w.id===item.id);
  if(idx===-1){
    state.watchlist.push({id:item.id, title:item.title||item.name||'—', poster:item.poster_path?W500+item.poster_path:NO_IMG, year:(item.release_date||item.first_air_date||'').slice(0,4), rating:item.vote_average?.toFixed(1)||'—', type:item.media_type||(item.first_air_date?'tv':'movie')});
    toast(`Added "${item.title||item.name}"`, 'ok');
  } else { state.watchlist.splice(idx, 1); toast('Removed from Watchlist'); }
  localStorage.setItem('cv_wl', JSON.stringify(state.watchlist));
  updateWLCount(); renderWLList();
  if(cardEl){ const b = cardEl.querySelector('.card-wl-btn'); if(b) b.textContent = state.watchlist.some(w=>w.id===item.id) ? '✓' : '＋'; }
}
function updateWLCount(){ const n=state.watchlist.length; $('wlCount').textContent=n; $('wlCount').classList.toggle('visible', n>0); }
function renderWLList(){
  if(!state.watchlist.length){ $('wlList').innerHTML=`<div class="wl-empty">No movies saved yet.</div>`; return; }
  $('wlList').innerHTML = state.watchlist.map(w=>`<div class="wl-item" data-id="${w.id}" data-type="${w.type}"><img src="${w.poster}" onerror="this.src='${NO_IMG}'"/><div class="wl-item-info"><div class="wl-item-title">${esc(w.title)}</div><div class="wl-item-meta">${w.year||'—'} · ★ ${w.rating}</div></div><button class="wl-item-rm" data-id="${w.id}">✕</button></div>`).join('');
  qa('.wl-item').forEach(el => { el.addEventListener('click', e => { if(e.target.classList.contains('wl-item-rm')) return; openModal(el.dataset.id, el.dataset.type); }); });
  qa('.wl-item-rm').forEach(b => { b.addEventListener('click', e => { e.stopPropagation(); const i=state.watchlist.find(w=>w.id===+b.dataset.id); if(i) toggleWL(i); }); });
}
function openWL(){ $('wlSidebar').classList.add('open'); $('wlOverlay').classList.add('open'); document.body.style.overflow='hidden'; renderWLList(); }
function closeWL(){ $('wlSidebar').classList.remove('open'); $('wlOverlay').classList.remove('open'); document.body.style.overflow=''; }
$('watchlistToggle').addEventListener('click', openWL);
$('wlClose').addEventListener('click', closeWL);
$('wlOverlay').addEventListener('click', closeWL);

/* =========================================================
   SEARCH — Movies via TMDB, Music via Deezer
   ========================================================= */
let searchTimer = null;
let curSearchType = 'movie';

qa('.stt-btn').forEach(b => {
  b.addEventListener('click', () => {
    qa('.stt-btn').forEach(x => x.classList.remove('active'));
    b.classList.add('active'); curSearchType = b.dataset.type;
    $('searchInput').placeholder = b.dataset.type==='music' ? 'Search songs, artists…' : 'Search movies, shows…';
  });
});

function closeDropdown(){ $('searchDropdown')?.classList.remove('open'); }
function openDropdown(){
  const dd = $('searchDropdown'); if(!dd) return;
  $('sdTrendingItems').innerHTML = ['Interstellar','Dune','Oppenheimer','The Batman','Avengers'].map(t =>
    `<div class="sd-item" data-q="${t}" data-type="movie"><span class="sd-item-icon">🔥</span>${t}</div>`).join('');
  dd.classList.add('open');
  qa('.sd-item[data-q]').forEach(el => el.addEventListener('click', () => { $('searchInput').value=el.dataset.q; doSearch(el.dataset.q,'movie'); closeDropdown(); }));
}

$('searchInput').addEventListener('focus', () => { if(!$('searchInput').value.trim()) openDropdown(); });
$('searchInput').addEventListener('input', e => {
  const q = e.target.value.trim();
  clearTimeout(searchTimer);
  if(q.length < 2){ if(!q) openDropdown(); return; }
  searchTimer = setTimeout(async () => {
    if(curSearchType === 'music'){
      $('sdMusicSection').style.display = ''; $('sdMovieSection').style.display = 'none'; $('sdTrending').style.display = 'none';
      try{
        const tracks = await deezerSearch(q, 5);
        $('sdMusicItems').innerHTML = tracks.map(t =>
          `<div class="sd-item sd-music-item" data-track='${JSON.stringify({title:t.title,artist:t.artist,cover:t.cover,preview:t.preview,duration:t.duration,album:t.album,source:t.source,id:t.id,deezerUrl:t.deezerUrl}).replace(/'/g,"&#39;")}'>
            <img class="sd-music-cover" src="${esc(t.cover)}" onerror="this.style.display='none'"/>
            <div><div style="font-size:13px;font-weight:500;color:var(--c-text)">${esc(t.title)}</div><div style="font-size:11px;color:var(--c-muted)">${esc(t.artist)}</div></div>
          </div>`).join('');
        $('sdMusicItems').querySelectorAll('.sd-music-item').forEach(el => {
          el.addEventListener('click', () => {
            try{ const track=JSON.parse(el.dataset.track.replace(/&#39;/g,"'")); playMusic(track); closeDropdown(); $('searchInput').value=''; }catch(err){console.error(err);}
          });
        });
      } catch{}
    } else {
      $('sdMovieSection').style.display = ''; $('sdMusicSection').style.display = 'none'; $('sdTrending').style.display = 'none';
      try{
        const d = await tmdb('/search/multi', {query:q, page:1});
        $('sdMovieItems').innerHTML = (d.results||[]).filter(m=>m.media_type!=='person').slice(0,6).map(m =>
          `<div class="sd-item" data-id="${m.id}" data-type="${m.media_type||'movie'}">
            <span class="sd-item-icon">${m.media_type==='tv'?'📺':'🎬'}</span>${esc(m.title||m.name||'—')}
          </div>`).join('');
        $('sdMovieItems').querySelectorAll('.sd-item').forEach(el => el.addEventListener('click', () => { openModal(el.dataset.id, el.dataset.type); closeDropdown(); $('searchInput').value=''; }));
      } catch{}
    }
    $('searchDropdown').classList.add('open');
  }, 300);
});
$('searchInput').addEventListener('keydown', e => { if(e.key==='Enter'){ doSearch($('searchInput').value, curSearchType); closeDropdown(); } });
$('mobileSearch').addEventListener('keydown', e => { if(e.key==='Enter'){ doSearch($('mobileSearch').value, 'movie'); $('mobileNav').classList.remove('open'); $('hamburger').classList.remove('open'); } });
$('mobileSearchBtn').addEventListener('click', () => { doSearch($('mobileSearch').value, 'movie'); $('mobileNav').classList.remove('open'); $('hamburger').classList.remove('open'); });

function doSearch(q, type='movie'){
  if(!q.trim()) return;
  const t = q.trim();
  state.recent = [t, ...state.recent.filter(r=>r!==t)].slice(0,8);
  localStorage.setItem('cv_rec', JSON.stringify(state.recent));

  if(type === 'music'){
    state.section = 'music';
    $('mainTitle').textContent = `🎵 "${t}"`;
    qa('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.section==='music'));
    loadMusicSection(t);
  } else {
    state.search = t; state.section = 'search'; state.page = 1;
    $('mainTitle').textContent = `🔍 "${t}"`;
    qa('.nav-link').forEach(l => l.classList.remove('active'));
    loadMovies();
  }
}

/* =========================================================
   NAV / CATEGORIES / SORT / VIEW
   ========================================================= */
function setSection(s){
  state.section=s; state.page=1; state.genre=''; state.sort=''; state.search='';
  $('sortSelect').value=''; $('mainTitle').textContent = TITLES[s]||'Browse';
  qa('.nav-link,.mn-link').forEach(l => l.classList.toggle('active', l.dataset.section===s));
  loadMovies();
}
qa('.nav-link,.mn-link').forEach(l => l.addEventListener('click', e => { e.preventDefault(); setSection(l.dataset.section); $('mobileNav').classList.remove('open'); $('hamburger').classList.remove('open'); }));
$('hamburger').addEventListener('click', () => { const o=$('mobileNav').classList.toggle('open'); $('hamburger').classList.toggle('open',o); });
$('logoBtn').addEventListener('click', () => { setSection('trending'); window.scrollTo({top:0,behavior:'smooth'}); });
qa('.fg-links a[data-section]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); setSection(a.dataset.section); window.scrollTo({top:0,behavior:'smooth'}); }));
qa('.fg-links a[data-genre]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); state.section='movies'; state.page=1; state.genre=a.dataset.genre; state.sort=''; $('mainTitle').textContent='🎬 Movies'; loadMovies(); window.scrollTo({top:0,behavior:'smooth'}); }));

qa('.cat-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    qa('.cat-btn').forEach(b => b.classList.remove('active')); btn.classList.add('active');
    state.genre = btn.dataset.genre; state.page = 1;
    if(['trending','toprated','upcoming','music'].includes(state.section)){ state.section='movies'; $('mainTitle').textContent='🎬 Movies'; qa('.nav-link').forEach(l=>l.classList.toggle('active',l.dataset.section==='movies')); }
    loadMovies();
  });
});
$('sortSelect').addEventListener('change', () => { state.sort=$('sortSelect').value; state.page=1; if(state.section==='trending')state.section='movies'; loadMovies(); });
$('vGrid').addEventListener('click', () => { $('cardsGrid').classList.remove('list'); $('vGrid').classList.add('active'); $('vList').classList.remove('active'); });
$('vList').addEventListener('click', () => { $('cardsGrid').classList.add('list'); $('vList').classList.add('active'); $('vGrid').classList.remove('active'); });

/* =========================================================
   NAV PLAYABLE PANEL TOGGLE
   ========================================================= */
const navPanelBtn = $('navPlayableBtn');
const navPanel    = $('navPlayablePanel');
if(navPanelBtn){
  navPanelBtn.addEventListener('click', e => {
    e.stopPropagation();
    navPanel.classList.toggle('open');
    if(navPanel.classList.contains('open') && !state.navLoaded) loadNavPlayable();
  });
}

/* =========================================================
   MUSIC PLAYER UI CSS (injected)
   ========================================================= */
const mpStyle = document.createElement('style');
mpStyle.textContent = `
#musicPlayerUI {
  display:none; flex-direction:row; gap:24px;
  padding:20px 24px; align-items:flex-start;
  background:rgba(255,255,255,.02); border-top:1px solid rgba(255,255,255,.06);
}
.mp-left { flex-shrink:0; display:flex; flex-direction:column; align-items:center; gap:10px; }
.mp-cover { width:130px; height:130px; border-radius:12px; object-fit:cover; box-shadow:0 12px 40px rgba(0,0,0,.6); border:2px solid rgba(255,255,255,.08); }
.mp-badge { font-size:10px; font-weight:700; letter-spacing:1px; color:var(--c-accent); background:rgba(201,168,76,.1); border:1px solid rgba(201,168,76,.25); padding:3px 10px; border-radius:20px; }
.mp-right { flex:1; min-width:0; }
.mp-title  { font-family:var(--font-serif); font-size:20px; font-weight:700; color:var(--c-text); margin-bottom:4px; }
.mp-artist { font-size:14px; color:var(--c-accent); margin-bottom:3px; }
.mp-album  { font-size:12px; color:var(--c-dim); margin-bottom:10px; }
.mp-preview-note { display:flex; align-items:center; gap:6px; font-size:12px; color:var(--c-muted); background:rgba(255,255,255,.04); border:1px solid var(--c-border); border-radius:8px; padding:6px 12px; display:inline-flex; }
.mp-yt-label { font-size:11px; color:var(--c-dim); margin-top:14px; margin-bottom:6px; letter-spacing:1px; text-transform:uppercase; }
.sd-music-cover { width:36px; height:36px; border-radius:6px; object-fit:cover; flex-shrink:0; }
.sd-music-item { gap:10px; }
.music-dur { position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,.7); color:white; font-size:10px; padding:2px 6px; border-radius:4px; }
@keyframes pulseGlow { 0%,100%{opacity:.6;transform:scale(1)}50%{opacity:1;transform:scale(1.15)} }
`;
document.head.appendChild(mpStyle);

/* =========================================================
   NEWSLETTER
   ========================================================= */
qs('.nl-btn')?.addEventListener('click', () => { const v=qs('.nl-input')?.value; toast(v&&v.includes('@')?'Subscribed! Welcome':'Enter a valid email', v&&v.includes('@')?'ok':'err'); });

/* =========================================================
   INIT
   ========================================================= */
(async function init(){
  updateWLCount();
  await loadHero();
  loadMovies();
  // Nav playable check after 5 seconds
  setTimeout(loadNavPlayable, 5000);
})();
