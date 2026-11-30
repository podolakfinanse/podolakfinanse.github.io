/* Podolak Finanse – mini runtime: szablon + stan + aktualizacja DOM */
(function () {
  'use strict';

  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (u) {
    var next = typeof u === 'function' ? u(this.state, this.props) : u;
    var s = this.state;
    if (next) Object.keys(next).forEach(function (k) { s[k] = next[k]; });
    if (this.__queued) return;
    this.__queued = true;
    var self = this;
    Promise.resolve().then(function () {
      self.__queued = false;
      if (self.__render) self.__render();
    });
  };
  DCLogic.prototype.forceUpdate = function () { if (this.__render) this.__render(); };
  window.DCLogic = DCLogic;

  var WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  var PART = /\{\{\s*([^}]+?)\s*\}\}/g;

  function lookup(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function value(str, scope) {
    var m = str.match(WHOLE);
    if (m) return lookup(m[1], scope);
    return str.replace(PART, function (_, p) { var v = lookup(p, scope); return v == null ? '' : v; });
  }

  function build(node, scope, out) {
    var kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var ch = kids[i];
      if (ch.nodeType === 3) { out.push({ t: String(value(ch.nodeValue, scope)) }); continue; }
      if (ch.nodeType !== 1) continue;
      var tag = ch.localName;
      if (tag === 'sc-if') {
        if (value(ch.getAttribute('value') || '', scope)) build(ch, scope, out);
        continue;
      }
      if (tag === 'sc-for') {
        var list = value(ch.getAttribute('list') || '', scope) || [];
        var as = ch.getAttribute('as') || 'item';
        for (var j = 0; j < list.length; j++) {
          var sc = Object.create(scope);
          sc[as] = list[j];
          sc.$index = j;
          build(ch, sc, out);
        }
        continue;
      }
      var v = { tag: tag, ns: ch.namespaceURI, attrs: {}, ev: {}, ref: null, kids: [] };
      var type = (ch.getAttribute('type') || '').toLowerCase();
      for (var a = 0; a < ch.attributes.length; a++) {
        var at = ch.attributes[a], name = at.name;
        if (name.indexOf('hint-') === 0) continue;
        if (name === 'ref') { v.ref = value(at.value, scope); continue; }
        if (/^on[a-z]+$/i.test(name)) {
          var evn = name.slice(2).toLowerCase();
          if (evn === 'change') {
            evn = ((tag === 'input' && (type === 'checkbox' || type === 'radio')) || tag === 'select') ? 'change' : 'input';
          }
          v.ev[evn] = value(at.value, scope);
          continue;
        }
        v.attrs[name] = value(at.value, scope);
      }
      build(ch, scope, v.kids);
      out.push(v);
    }
  }

  var pendingRefs = [];
  var FORM_TAGS = { input: 1, textarea: 1, select: 1 };

  function setAttrs(el, oldA, newA, tag) {
    var k;
    for (k in oldA) {
      if (!(k in newA)) {
        if (k === 'value' && FORM_TAGS[tag]) el.value = '';
        else if (k === 'checked' || k === 'disabled') el[k] = false;
        else el.removeAttribute(k);
      }
    }
    for (k in newA) {
      var x = newA[k];
      if (k === 'value' && FORM_TAGS[tag]) {
        var s = x == null ? '' : String(x);
        if (el.value !== s) el.value = s;
        continue;
      }
      if ((k === 'checked' || k === 'disabled') && k in el) {
        var b = !(x === false || x == null || x === 'false');
        if (el[k] !== b) el[k] = b;
        continue;
      }
      if (k.indexOf('aria-') === 0 && typeof x === 'boolean') x = String(x);
      if (x === false || x == null) { el.removeAttribute(k); continue; }
      var str = x === true ? '' : String(x);
      if (el.getAttribute(k) !== str) el.setAttribute(k, str);
    }
  }

  function bindEvents(el, ev) {
    el.__h = ev;
    if (!el.__l) el.__l = {};
    Object.keys(ev).forEach(function (t) {
      if (el.__l[t]) return;
      el.__l[t] = true;
      el.addEventListener(t, function (e) {
        var f = el.__h && el.__h[t];
        if (typeof f === 'function') f(e);
      });
    });
  }

  function create(v) {
    if (v.t !== undefined) return (v.el = document.createTextNode(v.t));
    var el = document.createElementNS(v.ns, v.tag);
    v.el = el;
    for (var i = 0; i < v.kids.length; i++) el.appendChild(create(v.kids[i]));
    setAttrs(el, {}, v.attrs, v.tag);
    bindEvents(el, v.ev);
    if (v.ref) pendingRefs.push([v.ref, el]);
    return el;
  }

  function same(o, n) {
    if (o.t !== undefined || n.t !== undefined) return o.t !== undefined && n.t !== undefined;
    return o.tag === n.tag && o.ns === n.ns;
  }

  function patch(parent, olds, news) {
    for (var i = 0; i < news.length; i++) {
      var o = olds[i], n = news[i];
      if (!o) { parent.appendChild(create(n)); continue; }
      if (same(o, n)) {
        n.el = o.el;
        if (n.t !== undefined) { if (o.t !== n.t) n.el.nodeValue = n.t; continue; }
        setAttrs(n.el, o.attrs, n.attrs, n.tag);
        bindEvents(n.el, n.ev);
        patch(n.el, o.kids, n.kids);
      } else {
        parent.replaceChild(create(n), o.el);
      }
    }
    for (var j = news.length; j < olds.length; j++) parent.removeChild(olds[j].el);
  }

  window.dcMount = function (Comp) {
    var tpl = document.getElementById('pf-tpl');
    var root = document.getElementById('pf-root');
    var c = new Comp({});
    var prev = [];
    root.textContent = '';
    c.__render = function () {
      var next = [];
      build(tpl.content, c.renderVals(), next);
      pendingRefs = [];
      patch(root, prev, next);
      prev = next;
      var refs = pendingRefs;
      pendingRefs = [];
      refs.forEach(function (r) { if (typeof r[0] === 'function') r[0](r[1]); });
    };
    c.__render();
    if (typeof c.componentDidMount === 'function') c.componentDidMount();
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) target.scrollIntoView();
    }
  };
})();
