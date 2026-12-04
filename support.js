/*
 * Butterfly Labs site runtime
 * Runs the page templates (the <x-dc> blocks) in a normal browser.
 * No build step and no dependencies. Keep this file next to the .dc.html pages.
 */
(function () {
  'use strict';

  // Hide the raw template until it has been rendered.
  var hide = document.createElement('style');
  hide.textContent = 'x-dc{display:none !important}';
  document.head.appendChild(hide);

  var HTML_NS = 'http://www.w3.org/1999/xhtml';
  var EVENT_ATTRS = ['onclick', 'oninput', 'onchange', 'onsubmit', 'onkeydown', 'onkeyup', 'onfocus', 'onblur', 'onmouseenter'];

  // ---------- base class used by each page's script ----------
  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (patch) {
    if (typeof patch === 'function') patch = patch(this.state, this.props);
    this.state = Object.assign({}, this.state, patch);
    this._schedule();
  };
  DCLogic.prototype.forceUpdate = function () { this._schedule(); };
  DCLogic.prototype._schedule = function () {
    var self = this;
    if (self._queued) return;
    self._queued = true;
    Promise.resolve().then(function () {
      self._queued = false;
      if (self._render) self._render();
    });
  };
  DCLogic.prototype.renderVals = function () { return {}; };
  window.DCLogic = DCLogic;

  // ---------- template helpers ----------
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var FULL_HOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return parseFloat(path);
    var q = path.match(/^(['"])(.*)\1$/);
    if (q) return q[2];
    var parts = path.split('.');
    var cur = scope[parts[0]];
    for (var i = 1; i < parts.length; i++) {
      if (cur === undefined || cur === null) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function interpolate(str, scope) {
    return str.replace(HOLE, function (m, p) {
      var v = lookup(p, scope);
      return v === undefined || v === null || v === false ? '' : String(v);
    });
  }

  function resolveAttr(value, scope) {
    var m = value.match(FULL_HOLE);
    if (m) return lookup(m[1], scope);
    return HOLE.test(value) ? (HOLE.lastIndex = 0, interpolate(value, scope)) : value;
  }

  function setAttr(el, name, v) {
    if (v === undefined || v === null) return;
    if (v === false) {
      if (/^(aria|data)-/.test(name)) el.setAttribute(name, 'false');
      return;
    }
    if (v === true) {
      el.setAttribute(name, /^(aria|data)-/.test(name) ? 'true' : '');
      return;
    }
    el.setAttribute(name, String(v));
  }

  function build(node, scope, out) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      HOLE.lastIndex = 0;
      out.push(document.createTextNode(t.indexOf('{{') >= 0 ? interpolate(t, scope) : t));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;
    var kids = Array.prototype.slice.call(node.childNodes);

    if (tag === 'sc-if') {
      var cond = resolveAttr(node.getAttribute('value') || '', scope);
      if (cond) kids.forEach(function (k) { build(k, scope, out); });
      return;
    }
    if (tag === 'sc-for') {
      var list = resolveAttr(node.getAttribute('list') || '', scope) || [];
      var alias = node.getAttribute('as') || 'item';
      list.forEach(function (item, i) {
        var sc = Object.create(scope);
        sc[alias] = item;
        sc.$index = i;
        kids.forEach(function (k) { build(k, sc, out); });
      });
      return;
    }

    var ns = node.namespaceURI;
    var el = ns === HTML_NS ? document.createElement(tag) : document.createElementNS(ns, tag);
    Array.prototype.forEach.call(node.attributes, function (a) {
      var name = a.name;
      if (name.indexOf('hint-') === 0) return;
      if (name.indexOf('on') === 0 && EVENT_ATTRS.indexOf(name) >= 0) {
        var fm = a.value.match(FULL_HOLE);
        if (fm) {
          var fn = lookup(fm[1], scope);
          if (typeof fn === 'function') el[name] = fn;
        }
        return;
      }
      setAttr(el, name, resolveAttr(a.value, scope));
    });
    if (tag === 'video' && el.hasAttribute('muted')) el.muted = true;
    var sub = [];
    kids.forEach(function (k) { build(k, scope, sub); });
    sub.forEach(function (s) { el.appendChild(s); });
    out.push(el);
  }

  // ---------- patch the live DOM so focus and typing survive re-renders ----------
  function sameKind(a, b) {
    return a.nodeType === b.nodeType && a.nodeName === b.nodeName && a.namespaceURI === b.namespaceURI;
  }

  function patch(o, n) {
    if (o.nodeType === 3) {
      if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
      return;
    }
    Array.prototype.forEach.call(n.attributes, function (a) {
      if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    });
    Array.prototype.slice.call(o.attributes).forEach(function (a) {
      if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
    });
    EVENT_ATTRS.forEach(function (k) { o[k] = n[k] || null; });
    morphChildren(o, n);
    var tag = o.nodeName;
    if ((tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') && o.type !== 'file' && n.hasAttribute('value')) {
      var nv = n.getAttribute('value');
      if (o.value !== nv) o.value = nv;
    }
  }

  function morphChildren(oldP, newP) {
    var nc = Array.prototype.slice.call(newP.childNodes);
    for (var i = 0; i < nc.length; i++) {
      var n = nc[i];
      var o = oldP.childNodes[i];
      if (!o) { oldP.appendChild(n); continue; }
      if (sameKind(o, n)) patch(o, n);
      else oldP.replaceChild(n, o);
    }
    while (oldP.childNodes.length > nc.length) oldP.removeChild(oldP.lastChild);
  }

  // ---------- boot ----------
  function boot() {
    var xdc = document.querySelector('x-dc');
    var scriptEl = document.querySelector('script[data-dc-script]');
    if (!xdc || !scriptEl) return;

    // fonts and page styles
    Array.prototype.slice.call(xdc.querySelectorAll('helmet')).forEach(function (h) {
      Array.prototype.slice.call(h.childNodes).forEach(function (n) {
        if (n.nodeType === 1) document.head.appendChild(n);
      });
      h.parentNode.removeChild(h);
    });

    var template = Array.prototype.slice.call(xdc.childNodes);
    var root = document.createElement('div');
    root.id = 'dc-root';
    xdc.parentNode.insertBefore(root, xdc);
    xdc.parentNode.removeChild(xdc);

    var Comp;
    try {
      // the page script runs as a normal inline script and hands over its component class;
      // new Function() is only a fallback for older pages
      Comp = window.__dcComponent || new Function('DCLogic', scriptEl.textContent + '\nreturn Component;')(DCLogic);
    } catch (err) {
      root.textContent = 'Page script error: ' + err.message;
      throw err;
    }
    var inst = new Comp({});
    inst._render = function () {
      var vals = inst.renderVals() || {};
      var scope = Object.create(vals);
      var out = [];
      template.forEach(function (n) { build(n, scope, out); });
      var tmp = document.createElement('div');
      out.forEach(function (n) { tmp.appendChild(n); });
      morphChildren(root, tmp);
    };
    var showError = function (err) {
      var box = document.getElementById('dc-error') || document.createElement('pre');
      box.id = 'dc-error';
      box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;margin:0;padding:12px 16px;background:#fee;color:#900;font:13px/1.4 monospace;white-space:pre-wrap';
      box.textContent = 'Page error: ' + (err && err.message ? err.message : err);
      document.body.appendChild(box);
      if (window.console) console.error(err);
    };
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function applyBlCarousel(wrap) {
      var slides = wrap.querySelectorAll('img');
      var dots = wrap.querySelectorAll('.bl-carousel-dots button');
      if (!slides.length) return;
      var idx = typeof wrap._blIdx === 'number' ? wrap._blIdx : 0;
      idx = ((idx % slides.length) + slides.length) % slides.length;
      wrap._blIdx = idx;
      slides.forEach(function (s, i) { s.classList.toggle('active', i === idx); });
      dots.forEach(function (d, i) {
        d.classList.toggle('active', i === idx);
        d.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
      });
    }
    function syncBlCarousels() {
      root.querySelectorAll('.bl-carousel').forEach(function (wrap) {
        var slides = wrap.querySelectorAll('img');
        var dots = wrap.querySelectorAll('.bl-carousel-dots button');
        if (!wrap._blBound) {
          wrap._blBound = true;
          wrap._blIdx = 0;
          slides.forEach(function (s) {
            if (s.loading === 'lazy') s.loading = 'eager';
            if (!s.complete) { var p = new Image(); p.src = s.currentSrc || s.src; }
          });
          if (slides.length > 1) {
            var interval = parseInt(wrap.getAttribute('data-interval'), 10) || 5500;
            var start = function () {
              if (reduced) return;
              clearInterval(wrap._blTimer);
              wrap._blTimer = setInterval(function () {
                var count = wrap.querySelectorAll('img').length;
                if (count > 1) { wrap._blIdx = ((wrap._blIdx || 0) + 1) % count; applyBlCarousel(wrap); }
              }, interval);
            };
            dots.forEach(function (d, i) {
              d.addEventListener('click', function () { wrap._blIdx = i; applyBlCarousel(wrap); start(); });
            });
            start();
          }
        }
        applyBlCarousel(wrap);
      });
    }
    var origRender = inst._render;
    inst._render = function () { try { origRender(); syncBlCarousels(); } catch (err) { showError(err); } };
    inst._render();
    if (typeof inst.componentDidMount === 'function') inst.componentDidMount();

    // jump to #section links after the first render
    if (location.hash.length > 1) {
      var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) target.scrollIntoView();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // show the back-to-top arrow only after scrolling
  (function () {
    var f = function () { document.body && document.body.classList.toggle('scrolled', window.scrollY > 300); };
    window.addEventListener('scroll', f, { passive: true });
    window.addEventListener('load', f);
  })();
})();
