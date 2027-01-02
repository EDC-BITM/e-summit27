(() => {
// Heavy work waits for this, so that nothing else runs while the intro plays. It is
// kept at once when there is no intro, and as soon as one ends, is skipped or scrolled past.
window.summitSettled=()=>new Promise(resolve=>{
  const list=document.documentElement.classList;
  const playing=()=>list.contains('arriving')||list.contains('opening');
  if(!playing()){resolve();return}
  const watch=new MutationObserver(()=>{if(!playing()){watch.disconnect();resolve()}});
  watch.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
});
// The intro greets a new visit. Coming back from another page of the site skips
// it; a reload keeps its old referrer, so it is told apart by navigation type.
if(location.pathname!=="/")return;
const fromSite= document.referrer.startsWith(location.origin+'/') &&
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
