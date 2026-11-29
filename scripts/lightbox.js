'use strict';
/* global hexo */

// Click any picture or Mermaid diagram in a post to see it larger.
// Hexo loads everything in scripts/ automatically; this adds the snippet below to the end of every page.

const snippet = `
<style>
.article-entry img.zoomable, .article-entry svg.zoomable { cursor: zoom-in; }
#lightbox { box-sizing: border-box; width: 100vw; height: 100vh; height: 100dvh; max-width: 100vw; max-height: 100vh; max-height: 100dvh;
  margin: 0; padding: 0; border: 0; background: rgba(0, 0, 0, 0.88); overflow: auto; }
#lightbox[open] { display: flex; }
#lightbox::backdrop { background: transparent; }
#lightbox .lightbox-picture { margin: auto; flex: none; background: #fff; cursor: zoom-in; }
#lightbox img.lightbox-picture { max-width: none; }
#lightbox.zoomed .lightbox-picture { cursor: zoom-out; }
#lightbox button { position: fixed; top: 8px; right: 16px; border: 0; border-radius: 50%; width: 40px; height: 40px;
  background: #212121; color: #fff; font-size: 24px; line-height: 1; cursor: pointer; }
</style>
<script>
(function () {
  var targets = document.querySelectorAll('.article-entry img, .article-entry svg[id^="mermaid"]');
  if (!targets.length || !window.HTMLDialogElement) return;

  var dialog = document.createElement('dialog');
  dialog.id = 'lightbox';
  dialog.setAttribute('aria-label', 'Enlarged picture');
  var close = document.createElement('button');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '\\u00d7';
  dialog.appendChild(close);
  document.body.appendChild(dialog);

  var picture = null, size = null, vector = false;

  // Fit to the screen first; a second click goes bigger and the view scrolls.
  function resize() {
    var fit = Math.min(window.innerWidth * 0.96 / size.width, window.innerHeight * 0.92 / size.height);
    if (!vector) fit = Math.min(fit, 1);
    var scale = dialog.classList.contains('zoomed') ? Math.max(fit * 2, 1) : fit;
    picture.style.width = size.width * scale + 'px';
    picture.style.height = size.height * scale + 'px';
  }

  function open(source) {
    if (source.tagName.toLowerCase() === 'img') {
      var src = source.currentSrc || source.src;
      var box = source.getBoundingClientRect();
      vector = /\\.svg($|\\?)/i.test(src);
      size = source.naturalWidth
        ? { width: source.naturalWidth, height: source.naturalHeight }
        : { width: box.width, height: box.height };
      picture = document.createElement('img');
      picture.src = src;
      picture.alt = source.alt;
    } else {
      var view = source.viewBox.baseVal;
      vector = true;
      size = { width: view.width, height: view.height };
      picture = source.cloneNode(true);
      picture.removeAttribute('style');
      picture.removeAttribute('class');
    }
    picture.classList.add('lightbox-picture');
    dialog.classList.remove('zoomed');
    dialog.appendChild(picture);
    resize();
    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
  }

  Array.prototype.forEach.call(targets, function (target) {
    if (target.closest('a')) return; // linked pictures keep their link
    target.classList.add('zoomable');
    target.setAttribute('tabindex', '0');
    target.addEventListener('click', function () { open(target); });
    target.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open(target);
      }
    });
  });

  dialog.addEventListener('click', function (event) {
    if (picture && picture.contains(event.target)) {
      dialog.classList.toggle('zoomed');
      resize();
    } else {
      dialog.close(); // the close button or the dark surround
    }
  });
  dialog.addEventListener('close', function () {
    if (picture) picture.remove();
    picture = null;
    document.documentElement.style.overflow = '';
  });
  window.addEventListener('resize', function () { if (picture) resize(); });
})();
</script>`;

hexo.extend.injector.register('body_end', snippet);
