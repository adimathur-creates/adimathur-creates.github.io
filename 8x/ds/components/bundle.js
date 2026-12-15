/* @ds-bundle: {"format":4,"namespace":"ContactSheet","components":[{"name":"Button"},{"name":"TextLink"},{"name":"SiteNav"},{"name":"ContactSheetGrid"},{"name":"Frame"},{"name":"ProjectFacts"},{"name":"Availability"},{"name":"PencilMark"}]} */
(function () {
  var React = window.React, h = React.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }

  var LOOP = 'M 22 22 C 52 4, 150 2, 186 22 C 204 36, 198 76, 162 90 C 112 104, 34 98, 12 72 C -2 54, 10 30, 46 16 C 72 8, 104 6, 128 9';
  var UNDER = 'M 2 7 C 40 3, 118 2, 198 5';

  function PencilMark(props) {
    var shape = props.shape || 'loop', draw = props.draw !== false;
    var isLoop = shape === 'loop';
    return h('svg', {
      className: cx('cs-mark', isLoop ? 'cs-mark-loop' : 'cs-mark-underline', draw && 'cs-mark-draw', props.className),
      viewBox: isLoop ? '0 0 200 100' : '0 0 200 10', preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false'
    }, h('path', { d: isLoop ? LOOP : UNDER }));
  }

  function Button(props) {
    var variant = props.variant || 'secondary';
    var rest = Object.assign({}, props); delete rest.variant; delete rest.className;
    var cls = cx('cs-btn', 'cs-btn-' + variant, props.className);
    if (props.href) return h('a', Object.assign(rest, { className: cls }));
    return h('button', Object.assign({ type: 'button' }, rest, { className: cls }));
  }

  function TextLink(props) {
    var rest = Object.assign({}, props); delete rest.external; delete rest.className;
    if (props.external) { rest.target = '_blank'; rest.rel = 'noopener'; }
    return h('a', Object.assign(rest, { className: cx('cs-link', props.className) }));
  }

  function SiteNav(props) {
    var items = props.items || [];
    return h('nav', { className: 'cs-nav', 'aria-label': 'Main' },
      h('a', { className: 'cs-nav-name', href: props.homeHref || '/' }, props.name),
      h('ul', null, items.map(function (it) {
        var cur = it.label === props.current;
        return h('li', { key: it.label },
          h('a', { href: it.href, 'aria-current': cur ? 'page' : undefined }, it.label, cur ? h(PencilMark, { shape: 'underline', draw: false }) : null));
      })));
  }

  function ContactSheetGrid(props) {
    return h('ul', { className: cx('cs-sheet', props.className), style: { '--cs-cols': props.columns || 3 }, 'aria-label': props.label || 'Projects' },
      React.Children.map(props.children, function (c) { return c ? h('li', null, c) : null; }));
  }

  function Frame(props) {
    var plate = h('div', { className: 'cs-frame-plate', style: props.ratio ? { '--cs-ratio': props.ratio } : null },
      props.src ? h('img', { src: props.src, alt: props.alt || '' }) : props.children);
    var cap = (props.title || props.meta) ? h('div', { className: 'cs-frame-cap' },
      props.title ? h('span', { className: 'cs-frame-title' }, props.title) : null,
      props.meta ? h('span', { className: 'cs-frame-meta' }, props.meta) : null) : null;
    var edge = (props.number != null || props.year) ? h('div', { className: 'cs-frame-edge', 'aria-hidden': 'true' },
      h('span', null, props.number != null ? String(props.number).padStart(2, '0') : ''), h('span', null, props.year || '')) : null;
    var body = h('div', { className: 'cs-frame-loopbox' }, plate, props.selected ? h(PencilMark, { shape: 'loop', draw: props.animate !== false }) : null);
    var inner = [edge, body, cap];
    return h('figure', { className: cx('cs-frame', props.className) },
      props.href ? h('a', { className: 'cs-frame-hit', href: props.href, 'aria-label': props.selected && props.title ? props.title + ' (featured)' : undefined }, inner) : inner);
  }

  function ProjectFacts(props) {
    return h('dl', { className: 'cs-facts' }, (props.items || []).map(function (it) {
      return h('div', { key: it.term }, h('dt', null, it.term), h('dd', null, it.detail));
    }));
  }

  function Availability(props) {
    var status = props.status || 'open';
    return h('span', { className: cx('cs-avail', 'cs-avail-' + status) }, props.children);
  }

  var api = { Button: Button, TextLink: TextLink, SiteNav: SiteNav, ContactSheetGrid: ContactSheetGrid, Frame: Frame, ProjectFacts: ProjectFacts, Availability: Availability, PencilMark: PencilMark };
  window.ContactSheet = Object.assign(window.ContactSheet || {}, api);
})();
