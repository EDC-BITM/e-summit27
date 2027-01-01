(() => {
// The intro greets a new visit. Coming back from another page of the site skips
// it; a reload keeps its old referrer, so it is told apart by navigation type.
const fromSite=document.documentElement.classList.contains("pt-pre-enter") || document.referrer.startsWith(location.origin+'/') &&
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
