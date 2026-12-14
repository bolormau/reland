/** Runs in <head> before the first paint: applies the saved language and theme, so nothing flashes. */
export const PREFS_SCRIPT = `(function(){try{var d=document.documentElement,l=localStorage.getItem("lang"),t=localStorage.getItem("theme");if(l==="en"||l==="mn")d.lang=l;if(t==="light"||t==="dark")d.setAttribute("data-theme",t)}catch(e){}})()`;
