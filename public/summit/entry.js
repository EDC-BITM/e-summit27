// Prevent a flash of the settled title. Deep links land directly on content.
if((!location.hash||location.hash==='#home') &&
   !matchMedia('(prefers-reduced-motion: reduce)').matches &&
   'animate' in Element.prototype && 'requestAnimationFrame' in window){
  document.documentElement.classList.add('arriving');
  setTimeout(()=>document.documentElement.classList.remove('arriving'),5000);
}
