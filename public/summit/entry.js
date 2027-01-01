(() => {
// Keep incoming curved-wipe transitions covered before first paint.
try {
  const raw = sessionStorage.getItem('esummit-pt-enter');
  if (raw) {
    const data = JSON.parse(raw);
    if (data && Date.now() - data.ts < 5000) {
      document.documentElement.classList.add('pt-pre-enter');
      setTimeout(() => document.documentElement.classList.remove('pt-pre-enter'), 4000);
    }
  }
} catch {}

// The intro greets a new visit. Coming back from another page of the site skips
// it; a reload keeps its old referrer, so it is told apart by navigation type.
const fromSite=document.referrer.startsWith(location.origin+'/') &&
  performance.getEntriesByType('navigation')[0]?.type!=='reload';
// Prevent a flash of the settled title. Deep links land directly on content.
if((!location.hash||location.hash==='#home') &&
   !fromSite &&
   !matchMedia('(prefers-reduced-motion: reduce)').matches &&
   'animate' in Element.prototype && 'requestAnimationFrame' in window){
  document.documentElement.classList.add('arriving');
  setTimeout(()=>document.documentElement.classList.remove('arriving'),5000);
}
})();
