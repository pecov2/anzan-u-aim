/*
 * AdSense(他のU-AIMサイトと同じ自動広告)
 * - 本番(anzan.u-aim.com)でだけ読み込みます。
 * - 練習中は画面いっぱいの練習画面が広告の上に重なります。
 *   画面の端に貼りつく広告(アンカー)と全画面の広告(モバイル全画面)は、
 *   AdSense の管理画面でこのサイトだけオフにしてください。
 */
(function () {
  'use strict';
  var CLIENT = 'ca-pub-8050823753741478';
  if (location.hostname !== 'anzan.u-aim.com') return;
  var s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + CLIENT;
  document.head.appendChild(s);
})();
