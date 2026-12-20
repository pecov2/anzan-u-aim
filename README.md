# U-AIM ANZAN (anzan.u-aim.com)

フラッシュ暗算の無料練習サイト。静的ページだけで動きます(GitHub Pages、ビルドなしで公開可)。

- `js/` 練習アプリ(levels.js = 40段階の表、gen.js = 問題、engine.js = 表示と時間、app.js = 画面、store.js = 記録、sound.js = 音)
- `css/style.css` 見た目
- `tools/build.py` HTMLを作る: `python3 -I tools/build.py`
  (index.html, levels/, kyu/N/, dan/N/, kentei/, blog/, about/, sitemap.xml, 404.html を書き出す)
- css/js を変えたら build.py の `V` を上げてから build する(キャッシュ対策)。
- 級の数字は日本フラッシュ暗算検定協会が公開している表(2026-12-20 確認)。
- 記録はブラウザの localStorage (`uaim.anzan.v1`) だけ。
- `ads.js` は anzan.u-aim.com のときだけ AdSense を読む。
