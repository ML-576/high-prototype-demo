/* ============================================================
   送点啥 · 高保真公共脚本（完全离线，file:// 可用）
   主题 / 抽屉动画 / 确认 Modal / Toast / 页面转场 / 关键修改拦截
   ============================================================ */
(function () {
  'use strict';

  var THEME_KEY = 'hifi-theme';

  /* ---------- 主题：默认浅色，只有用户手动选择后记住深色 ---------- */
  function storedTheme() {
    try { return localStorage.getItem(THEME_KEY); } catch (err) { return null; }
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  }
  applyTheme(storedTheme() === 'dark' ? 'dark' : 'light'); // 在 <head> 执行，默认浅色且不闪白

  function setTheme(theme) {
    applyTheme(theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (err) { /* 隐私模式下忽略 */ }
    document.querySelectorAll('[data-theme-switch]').forEach(function (input) {
      input.checked = theme === 'dark';
    });
  }

  /* ---------- Toast：从手机容器顶部滑入，2 秒后滑出 ---------- */
  function toast(text) {
    var screen = document.querySelector('.phone-screen') || document.body;
    var old = screen.querySelector('.hifi-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'hifi-toast is-in';
    el.setAttribute('role', 'status');
    el.textContent = text;
    screen.appendChild(el);
    setTimeout(function () {
      el.classList.remove('is-in');
      el.classList.add('is-out');
      setTimeout(function () { el.remove(); }, 250);
    }, 2000);
  }

  /* ---------- 确认 Modal：关键修改共用 ---------- */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7.5 4v5c0 4.6-3.1 7.9-7.5 9-4.4-1.1-7.5-4.4-7.5-9V7L12 3z"/>' +
    '<path d="M9 12l2 2 4-4"/></svg>';

  function showConfirmModal(options) {
    var opts = options || {};
    var screen = document.querySelector('.phone-screen') || document.body;
    var previous = screen.querySelector('.hifi-modal-layer');
    if (previous) previous.remove();

    var layer = document.createElement('div');
    layer.className = 'hifi-modal-layer';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.innerHTML =
      '<div class="hifi-modal-mask"></div>' +
      '<div class="hifi-modal">' +
        '<div class="hifi-modal-icon">' + ICON + '</div>' +
        '<h3></h3>' +
        '<p></p>' +
        (opts.danger ? '<div class="hifi-warning">此操作不可撤销</div>' : '') +
        '<div class="hifi-modal-actions">' +
          '<button type="button" class="hifi-btn hifi-btn-ghost">取消</button>' +
          '<button type="button" class="hifi-btn hifi-btn-primary">确认</button>' +
        '</div>' +
      '</div>';
    layer.querySelector('h3').textContent = opts.title || '确认修改？';
    layer.querySelector('p').textContent = opts.desc || '提交后信息将立即生效。';
    screen.appendChild(layer);
    screen.classList.add('hifi-scroll-locked');

    var cancelBtn = layer.querySelector('.hifi-btn-ghost');
    var confirmBtn = layer.querySelector('.hifi-btn-primary');
    var busy = false;
    cancelBtn.focus();

    function close() {
      if (layer.classList.contains('is-closing')) return;
      layer.classList.add('is-closing');
      setTimeout(function () {
        layer.remove();
        screen.classList.remove('hifi-scroll-locked');
      }, 200);
    }
    layer.querySelector('.hifi-modal-mask').addEventListener('click', close);
    cancelBtn.addEventListener('click', close);
    confirmBtn.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      confirmBtn.classList.add('is-loading');
      setTimeout(function () {
        close();
        toast('修改成功');
        if (typeof opts.onConfirm === 'function') opts.onConfirm();
      }, 800); // loading 圆环 .8s
    });
    layer.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') {
        var target = e.shiftKey ? confirmBtn : cancelBtn;
        if (document.activeElement === target) {
          e.preventDefault();
          (e.shiftKey ? cancelBtn : confirmBtn).focus();
        }
      }
    });
    return { close: close, element: layer };
  }

  /* 关键修改场景：遮罩点击 / ESC = 取消，确认后才执行原提交逻辑 */
  var CONFIRM_CONFIG = {
    address: {
      title: '确认修改收货地址？',
      desc: '修改后新订单将使用新地址，历史订单不受影响',
      danger: false
    },
    relation: {
      title: '确认修改人物关系？',
      desc: '修改后选礼偏好与重要日子提醒会同步更新，历史送礼记录不受影响',
      danger: true
    },
    account: {
      title: '确认修改账号信息？',
      desc: '修改后新订单与客服消息将使用新资料，历史记录不受影响',
      danger: false
    },
    payment: {
      title: '确认修改支付方式？',
      desc: '修改后默认扣款方式将立即变更，已生成的订单不受影响',
      danger: true
    }
  };

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('[data-confirm]');
    if (!btn || btn.getAttribute('data-confirmed')) return;
    var kind = btn.getAttribute('data-confirm');
    // 表单未填完整时先交给页面自己的校验提示，不弹确认框
    if (kind === 'relation') {
      var nameInput = document.getElementById('nameInput');
      if (nameInput && !nameInput.value.trim()) return;
    }
    if (kind === 'address') {
      var addressInput = document.getElementById('addressInput');
      if (addressInput && !addressInput.value.trim()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        toast('请先填写收货地址');
        return;
      }
    }
    e.preventDefault();
    e.stopImmediatePropagation(); // 阻止页面原提交先执行
    var config = CONFIRM_CONFIG[kind] || CONFIRM_CONFIG.account;
    showConfirmModal({
      title: config.title,
      desc: config.desc,
      danger: config.danger,
      onConfirm: function () {
        btn.setAttribute('data-confirmed', '1');
        btn.click(); // 放行原页面的保存 / 跳转逻辑
        btn.removeAttribute('data-confirmed');
      }
    });
  }, true);

  /* ---------- 抽屉：监听 hidden 切换，切出等动画结束再隐藏 ---------- */
  /* 标记由公共脚本发起的 class 变更，避免 MutationObserver 误判为页面操作 */
  function withInternal(el, fn) {
    el.__hifiInternal = true;
    fn();
    setTimeout(function () { el.__hifiInternal = false; }, 0);
  }

  function closeOverlay(el) {
    if (!el || el.classList.contains('hidden') || el.classList.contains('hifi-closing')) return;
    withInternal(el, function () {
      el.classList.remove('hifi-opening');
      el.classList.add('hifi-closing');
    });
    // 必须等切出动画结束再真正隐藏，避免动画被截断
    el.__hifiCloseTimer = setTimeout(function () {
      withInternal(el, function () {
        el.classList.add('hidden');
        el.classList.remove('hifi-closing');
      });
    }, 250);
  }

  function watchOverlay(el) {
    var lastHidden = el.classList.contains('hidden');
    new MutationObserver(function () {
      if (el.__hifiInternal) return;
      var hidden = el.classList.contains('hidden');
      if (hidden === lastHidden) return;
      lastHidden = hidden;
      if (!hidden) {
        clearTimeout(el.__hifiCloseTimer); // 快速重新打开时取消上一次的延迟隐藏
        withInternal(el, function () {
          el.classList.remove('hifi-closing');
          el.classList.add('hifi-opening');
        });
      } else {
        // 页面已加上 hidden；先撤回，再播放完整切出动画
        withInternal(el, function () { el.classList.remove('hidden'); });
        closeOverlay(el);
      }
    }).observe(el, { attributes: true, attributeFilter: ['class'] });
  }

  /* PC 端：在底部抽屉顶部 48px 区域向下拖拽超过 80px 关闭 */
  function enableDragClose() {
    document.querySelectorAll('[data-drawer="bottom"]').forEach(function (container) {
      var panel = container.hasAttribute('data-drawer-self-panel') ? container : container.lastElementChild;
      if (!panel) return;
      var startY = null;
      panel.addEventListener('pointerdown', function (e) {
        if (e.target.closest('input, button, a')) return;
        var rect = panel.getBoundingClientRect();
        if (e.clientY - rect.top > 48) return;
        startY = e.clientY;
        try { if (panel.setPointerCapture) panel.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件可忽略 */ }
      });
      panel.addEventListener('pointermove', function (e) {
        if (startY === null) return;
        var dy = e.clientY - startY;
        if (dy > 80) {
          startY = null;
          panel.style.transform = '';
          closeOverlay(container);
        } else if (dy > 0) {
          panel.style.transform = 'translateY(' + dy + 'px)';
        }
      });
      function end() {
        startY = null;
        panel.style.transform = '';
      }
      panel.addEventListener('pointerup', end);
      panel.addEventListener('pointercancel', end);
    });
  }

  /* ---------- 页面转场：Tab 切换时底栏固定，页面内容左右滑出后再跳转 ---------- */
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a');
    if (!link) return;
    var href = link.getAttribute('href') || '';
    if (!/\.html(\?|$)/.test(href)) return;
    var nav = link.closest('nav');
    var mode = 'forward';
    if (nav) {
      var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
      var from = links.findIndex(function (a) {
        return a.classList.contains('tab-active') || a.hasAttribute('tab-active');
      });
      var to = links.indexOf(link);
      if (from < 0) from = 0;
      if (to < 0) to = 0;
      mode = to >= from ? 'forward' : 'back';
      try {
        sessionStorage.setItem('hifi-tab-from', String(from));
        sessionStorage.setItem('hifi-tab-index', String(to));
      } catch (err) { /* 忽略 */ }
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && link.target !== '_blank') {
        e.preventDefault();
        e.stopImmediatePropagation();
        var screen = document.querySelector('.phone-screen');
        if (screen) screen.classList.add('nav-leaving-' + mode);
        setTimeout(function () { window.location.href = link.href; }, 180);
      }
    } else if (link.hasAttribute('data-back') || /返回|上一页/.test(link.getAttribute('aria-label') || '')) {
      mode = 'back';
    }
    try { sessionStorage.setItem('hifi-nav', mode); } catch (err) { /* 忽略 */ }
  }, true);

  /* 底栏圆点：落地页从上一个 Tab 位置滑到当前位置 */
  function initTabIndicator(screen) {
    var nav = screen.querySelector('nav');
    if (!nav) return;
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    if (links.length < 2) return;
    var active = -1;
    links.forEach(function (a, i) {
      if (a.classList.contains('tab-active') || a.hasAttribute('tab-active')) active = i;
    });
    if (active < 0) {
      var file = window.location.pathname.split('/').pop();
      links.forEach(function (a, i) { if (a.getAttribute('href') === file) active = i; });
    }
    if (active < 0) active = 0;
    links.forEach(function (a, i) { a.classList.toggle('tab-active', i === active); });

    var indicator = document.createElement('span');
    indicator.className = 'hifi-tab-indicator';
    nav.appendChild(indicator);
    function centerOf(i) {
      var r = links[i].getBoundingClientRect();
      var nr = nav.getBoundingClientRect();
      return r.left - nr.left + r.width / 2 - 2;
    }
    var from = active;
    try {
      var saved = sessionStorage.getItem('hifi-tab-from');
      if (saved !== null) { from = Math.max(0, Math.min(links.length - 1, Number(saved) || 0)); }
      sessionStorage.removeItem('hifi-tab-from');
    } catch (err) { /* 忽略 */ }
    // 先关闭过渡，把圆点直接放在「来源 Tab」位置，再恢复过渡滑向当前 Tab。
    // 否则浏览器会把它当作从 CSS 初始值 left:0 开始的动画，导致永远从左往右滑。
    indicator.style.transition = 'none';
    indicator.style.left = centerOf(from) + 'px';
    indicator.style.opacity = '0';
    void indicator.offsetWidth; // 强制样式计算，锁定起点
    indicator.style.transition = '';
    requestAnimationFrame(function () {
      indicator.style.left = centerOf(active) + 'px';
      indicator.style.opacity = '1';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var screen = document.querySelector('.phone-screen');
    if (screen) {
      /* 只有页面内容参与转场，底部 Tab 固定不动 */
      var inner = screen.firstElementChild;
      if (inner) {
        Array.prototype.forEach.call(inner.children, function (child) {
          if (child.tagName === 'NAV' || child.hasAttribute('data-drawer')) return;
          if (child.classList.contains('hifi-toast') || child.classList.contains('hifi-modal-layer')) return;
          child.classList.add('screen-inner');
        });
      }
      var mode = null;
      try { mode = sessionStorage.getItem('hifi-nav'); sessionStorage.removeItem('hifi-nav'); } catch (err) { /* 忽略 */ }
      if (mode && ['forward', 'back', 'tab'].indexOf(mode) > -1) screen.classList.add('route-' + mode);
      initTabIndicator(screen);
    }

    /* 搜索框 / 聊天框 / 纯图标按钮：取消悬浮动画，仅保留色彩与聚焦反馈 */
    document.querySelectorAll('input, textarea').forEach(function (el) {
      el.classList.add('no-hover');
      if (el.parentElement) el.parentElement.classList.add('no-hover');
      var label = el.closest('label');
      if (label) label.classList.add('no-hover');
    });
    document.querySelectorAll('button, a').forEach(function (el) {
      if (!el.textContent.replace(/\s/g, '') && el.querySelector('svg')) el.classList.add('no-hover');
    });

    /* 主题开关：设置页与我的页抽屉内的开关双向同步 */
    document.querySelectorAll('[data-theme-switch]').forEach(function (input) {
      input.checked = (document.documentElement.getAttribute('data-theme') === 'dark');
      input.addEventListener('change', function () { setTheme(input.checked ? 'dark' : 'light'); });
    });

    /* 价格统一使用暖橙强调色 */
    document.querySelectorAll('.phone-screen span, .phone-screen div').forEach(function (el) {
      if (el.children.length === 0 && /^¥\s?\d/.test(el.textContent.trim())) el.classList.add('price-accent');
    });

    document.querySelectorAll('[data-drawer]').forEach(watchOverlay);
    enableDragClose();

    window.addEventListener('storage', function (e) {
      if (e.key === THEME_KEY && e.newValue) {
        applyTheme(e.newValue);
        document.querySelectorAll('[data-theme-switch]').forEach(function (input) {
          input.checked = e.newValue === 'dark';
        });
      }
    });
  });

  window.Hifi = {
    toast: toast,
    showConfirmModal: showConfirmModal,
    closeOverlay: closeOverlay,
    setTheme: setTheme
  };
})();
