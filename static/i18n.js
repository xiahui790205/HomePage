/* 多语言支持：繁體中文 / 简体中文 / English */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'site-language';
  var BANNER_SRC = 'https://keepandroidopen.org/banner.js';

  var LANGUAGES = [
    { code: 'zh-TW', short: '繁', label: '繁體中文', banner: 'zh-TW' },
    { code: 'zh-CN', short: '简', label: '简体中文', banner: 'zh-CN' },
    { code: 'en', short: 'EN', label: 'English', banner: 'en' }
  ];

  var MESSAGES = {
    'zh-TW': {
      welcome: '歡迎您',
      visitorIp: '訪客IP: ',
      fetchingIp: '获取中...',
      ipError: '无法获取IP地址',
      viewDetails: '查看詳情',
      messageDefaultHeading: '消息',
      messageDefaultIcon: '消息圖標',
      pinnedImage: '置頂圖片',
      linkIcon: '鏈接圖標',
      contributionTitle: 'GitHub 貢獻圖',
      loadingContributions: '加載貢獻數據中...',
      sitesTitle: 'WebSite',
      projectsTitle: '項目集',
      skillsTitle: '技能棧',
      dataApi: '實時數據',
      dataSvg: '解析數據',
      dataGenerated: '智能生成',
      dataLoading: '數據加載中',
      totalContributions: '總貢獻',
      activeDays: '活躍天數',
      maxContributions: '單日最高',
      activeRate: '活躍率',
      less: '少',
      more: '多',
      contributionsCount: '次貢獻',
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      weekdays: ['', '週一', '', '週三', '', '週五', ''],
      dateFormat: function (y, m, d) { return y + '年' + MESSAGES[currentLang].months[m - 1] + d + '日'; },
      socialEmail: '郵箱',
      socialLink: '鏈接',
      themeToDark: '切換到深色模式',
      themeToLight: '切換到淺色模式',
      languageLabel: '語言',
      languageMenu: '選擇語言'
    },
    'zh-CN': {
      welcome: '欢迎您',
      visitorIp: '访客IP: ',
      fetchingIp: '获取中...',
      ipError: '无法获取IP地址',
      viewDetails: '查看详情',
      messageDefaultHeading: '消息',
      messageDefaultIcon: '消息图标',
      pinnedImage: '置顶图片',
      linkIcon: '链接图标',
      contributionTitle: 'GitHub 贡献图',
      loadingContributions: '加载贡献数据中...',
      sitesTitle: 'WebSite',
      projectsTitle: '项目集',
      skillsTitle: '技能栈',
      dataApi: '实时数据',
      dataSvg: '解析数据',
      dataGenerated: '智能生成',
      dataLoading: '数据加载中',
      totalContributions: '总贡献',
      activeDays: '活跃天数',
      maxContributions: '单日最高',
      activeRate: '活跃率',
      less: '少',
      more: '多',
      contributionsCount: '次贡献',
      months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
      weekdays: ['', '周一', '', '周三', '', '周五', ''],
      dateFormat: function (y, m, d) { return y + '年' + MESSAGES[currentLang].months[m - 1] + d + '日'; },
      socialEmail: '邮箱',
      socialLink: '链接',
      themeToDark: '切换到深色模式',
      themeToLight: '切换到浅色模式',
      languageLabel: '语言',
      languageMenu: '选择语言'
    },
    en: {
      welcome: 'Welcome',
      visitorIp: 'Visitor IP: ',
      fetchingIp: 'Loading...',
      ipError: 'Unable to get IP address',
      viewDetails: 'Learn more',
      messageDefaultHeading: 'News',
      messageDefaultIcon: 'Message icon',
      pinnedImage: 'Pinned image',
      linkIcon: 'Link icon',
      contributionTitle: 'GitHub Contributions',
      loadingContributions: 'Loading contribution data...',
      sitesTitle: 'WebSite',
      projectsTitle: 'Projects',
      skillsTitle: 'Tech Stack',
      dataApi: 'Live data',
      dataSvg: 'Parsed data',
      dataGenerated: 'Generated',
      dataLoading: 'Loading data',
      totalContributions: 'Total',
      activeDays: 'Active days',
      maxContributions: 'Best day',
      activeRate: 'Active rate',
      less: 'Less',
      more: 'More',
      contributionsCount: 'contributions',
      months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      weekdays: ['', 'Mon', '', 'Wed', '', 'Fri', ''],
      dateFormat: function (y, m, d) { return MESSAGES[currentLang].months[m - 1] + ' ' + d + ', ' + y; },
      socialEmail: 'Email',
      socialLink: 'Link',
      themeToDark: 'Switch to dark mode',
      themeToLight: 'Switch to light mode',
      languageLabel: 'Language',
      languageMenu: 'Select language'
    }
  };

  var listeners = [];
  var currentLang = 'zh-TW';
  var bannerLoading = false;
  var bannerReloadPending = false;

  function normalizeLang(raw) {
    if (!raw) return null;
    var lower = String(raw).toLowerCase();
    for (var i = 0; i < LANGUAGES.length; i++) {
      if (LANGUAGES[i].code.toLowerCase() === lower) return LANGUAGES[i].code;
    }
    if (lower.indexOf('tw') === 0 || lower.indexOf('hk') === 0 || lower.indexOf('mo') === 0 || lower.indexOf('hant') !== -1) return 'zh-TW';
    if (lower.indexOf('zh') === 0) return 'zh-CN';
    if (lower.indexOf('en') === 0) return 'en';
    return null;
  }

  function detectLang() {
    try {
      var saved = normalizeLang(localStorage.getItem(STORAGE_KEY));
      if (saved) return saved;
    } catch (e) {}
    try {
      var browser = normalizeLang(navigator.language || navigator.userLanguage);
      if (browser) return browser;
    } catch (e) {}
    return 'zh-TW';
  }

  function t(key) {
    var dict = MESSAGES[currentLang] || MESSAGES['zh-TW'];
    return dict[key] !== undefined ? dict[key] : key;
  }

  function getLang() {
    return currentLang;
  }

  function getLangInfo(code) {
    var target = normalizeLang(code) || currentLang;
    for (var i = 0; i < LANGUAGES.length; i++) {
      if (LANGUAGES[i].code === target) return LANGUAGES[i];
    }
    return LANGUAGES[0];
  }

  function applyStaticText() {
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      if (key) nodes[i].textContent = t(key);
    }
    var titled = document.querySelectorAll('[data-i18n-title]');
    for (var j = 0; j < titled.length; j++) {
      var titleKey = titled[j].getAttribute('data-i18n-title');
      if (titleKey) titled[j].title = t(titleKey);
    }
    var labelled = document.querySelectorAll('[data-i18n-label]');
    for (var k = 0; k < labelled.length; k++) {
      var labelKey = labelled[k].getAttribute('data-i18n-label');
      if (labelKey) labelled[k].setAttribute('aria-label', t(labelKey));
    }
    document.documentElement.lang = currentLang;
    updateLanguageButton();
  }

  function updateLanguageButton() {
    var shortEl = document.getElementById('language-short');
    if (shortEl) shortEl.textContent = getLangInfo(currentLang).short;
    var menu = document.getElementById('language-menu');
    if (menu) {
      var options = menu.querySelectorAll('[data-lang-option]');
      for (var i = 0; i < options.length; i++) {
        options[i].classList.toggle('active', options[i].getAttribute('data-lang-option') === currentLang);
      }
    }
  }

  // 移除先前由 banner.js 注入的横幅与样式，避免切换语言时重复叠加
  function clearBanner() {
    var banners = document.querySelectorAll('.kao-banner');
    for (var i = 0; i < banners.length; i++) banners[i].remove();

    var styles = document.head.querySelectorAll('style');
    for (var j = 0; j < styles.length; j++) {
      if (styles[j].textContent && styles[j].textContent.indexOf('.kao-banner') !== -1) {
        styles[j].remove();
      }
    }
  }

  // 按当前语言重新加载倒计时横幅（banner.js 通过 ?lang= 参数切换语言）
  function loadBanner() {
    if (bannerLoading) {
      bannerReloadPending = true;
      return;
    }
    bannerLoading = true;
    bannerReloadPending = false;
    clearBanner();

    var info = getLangInfo(currentLang);
    var script = document.createElement('script');
    script.src = BANNER_SRC + '?lang=' + encodeURIComponent(info.banner);
    script.async = true;
    script.onload = finishBannerLoad;
    script.onerror = function () {
      console.warn('Banner script failed to load');
      finishBannerLoad();
    };
    document.body.appendChild(script);
  }

  function finishBannerLoad() {
    bannerLoading = false;
    if (bannerReloadPending) loadBanner();
  }

  function onChange(callback) {
    if (typeof callback === 'function') listeners.push(callback);
  }

  function setLang(code, options) {
    var next = normalizeLang(code);
    if (!next) return currentLang;

    var changed = next !== currentLang;
    currentLang = next;
    try { localStorage.setItem(STORAGE_KEY, currentLang); } catch (e) {}

    applyStaticText();
    if (changed || (options && options.reloadBanner)) {
      loadBanner();
    }
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](currentLang); } catch (e) { console.error(e); }
    }
    return currentLang;
  }

  function init() {
    currentLang = detectLang();
    applyStaticText();

    var toggle = document.getElementById('language-toggle');
    var menu = document.getElementById('language-menu');
    if (toggle && menu) {
      toggle.addEventListener('click', function (e) {
        e.stopPropagation();
        menu.hidden = !menu.hidden;
      });
      var options = menu.querySelectorAll('[data-lang-option]');
      for (var i = 0; i < options.length; i++) {
        options[i].addEventListener('click', function (e) {
          e.stopPropagation();
          var code = this.getAttribute('data-lang-option');
          menu.hidden = true;
          setLang(code);
        });
      }
      document.addEventListener('click', function (e) {
        if (!menu.hidden && !menu.contains(e.target) && !toggle.contains(e.target)) {
          menu.hidden = true;
        }
      });
    }

    // 页面已加载静态横幅脚本，这里按当前语言重载一次以保证横幅语言一致
    loadBanner();
  }

  global.I18N = {
    LANGUAGES: LANGUAGES,
    t: t,
    getLang: getLang,
    getLangInfo: getLangInfo,
    setLang: setLang,
    onChange: onChange,
    loadBanner: loadBanner,
    init: init
  };
})(window);
