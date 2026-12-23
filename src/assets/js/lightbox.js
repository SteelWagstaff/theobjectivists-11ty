/*
 * Opens site images in a zoomable lightbox (PhotoSwipe, vendored at build time
 * from node_modules; see .eleventy.js). The build marks each image link with
 * data-pswp-* attributes (lib/media.js); every marked link on a page belongs to
 * one gallery, so readers can page through a document's scans in order.
 */

/**
 * The caption for a slide, as nodes: the figure's caption, else the title in a
 * list entry, else the alt text if it reads as a description (not a file name).
 */
function captionFor(link) {
  const figcaption = link.closest('figure')?.querySelector('figcaption');
  if (figcaption) return [...figcaption.cloneNode(true).childNodes];
  const title = link.closest('li')?.querySelector('em');
  if (title) return [title.cloneNode(true)];
  const alt = link.querySelector('img')?.getAttribute('alt')?.trim();
  return alt && !/^[\w-]+$/.test(alt) ? [document.createTextNode(alt)] : [];
}

export function initLightbox(vendorPath) {
  return import(`${vendorPath}photoswipe-lightbox.esm.min.js`).then(
    ({ default: PhotoSwipeLightbox }) => {
      const lightbox = new PhotoSwipeLightbox({
        gallery: 'main',
        children: 'a[data-pswp-width]',
        pswpModule: () => import(`${vendorPath}photoswipe.esm.min.js`),
        // A click zooms to the scan at full resolution; pinch or scroll goes up to 3x.
        secondaryZoomLevel: 1,
        maxZoomLevel: 3,
        bgOpacity: 0.92,
        showHideAnimationType: 'fade',
        closeTitle: 'Close (Esc)',
        zoomTitle: 'Zoom in or out (Z)',
        arrowPrevTitle: 'Previous image',
        arrowNextTitle: 'Next image',
      });

      lightbox.on('uiRegister', () => {
        lightbox.pswp.ui.registerElement({
          name: 'caption',
          order: 9,
          isButton: false,
          appendTo: 'root',
          onInit: (element, pswp) => {
            element.setAttribute('aria-live', 'polite');
            pswp.on('change', () => {
              const caption = captionFor(pswp.currSlide.data.element);
              element.replaceChildren(...caption);
              element.hidden = caption.length === 0;
            });
          },
        });
      });

      lightbox.init();
      return lightbox;
    }
  );
}
