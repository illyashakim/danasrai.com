window.dataLayer = window.dataLayer || [];
window.gtag = function gtag() {
  window.dataLayer.push(arguments);
};
window.gtag('js', new Date());

const sanitizedLocation = window.location.pathname.startsWith('/terima-kasih')
  ? window.location.origin + window.location.pathname
  : window.location.href;

window.gtag('config', 'AW-17929551951', {
  page_location: sanitizedLocation,
});
