/** Runs before paint so the first frame already has the right theme. Keep in sync with PREFS_KEY. */
export const THEME_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('linkvault-prefs')||'{}');var t=(p.state&&p.state.theme)||'system';if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}})()`;
