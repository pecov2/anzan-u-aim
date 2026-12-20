#!/usr/bin/env python3
"""U-AIM ANZAN の静的ページを作る。  python3 -I tools/build.py
index.html / levels / kyu,dan の各ページ / kentei / blog / about / sitemap.xml を書き出す。
"""
import json, os, re, html, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = 'https://anzan.u-aim.com'
NAME = 'U-AIM ANZAN'
V = '2'  # css/js のキャッシュ番号
TODAY = '2026-12-20'

# ---- 級の表(js/levels.js と同じ数字) ----
RAW = []
src = (ROOT / 'js/levels.js').read_text(encoding='utf-8')
for m in re.finditer(r"\['(\w+)', '([^']+)', (\d), (\d+), ([\d.]+)(?:, '(\w+)')?\]", src):
    RAW.append(dict(id=m[1], name=m[2], d=int(m[3]), n=int(m[4]), t=float(m[5]), kind=m[6] or 'normal'))
assert len(RAW) == 40, len(RAW)
for i, l in enumerate(RAW):
    l['i'] = i
    l['slug'] = ('kyu/' if l['id'][0] == 'k' else 'dan/') + l['id'][1:]
    l['per'] = l['t'] / l['n']

def fs(s):
    r = round(s, 2)
    return (str(int(r)) if r == int(r) else str(r)) + '秒'

def cond(l):
    return f"{l['d']}桁 {l['n']}口 {fs(l['t'])}"

def per_txt(l):
    p = l['per']
    return f"{p:.2f}" if p < 1 else f"{p:.1f}"

e = html.escape

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@600;700;800&family=Zen+Kaku+Gothic+New:wght@500;700;900&display=swap">'

MARK = '<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="17" width="36" height="5" rx="2" fill="currentColor"/><path d="M6 10 L20 2 L34 10 L20 18 Z" fill="#d4432c"/><path d="M6 30 L20 22 L34 30 L20 38 Z" fill="currentColor" opacity=".35"/><line x1="20" y1="0" x2="20" y2="40" stroke="currentColor" stroke-width="2" opacity=".4"/></svg>'

def header():
    return f'''<a class="skip" href="#main">本文へ移動</a>
<header class="top">
  <a class="brand" href="/" aria-label="{NAME} トップ">{MARK}<span><b>U-AIM <em>ANZAN</em></b><small>フラッシュ暗算の無料練習</small></span></a>
  <nav class="nav" aria-label="メニュー">
    <a href="/#levels">級で練習</a>
    <a href="/#free">自由設定</a>
    <a href="/#records" class="keep">記録</a>
    <a href="/soroban/" class="keep">そろばん</a>
    <a href="/levels/">級の一覧</a>
    <a href="/blog/" class="keep">記事</a>
    <a href="/#settings">設定</a>
    <a href="https://u-aim.com/" class="ext">U-AIM ↗</a>
  </nav>
</header>'''

FOOTER = f'''<footer><div class="wrap">
<nav aria-label="サイト内"><a href="/">練習</a><a href="/soroban/">そろばん</a><a href="/levels/">級の一覧</a><a href="/kentei/">検定のちがい</a><a href="/blog/">記事</a><a href="/about/">このサイトについて</a><a href="https://u-aim.com/">U-AIM</a></nav>
<p>{NAME} は個人が作っている非公式の練習サイトです。検定を行う団体とは関係ありません。級の条件は各団体が公開している数字をもとにしています。</p>
<p>© 2026 U-AIM</p>
</div></footer>'''

def page(path, title, desc, body, jsonld=(), og_title=None, body_attr='', extra_js=''):
    url = SITE + '/' + path
    ld = ''.join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False, separators=(",", ":"))}</script>\n' for x in jsonld)
    doc = f'''<!DOCTYPE html>
<html lang="ja" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta name="theme-color" content="#f4f1e9">
<meta property="og:type" content="{'website' if path == '' else 'article'}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{e(og_title or title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/og.png?v={V}">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
{FONTS}
<link rel="stylesheet" href="/css/style.css?v={V}">
<script>document.documentElement.classList.add('js');try{{var s=JSON.parse(localStorage.getItem('uaim.anzan.settings.v1')||'{{}}');var t=s.theme||'auto';if(t==='auto')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}}catch(e){{}}</script>
<script src="/ads.js?v={V}" async></script>
{ld}</head>
<body{body_attr}>
{header()}
<main id="main">
{body}
</main>
{FOOTER}
<script type="module" src="/js/app.js?v={V}"></script>{extra_js}
</body>
</html>
'''
    out = ROOT / path / 'index.html' if path else ROOT / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(doc, encoding='utf-8')
    PAGES.append(path)

PAGES = []

def crumbs(items):
    lst = [{"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + '/' + p} for i, (n, p) in enumerate(items)]
    htm = '<p class="crumbs">' + ' › '.join(f'<a href="/{p}">{e(n)}</a>' if i < len(items) - 1 else e(n) for i, (n, p) in enumerate(items)) + '</p>'
    return htm, {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": lst}

def faq_ld(qas):
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub('<[^>]+>', '', a)}} for q, a in qas]}

def faq_html(qas):
    return '<div class="faq">' + ''.join(f'<details><summary>{e(q)}</summary><p>{a}</p></details>' for q, a in qas) + '</div>'

SOURCES = '''<ul class="note">
<li><a href="https://www.flash-anzan.jp/school/" rel="noopener">日本フラッシュ暗算検定協会「検定試験について」</a>(級・段ごとの桁数・口数・秒数)</li>
<li><a href="https://kentei.soroban-soft.com/about_test.cgi" rel="noopener">フラッシュ暗算ネット検定「検定について」</a>(問題数と合格の基準)</li>
<li><a href="https://www.shuzan.jp/kentei/flash/" rel="noopener">日本珠算連盟「フラッシュ暗算検定」</a></li>
<li><a href="https://www.soroban.or.jp/exam/flash/" rel="noopener">全国珠算教育連盟「フラッシュ暗算検定試験」</a></li>
</ul>'''

# =================== トップ ===================
def build_index():
    qas = [
        ('お金や登録は必要ですか?', 'いりません。すべて無料で、登録もログインもありません。記録はお使いのブラウザの中にだけ保存され、どこにも送られません。'),
        ('検定と同じ条件で練習できますか?', '20級から二十段までの40段階を、日本フラッシュ暗算検定協会が公開している桁数・口数・秒数のとおりに出します。「検定本番」では10問続けて出し、7問以上の正解で合格、5〜6問で準合格と表示します。15題・10題で合格の形式にも切り替えられます。'),
        ('スマホやタブレットでも使えますか?', '使えます。答えは画面のテンキーで入れます。パソコンでは数字キーとEnterで入力できます。'),
        ('教室のテレビやプロジェクターに映して使えますか?', '設定の「教室モード」をオンにすると、入力欄を出さずに数字を最大まで大きく出します。先生がEnterを押すと答えと出た数字が表示されます。'),
        ('どこで間違えたか分かりますか?', '答え合わせのあと、出た数字を全部並べて見せます。あなたの答えと正しい答えの差から「何番目を足し忘れたかもしれない」「何番目を2回足したかもしれない」といった目安も出します。'),
        ('そろばんも使えますか?', '使えます。<a href="/soroban/">そろばんのページ</a>では、玉をタップして自由に計算したり、数を置く練習や見取り算ができます。フラッシュ暗算の練習中も、画面上の「そろばん」ボタンで小さなそろばんを出し、その数で答えられます。'),
        ('表示の秒数は正確ですか?', '画面の書き換えのたびに時間を測り、設定の秒数に合わせて数字を切り替えます。答え合わせの画面に、実際にかかった秒数も出します。端末が重くて遅れたときはそのことも表示します。'),
    ]
    ld = [
        {"@context": "https://schema.org", "@type": "WebSite", "name": NAME, "alternateName": ["anzan.u-aim.com", "U-AIM 暗算"], "url": SITE + '/'},
        {"@context": "https://schema.org", "@type": "WebApplication", "name": f"{NAME} フラッシュ暗算の無料練習", "url": SITE + '/', "applicationCategory": "EducationalApplication", "operatingSystem": "Web", "inLanguage": "ja", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "JPY"}, "description": "20級〜二十段の40段階を検定の条件どおりに練習できるフラッシュ暗算サイト。自由設定、検定本番、記録グラフ、見逃しの振り返り、教室モード。登録なし・無料。"},
        faq_ld(qas),
    ]
    feats = [
        ('01', '検定どおりの40段階', '20級から二十段まで。桁数・口数・秒数は公開されている検定の表と同じです。'),
        ('02', 'どこで落としたか分かる', '答え合わせで出た数字を全部並べ、足し忘れや2回足しの目安を出します。'),
        ('03', '記録がグラフに残る', '日ごとの練習量と正答率をグラフに。合格した級は一覧で色がつきます。'),
        ('04', '自由に設定', '1〜5桁、2〜30口、0.5〜60秒。引き算ありや0なしも選べます。'),
        ('05', '教室の大画面に', '教室モードは入力欄なしで数字を最大に。答えは先生がEnterで出します。'),
        ('06', '画面のそろばん', '玉をタップして使えるそろばんつき。練習中にも出せて、見取り算や数を置く練習もできます。'),
    ]
    posts = BLOG
    body = f'''
<section class="hero"><div class="wrap">
  <div>
    <p class="kicker">FLASH ANZAN · FREE</p>
    <h1>フラッシュ暗算を、<br><span class="hl">検定と同じ速さ</span>で。</h1>
    <p class="sub">20級から二十段まで、級の条件どおりに数字を出します。登録なし・無料。どこで落としたかの振り返りと、毎日の記録グラフつき。</p>
    <div class="hero-actions" id="hero-actions"><a class="btn primary huge" href="#levels">級をえらんで練習</a></div>
    <div class="hero-stats" id="hero-stats"></div>
  </div>
  <div class="demo" aria-hidden="true"><div class="demo-rod"><i></i><i></i><i></i></div><div class="num" id="demo-num">7</div><span class="demo-cap" id="demo-sum">FLASH</span></div>
</div></section>

<section id="levels" class="reveal"><div class="wrap">
  <div class="sec-h"><h2><span class="en">LEVELS</span>級をえらぶ</h2><p class="lead">緑の点は検定本番で合格した級、白い丸は練習したことがある級です。</p></div>
  <div class="lv-layout">
    <div id="levels-grid"></div>
    <aside class="card lv-detail" id="lv-detail" aria-live="polite"></aside>
  </div>
</div></section>

<section id="free" class="reveal"><div class="wrap">
  <div class="sec-h"><h2><span class="en">CUSTOM</span>自由設定</h2><p class="lead">桁数・口数・秒数を自分で決めて練習します。</p></div>
  <div class="card form" id="free-form"></div>
</div></section>

<section id="records" class="reveal"><div class="wrap">
  <div class="sec-h"><h2><span class="en">RECORDS</span>記録</h2><p class="lead">このブラウザの中にだけ保存しています。別の端末に移すときは「書き出す」「読み込む」を使ってください。</p></div>
  <div class="card" style="padding:22px" id="records-box"></div>
</div></section>

<section id="settings" class="reveal"><div class="wrap">
  <div class="sec-h"><h2><span class="en">SETTINGS</span>設定</h2></div>
  <div class="card form" id="settings-form"></div>
</div></section>

<section class="reveal"><div class="wrap">
  <div class="card" style="padding:24px;display:flex;gap:20px;align-items:center;flex-wrap:wrap;justify-content:space-between">
    <div><h2 style="font-size:clamp(22px,3vw,28px)"><span class="en">SOROBAN</span>画面のそろばん</h2><p class="lead" style="margin-top:8px">玉をタップして動かせるそろばんです。数を置く練習と見取り算もできます。</p></div>
    <div class="row" style="margin:0"><a class="btn primary big" href="/soroban/">そろばんを使う</a><a class="btn big" href="/soroban/#mitori">見取り算</a></div>
  </div>
</div></section>

<section class="reveal"><div class="wrap">
  <div class="sec-h"><h2><span class="en">FEATURES</span>このサイトでできること</h2></div>
  <div class="feats">{''.join(f'<div class="card"><span class="ic">{n}</span><h3>{e(h)}</h3><p>{e(p)}</p></div>' for n, h, p in feats)}</div>
</div></section>

<section class="reveal"><div class="wrap prose">
  <h2><span class="en">HOW TO</span>フラッシュ暗算の練習のしかた</h2>
  <p>フラッシュ暗算は、画面に次々と出る数字を頭の中で足していき、最後に合計を答える練習です。そろばんの珠を思い浮かべて計算する「珠算式暗算」の練習として、そろばん教室で広く使われています。</p>
  <ol>
    <li>上の一覧から級をえらび、「練習する」を押します。迷ったら一番下の20級か、今の級の1つ下から始めてください。</li>
    <li>赤い点が出たあとに数字が出ます。全部足して、最後に答えを入れます。</li>
    <li>まちがえたら、出た数字の並びと「足し忘れ」「2回足し」の目安を見て、もう一度同じ問題をやってみましょう。</li>
    <li>正解が続くようになったら「検定本番」で10問に挑戦します。7問以上で合格です。</li>
  </ol>
  <p>級ごとの条件は<a href="/levels/">級の一覧</a>に、検定を行う団体ごとのちがいは<a href="/kentei/">検定のちがい</a>にまとめています。</p>
</div></section>

<section class="reveal"><div class="wrap">
  <div class="sec-h"><h2><span class="en">ARTICLES</span>記事</h2><p class="lead"><a href="/blog/">すべての記事</a></p></div>
  <ul class="posts">{''.join(f'<li class="card"><a href="/blog/{p["slug"]}/"><b>{e(p["title"])}</b><span>{e(p["desc"])}</span></a></li>' for p in posts)}</ul>
</div></section>

<section class="reveal"><div class="wrap prose">
  <h2><span class="en">FAQ</span>よくある質問</h2>
  {faq_html(qas)}
</div></section>
'''
    page('', 'フラッシュ暗算の無料練習|20級〜二十段を検定の条件どおりに | U-AIM ANZAN',
         'フラッシュ暗算を無料・登録なしで練習。20級〜二十段の40段階を検定の桁数・口数・秒数どおりに出題。自由設定、10問の検定本番、記録グラフ、足し忘れの振り返り、教室の大画面モード。',
         body, ld, og_title='フラッシュ暗算の無料練習|U-AIM ANZAN')

# =================== 級のページ ===================
def phase_tips(l):
    i, d, n, per = l['i'], l['d'], l['n'], l['per']
    t = []
    if l['id'] in ('k20', 'k19', 'k18'):
        t.append('この級は、数字のかわりにそろばんの玉の絵で出すこともできます(設定の「そろばんの玉で表示」)。玉の形を見て、頭の中のそろばんで同じように動かしてみてください。')
        t.append('最初は声に出さず、指を小さく動かしながら足してもかまいません。慣れてきたら指を止め、頭の中だけで玉を動かします。')
    elif d == 1 and l['kind'] == 'normal':
        t.append(f'1桁が{n}口続きます。合計は2桁になるので、頭の中のそろばんで十の位に玉を上げる動きを止めないことが大切です。')
        if n >= 12:
            t.append(f'{n}口は長いので、途中で数を忘れても最後まで足し続けましょう。答え合わせで、どのあたりで落としたかが分かります。')
    elif l['kind'] == 'tens':
        t.append('出るのは 10, 20, …, 90 のような「十の位だけの数」です。一の位はいつも0なので、十の位の玉だけを動かす練習になります。')
    elif l['kind'] == 'rep':
        t.append('出るのは 11, 22, …, 99 のような同じ数字が2つ並ぶ数です。十の位と一の位の玉を同時に同じだけ動かす練習になります。')
    elif d == 2 and i <= 19:
        t.append('2桁の数は、十の位と一の位を一度に動かすつもりで見ます。十の位から先に動かすと、遅れにくくなります。')
        if n <= 4:
            t.append(f'口数は{n}口と少なめです。1口ずつしっかり見る時間があるので、ここで正確さを固めておくと先の級が楽になります。')
        else:
            t.append(f'{n}口になると合計が3桁になります。百の位への繰り上がりで玉を見失わないように練習しましょう。')
    elif l['id'] == 'd1':
        t.append('初段は1級と同じ2桁15口で、時間だけが13秒から10秒に縮みます。1級で正解が安定してから挑戦するのがおすすめです。')
    elif d == 3 and n < 15:
        t.append(f'3桁の数が{n}口出ます。百の位・十の位・一の位をひとかたまりで見て、玉を一度に動かすイメージで練習します。')
    elif d == 3 and l['t'] >= 3:
        t.append('3桁15口の段からは、口数はそのままで時間だけが短くなっていきます。前の段で正解が続くようになってから進みましょう。')
    else:
        t.append(f'1口あたり約{per_txt(l)}秒です。一般的な60Hzの画面では、1つの数字が出ている時間はおよそ{round(show_frames(l))}コマ分しかありません。')
        t.append('この速さでは、パソコンやスマホが重いと表示が遅れることがあります。答え合わせに出る「表示にかかった時間」が設定とずれていないか確かめてください。')
    if per < 0.5 and not (d == 3 and l['t'] < 3):
        t.append(f'1口あたり約{per_txt(l)}秒です。目で数字を読むというより、形を写真のように取り込む感覚に近くなります。')
    return t

def build_levels():
    for l in RAW:
        i = l['i']
        prv = RAW[i - 1] if i > 0 else None
        nxt = RAW[i + 1] if i < 39 else None
        rows = [x for x in (prv, l, nxt) if x]
        diff = ''
        if prv:
            parts = []
            if l['d'] != prv['d']: parts.append(f"桁数が{prv['d']}桁から{l['d']}桁に増え")
            if l['n'] != prv['n']: parts.append(f"口数が{prv['n']}口から{l['n']}口に{'増え' if l['n'] > prv['n'] else '減り'}")
            if l['t'] != prv['t']: parts.append(f"時間が{fs(prv['t'])}から{fs(l['t'])}に{'延び' if l['t'] > prv['t'] else '縮み'}")
            if parts:
                diff = f"<p>1つ前の{e(prv['name'])}にくらべて、" + '、'.join(parts) + f"ます。1口あたりの時間は約{per_txt(prv)}秒から約{per_txt(l)}秒になります。</p>"
            else:
                diff = f"<p>1つ前の{e(prv['name'])}と同じ条件です。検定では級ごとに受けるので、この級でも同じように合格を目指します。</p>"
        kindtxt = {'tens': '(10, 20 … 90 の数)', 'rep': '(11, 22 … 99 の数)'}.get(l['kind'], '')
        qas = [
            (f"フラッシュ暗算{l['name']}の条件は?", f"{l['d']}桁の数が{l['n']}口、全部で{fs(l['t'])}のあいだに出ます{kindtxt}。1口あたり約{per_txt(l)}秒です。日本フラッシュ暗算検定協会が公開している表の数字です。"),
            (f"{l['name']}の合格の目安は?", '日本フラッシュ暗算検定協会の検定は1回10問で、7問以上の正解で合格、5〜6問で準合格です。このサイトの「検定本番」も同じ数え方で判定します(検定の合格とは別の、練習の記録です)。'),
        ]
        hc, bl = crumbs([('トップ', ''), ('級の一覧', 'levels/'), (l['name'], l['slug'] + '/')])
        tips = ''.join(f'<li>{e(x)}</li>' for x in phase_tips(l))
        table = '<table class="tbl"><thead><tr><th>級・段</th><th>桁数</th><th>口数</th><th>秒数</th><th>1口あたり</th></tr></thead><tbody>' + ''.join(
            f'<tr class="{"here" if x is l else ""}"><th>{"<a href=/" + x["slug"] + "/>" + e(x["name"]) + "</a>" if x is not l else e(x["name"])}</th><td>{x["d"]}</td><td>{x["n"]}</td><td>{fs(x["t"])}</td><td>約{per_txt(x)}秒</td></tr>' for x in rows) + '</tbody></table>'
        pager = '<nav class="pager" aria-label="前後の級">' + (f'<a class="btn" href="/{prv["slug"]}/">← {e(prv["name"])}</a>' if prv else '<span></span>') + (f'<a class="btn" href="/{nxt["slug"]}/">{e(nxt["name"])} →</a>' if nxt else '') + '</nav>'
        body = f'''<div class="wrap prose">
{hc}
<h1 style="font-size:clamp(28px,4.6vw,44px);margin:14px 0 8px">フラッシュ暗算 {e(l['name'])}の練習</h1>
<p class="lead">{e(cond(l))}{e(kindtxt)}。{e(l['name'])}は{l['d']}桁の数が{l['n']}回、全部で{fs(l['t'])}のあいだに出ます。1口あたりおよそ{per_txt(l)}秒です。</p>
<div class="card launch" data-launch="{l['id']}"><p>読み込み中…</p></div>
<h2>{e(l['name'])}の条件</h2>
{table}
{diff}
<h2>練習のコツ</h2>
<ul>{tips}</ul>
<h2>合格の目安</h2>
<p>日本フラッシュ暗算検定協会の検定は1回10問で、7問以上の正解で合格、5〜6問で準合格です。上の「検定本番」を押すと、同じ数え方で10問続けて出します。設定で「15題・10題で合格」の形式にも変えられます。</p>
<h2>よくある質問</h2>
{faq_html(qas)}
{pager}
<p class="note">数字は日本フラッシュ暗算検定協会が公開している表(2026年12月20日に確認)によります。実際の検定の内容は受ける団体や教室に確かめてください。</p>
</div>'''
        page(l['slug'] + '/', f"フラッシュ暗算 {l['name']}の練習({l['d']}桁{l['n']}口{fs(l['t'])})| U-AIM ANZAN",
             f"フラッシュ暗算{l['name']}({cond(l)}、1口あたり約{per_txt(l)}秒)を検定と同じ条件で無料練習。10問の検定本番、足し忘れの振り返り、記録グラフつき。",
             body, [bl, faq_ld(qas)])

    # 一覧
    hc, bl = crumbs([('トップ', ''), ('級の一覧', 'levels/')])
    groups = [('初級', 0, 10), ('中級', 10, 20), ('上級', 20, 30), ('超上級', 30, 40)]
    tables = ''
    for g, a, b in groups:
        tables += f'<h2>{g}({RAW[a]["name"]}〜{RAW[b-1]["name"]})</h2><table class="tbl"><thead><tr><th>級・段</th><th>桁数</th><th>口数</th><th>秒数</th><th>1口あたり</th></tr></thead><tbody>'
        tables += ''.join(f'<tr><th><a href="/{x["slug"]}/">{e(x["name"])}</a></th><td>{x["d"]}</td><td>{x["n"]}</td><td>{fs(x["t"])}</td><td>約{per_txt(x)}秒</td></tr>' for x in RAW[a:b]) + '</tbody></table>'
    body = f'''<div class="wrap prose">{hc}
<h1 style="font-size:clamp(28px,4.6vw,44px);margin:14px 0 8px">フラッシュ暗算 級・段の一覧</h1>
<p class="lead">20級から二十段まで、40段階の桁数・口数・秒数です。級の名前を押すと、その級の練習ページに移ります。</p>
<p>数字は日本フラッシュ暗算検定協会が公開している表によります。11級・12級は2桁ですが、出る数が限られています(12級は10, 20 … 90、11級は11, 22 … 99)。団体ごとのちがいは<a href="/kentei/">検定のちがい</a>にまとめました。</p>
{tables}
<h2>出典</h2>{SOURCES}
</div>'''
    page('levels/', 'フラッシュ暗算の級・段の一覧|20級〜二十段の桁数・口数・秒数 | U-AIM ANZAN',
         'フラッシュ暗算の20級から二十段まで40段階の桁数・口数・秒数と1口あたりの時間を一覧に。各級の練習ページから、そのまま検定と同じ条件で練習できます。', body, [bl])

# =================== 検定のちがい ===================
def build_kentei():
    hc, bl = crumbs([('トップ', ''), ('検定のちがい', 'kentei/')])
    body = f'''<div class="wrap prose">{hc}
<h1 style="font-size:clamp(28px,4.6vw,44px);margin:14px 0 8px">フラッシュ暗算の検定のちがい</h1>
<p class="lead">フラッシュ暗算の検定は、いくつかの団体が行っています。公開されている情報をもとに、級の範囲・問題数・合格の基準をまとめました(2026年12月20日に確認)。</p>
<table class="tbl"><thead><tr><th>団体</th><th>級・段の範囲</th><th>問題数</th><th>合格の基準</th></tr></thead><tbody>
<tr><th>日本フラッシュ暗算検定協会</th><td>20級〜二十段</td><td>10問</td><td>7問以上で合格、5〜6問で準合格</td></tr>
<tr><th>日本珠算連盟</th><td colspan="3">2026年4月1日から、日本フラッシュ暗算検定協会と連携して行うと案内しています</td></tr>
<tr><th>全国珠算教育連盟</th><td>20級〜十段</td><td>15題</td><td>1題10点で100点以上(10題以上)</td></tr>
</tbody></table>
<h2>このサイトの級の条件</h2>
<p>このサイトの40段階は、日本フラッシュ暗算検定協会が級・段ごとに公開している桁数・口数・秒数と同じです。日本珠算連盟もこの協会と連携しているため、この表に合わせて練習すると多くの方の検定対策になります。</p>
<p>全国珠算教育連盟の検定は、級・段ごとの桁数・口数・秒数が公開ページには見当たりませんでした。設定で検定本番を「15題・10題で合格」に切り替えると、採点の数え方だけ合わせられます。秒数は通っている教室の条件にあわせて、<a href="/#free">自由設定</a>で調整してください。</p>
<h2>大事なこと</h2>
<ul>
<li>このサイトは非公式の練習サイトで、どの団体とも関係ありません。ここでの「合格」は練習の記録で、検定の合格ではありません。</li>
<li>検定の申し込みや実際の条件は、通っている教室や各団体に確かめてください。</li>
</ul>
<h2>出典</h2>{SOURCES}
</div>'''
    page('kentei/', 'フラッシュ暗算の検定のちがい|協会・日本珠算連盟・全珠連の問題数と合格基準 | U-AIM ANZAN',
         'フラッシュ暗算の検定を行う日本フラッシュ暗算検定協会・日本珠算連盟・全国珠算教育連盟について、級の範囲、問題数、合格の基準を公式ページをもとにまとめました。', body, [bl])

# =================== 記事 ===================
def show_frames(x):
    slot = x['per'] * 1000
    show = slot * 0.8 if slot >= 250 else max(slot - 34, slot * 0.6)
    return show / 1000 * 60

def speed_table():
    rows = ''.join(f'<tr><th><a href="/{x["slug"]}/">{e(x["name"])}</a></th><td>{x["d"]}桁{x["n"]}口</td><td>{fs(x["t"])}</td><td>約{per_txt(x)}秒</td><td>約{show_frames(x):.0f}コマ</td></tr>' for x in RAW)
    return f'<table class="tbl"><thead><tr><th>級・段</th><th>桁と口</th><th>全体</th><th>1口あたり</th><th>表示(60Hz)</th></tr></thead><tbody>{rows}</tbody></table>'

BLOG = [
 dict(slug='kotsu', date='2026-12-20', title='フラッシュ暗算のコツ|級の段階ごとに変わる練習のポイント',
      desc='1桁・2桁・3桁・超高速の4つの段階で、つまずきやすいところと練習のしかたをまとめました。',
      body=lambda: '''<p>フラッシュ暗算は、級が上がるにつれて「桁数」「口数」「秒数」のどれかが厳しくなっていきます。どこが厳しくなるかで、練習のしかたも少しずつ変わります。この記事では、<a href="/levels/">級の一覧</a>を4つの段階に分けて、それぞれのポイントをまとめます。</p>
<h2>1桁の段階(20級〜13級)</h2>
<p>1桁の数が3口から20口まで増えていきます。20級〜18級では、数字のかわりにそろばんの玉の絵で出すこともできます。玉の形を見て、頭の中のそろばんで同じように動かす練習から始めましょう。</p>
<p>口数が増えると合計が2桁になります。十の位に玉を上げる動きのところで止まりやすいので、ゆっくりの<a href="/#free">自由設定</a>(たとえば1桁5口10秒)で、繰り上がりの多い問題に慣れておくと安心です。</p>
<h2>2桁の段階(12級〜初段)</h2>
<p>12級は10, 20 … 90、11級は11, 22 … 99 と、出る数が限られています。十の位だけ、または十の位と一の位を同じだけ動かす練習で、2桁に慣れるための段です。</p>
<p>10級からは自由な2桁の数になり、口数が2口から15口へ増えていきます。十の位と一の位をひとかたまりで見て、一度に玉を動かすイメージを作りましょう。1級と初段は同じ2桁15口で、時間だけが13秒から10秒に縮みます。</p>
<h2>3桁の段階(二段〜十段)</h2>
<p>二段で3桁になります。口数は4口から始まり、七段で15口に届きます。そこから先は口数はそのままで、時間が8秒、6秒、4.5秒、3秒と縮んでいきます。</p>
<p>この段階では、桁数より「見た瞬間に3つの位を一度に動かせるか」が大事です。1口ずつ確実に入る速さまで秒数を延ばし、正解が続いたら少しずつ縮めるのが近道です。</p>
<h2>超高速の段階(十一段〜二十段)</h2>
<p>3桁15口を2.8秒から1.5秒で足します。二十段では1口あたり0.1秒、一般的な60Hzの画面で数字が出ているのは数コマ分です。この速さでは端末が重いと表示が遅れることがあるので、答え合わせに出る「表示にかかった時間」も見てください。</p>
<h2>どの段階でも効く3つの習慣</h2>
<ul>
<li><b>まちがえた問題をもう一度やる</b>: 答え合わせの「同じ問題をもう一度」で、同じ数字の並びを繰り返せます。</li>
<li><b>どこで落としたかを見る</b>: 足し忘れや2回足しの目安が出ます。後半で落とすことが多いなら口数、前半なら速さに慣れていないことが多いです。</li>
<li><b>短くても毎日</b>: <a href="/#records">記録</a>のグラフで、練習した日と正答率の変化が見られます。</li>
</ul>'''),
 dict(slug='hayasa', date='2026-12-20', title='フラッシュ暗算の速さ早見表|級・段ごとに1口あたり何秒?',
      desc='20級〜二十段の40段階について、1口あたりの秒数と、60Hzの画面で数字が出ているコマ数を一覧にしました。',
      body=lambda: '''<p>フラッシュ暗算の級の条件は「全体の秒数」で決まっています。同じ秒数でも口数がちがえば、1つの数字を見られる時間は変わります。下の表は、全体の秒数を口数で割った「1口あたりの時間」です。</p>
<p>右の列は、一般的な60Hz(1秒に60回書き換わる)画面で、このサイトが数字を出しているおよそのコマ数です。このサイトでは、同じ数字が続いても見分けられるように、1口の時間の約8割(速い級では最後の2コマを空白)だけ数字を出しています。</p>
''' + speed_table() + '''
<h2>表から分かること</h2>
<ul>
<li>10級(2桁2口4秒)は1口あたり2秒あり、20級(1桁3口5秒)より1口の時間は長めです。2桁に慣れるための段です。</li>
<li>七段から十段は3桁15口のまま、1口あたり約0.53秒から0.2秒へ縮みます。</li>
<li>二十段の1口あたり0.1秒は、60Hzの画面で6コマです。数字が出ているのはそのうち4コマほどです。</li>
</ul>
<p>数字は日本フラッシュ暗算検定協会が公開している表によります(<a href="/kentei/">検定のちがい</a>)。自分の目標の級の速さに体を慣らしたいときは、<a href="/#free">自由設定</a>で同じ1口あたりの時間のまま、口数を少なくして練習するのもおすすめです。</p>'''),
 dict(slug='mainichi', date='2026-12-20', title='家で毎日続けるフラッシュ暗算 10分の練習メニュー',
      desc='準備運動・今の級・検定本番の3つに分けた、家で続けやすい10分の練習の組み立て方です。',
      body=lambda: '''<p>家での練習は、長くやるより毎日少しずつのほうが続けやすいものです。このサイトの機能を使った、10分ほどで終わるメニューの例を紹介します。</p>
<h2>1. 準備運動(2分)</h2>
<p>今の級より2つ下の級を「練習する」で3〜4問。正解できる速さで頭を温めます。迷ったら<a href="/levels/">級の一覧</a>で今の級の2つ前を選んでください。</p>
<h2>2. 今の級(5分)</h2>
<p>今の級を練習します。まちがえたら、答え合わせに出る数字の並びを見てから「同じ問題をもう一度」を押します。同じ並びでもう一度正解できると、どこでつまずいたかがはっきりします。</p>
<p>何度やってもまちがえるときは、<a href="/#free">自由設定</a>で同じ桁数・口数のまま秒数を1〜2秒延ばしてみましょう。</p>
<h2>3. 検定本番(3分)</h2>
<p>週に何回かは「検定本番」で10問続けて解きます。7問以上で合格、5〜6問で準合格と出ます。合格した級は<a href="/#records">記録</a>の一覧に色がつきます。</p>
<h2>続けるための工夫</h2>
<ul>
<li>記録の「日連続」を見て、1日1問でも続けると、練習した日がグラフに残ります。</li>
<li>答えを声で読み上げる設定にすると、画面を見ていない家族にも答えが伝わります。</li>
<li>記録はこの端末のブラウザにだけ残ります。端末を変えるときは「記録を書き出す」で保存しておいてください。</li>
</ul>'''),
 dict(slug='kyoshitsu', date='2026-12-20', title='教室のテレビ・プロジェクターでフラッシュ暗算を出す方法',
      desc='教室モードを使って、大きな画面に数字を出し、先生の操作で答えを表示する手順です。',
      body=lambda: '''<p>そろばん教室や学校で、テレビやプロジェクターに映してみんなで練習するときは「教室モード」が便利です。入力欄を出さずに数字を画面いっぱいに出し、答えは先生の操作で表示します。</p>
<h2>準備</h2>
<ol>
<li>パソコンをテレビやプロジェクターにつなぎ、このサイトを開きます。</li>
<li>トップの<a href="/#settings">設定</a>で「教室モード」をオンにします。必要なら「練習を全画面で始める」もオンにします。</li>
<li>音を使う場合は「音を出す」と「数字ごとにピッと鳴らす」をオンにします。答えを声で読み上げることもできます。</li>
</ol>
<h2>進め方</h2>
<ol>
<li>級をえらんで「練習する」を押し、スペースキーで始めます。</li>
<li>数字が終わると「答えは?」と出ます。生徒が紙やノートに答えを書きます。</li>
<li>先生がEnterキーを押すと、答えと出た数字の並びが表示されます。</li>
<li>もう一度Enterで次の問題です。Rキーで同じ問題をもう一度出せます。</li>
</ol>
<h2>気をつけること</h2>
<ul>
<li>教室モードでは、このブラウザの記録には残しません(生徒ごとの記録にならないため)。</li>
<li>プロジェクターによっては表示が少し遅れることがあります。答え合わせの画面に出る「表示にかかった時間」が設定とずれていないかを確かめてください。</li>
<li>速い段(十段以上など)では、映す機械の書き換えの速さによって数字が見えにくいことがあります。</li>
</ul>'''),
 dict(slug='machigai', date='2026-12-20', title='フラッシュ暗算の「足し忘れ」と「2回足し」を見つけて直す方法',
      desc='答えと正しい答えの差から、どの数字でつまずいたかの目安を見つけ、練習に生かす方法です。',
      body=lambda: '''<p>フラッシュ暗算でまちがえたとき、「どこでまちがえたか」は答えだけでは分かりにくいものです。でも、答えのずれ方から目安をつけることはできます。</p>
<h2>答えの差を見る</h2>
<p>たとえば 12, 34, 56 が出て、正しい答えは102です。あなたの答えが68なら差は34で、ちょうど2番目の34を足し忘れた形です。答えが136なら、34を2回足した形です。このサイトでは答え合わせのときに、こうした目安を自動で出し、その数字に印をつけます。</p>
<ul>
<li><b>足し忘れ</b>: あなたの答えが、ある1つの数字の分だけ少ない。数字が速く切り替わったところや、同じような数が続いたところで起きやすいです。</li>
<li><b>2回足し</b>: ある1つの数字の分だけ多い。前の数字が残って見えたときに起きやすいです。</li>
<li><b>位のずれ</b>: 差が10や100のようなきりのいい数。繰り上がりで玉を動かし忘れたときによく起きます。</li>
</ul>
<p>どれにも当てはまらないときは、いくつかのまちがいが重なっていることが多いです。目安はあくまで目安なので、出た数字の並びと見くらべて考えてみてください。</p>
<h2>直し方</h2>
<ol>
<li>答え合わせの画面で、印がついた数字が何番目かを見ます。</li>
<li>「同じ問題をもう一度」で、同じ並びをもう一度解きます。</li>
<li>後半で落とすことが多いなら、口数を少なくした<a href="/#free">自由設定</a>で、前半で落とすことが多いなら秒数を延ばして練習します。</li>
<li>位のずれが多いなら、繰り上がりの多い1つ下の級に戻って練習するのも近道です。</li>
</ol>
<p>練習の量と正答率の変化は<a href="/#records">記録</a>のグラフで見られます。</p>'''),
]

def build_blog():
    hc, bl = crumbs([('トップ', ''), ('記事', 'blog/')])
    body = f'''<div class="wrap prose" style="max-width:1120px">{hc}
<h1 style="font-size:clamp(28px,4.6vw,44px);margin:14px 0 8px">フラッシュ暗算の記事</h1>
<p class="lead">練習のコツ、級ごとの速さ、家や教室での使い方など。</p>
<ul class="posts">{''.join(f'<li class="card"><a href="/blog/{p["slug"]}/"><b>{e(p["title"])}</b><span>{e(p["desc"])}</span></a></li>' for p in BLOG)}</ul>
</div>'''
    page('blog/', 'フラッシュ暗算の記事一覧 | U-AIM ANZAN', 'フラッシュ暗算の練習のコツ、級ごとの速さ早見表、家での練習メニュー、教室での使い方などの記事です。', body, [bl])
    for p in BLOG:
        hc, bl = crumbs([('トップ', ''), ('記事', 'blog/'), (p['title'].split('|')[0], f"blog/{p['slug']}/")])
        art = {"@context": "https://schema.org", "@type": "BlogPosting", "headline": p['title'], "description": p['desc'], "datePublished": p['date'], "dateModified": p['date'], "inLanguage": "ja", "mainEntityOfPage": f"{SITE}/blog/{p['slug']}/", "image": f"{SITE}/og.png", "author": {"@type": "Organization", "name": "U-AIM"}, "publisher": {"@type": "Organization", "name": "U-AIM"}}
        body = f'''<article class="wrap prose">{hc}
<h1 style="font-size:clamp(26px,4.2vw,40px);margin:14px 0 6px">{e(p['title'])}</h1>
<p class="note"><time datetime="{p['date']}">{p['date'].replace('-', '年', 1).replace('-', '月', 1)}日</time></p>
{p['body']()}
<div class="card launch"><p style="margin:0 0 10px"><b>すぐに練習する</b></p><div class="row" style="margin:0"><a class="btn primary" href="/#levels">級をえらんで練習</a><a class="btn" href="/levels/">級の一覧</a></div></div>
<h2>ほかの記事</h2>
<ul>{''.join(f'<li><a href="/blog/{q["slug"]}/">{e(q["title"])}</a></li>' for q in BLOG if q is not p)}</ul>
</article>'''
        page(f"blog/{p['slug']}/", p['title'] + ' | U-AIM ANZAN', p['desc'], body, [bl, art])

def build_soroban():
    hc, bl = crumbs([('トップ', ''), ('そろばん', 'soroban/')])
    qas = [
        ('スマホでも使えますか?', 'はい。玉を指でタップするか、上下になぞって動かします。けた数は5けたから17けたまで変えられます。スマホでは7けたから始まります。'),
        ('玉はどう動かしますか?', '上の5の玉は、タップするか下(はり)へなぞると入ります。下の1の玉は、タップするか上(はり)へなぞると入ります。入っている玉をタップすると外れます。'),
        ('定位点(・)とは何ですか?', 'はりの上の白い点です。このそろばんでは右はしのけたを一の位として、そこから3けたごとに点を打っています。'),
        ('見取り算の記録は残りますか?', '残ります。トップの「記録」のグラフに、見取り算として数えられます。記録はこの端末のブラウザの中だけに保存されます。'),
    ]
    body = f'''<div class="wrap prose">{hc}
<h1 style="font-size:clamp(28px,4.6vw,44px);margin:14px 0 8px">画面で使えるそろばん</h1>
<p class="lead">玉をタップして動かせる、無料のそろばんです。登録なしで、スマホでもパソコンでも使えます。数を置く練習と見取り算もできます。</p>
<div class="card sbapp" id="sb-app"><p>読み込み中…</p></div>
<h2>使い方</h2>
<ul>
<li><b>自由に使う</b>: 玉をタップして計算します。「払う」で0に戻ります。「数を置く」に数字を入れると、その数の形をそろばんに出します。</li>
<li><b>数を置く練習</b>: 出た数と同じ形をそろばんに置きます。合うと次の数に進みます。1けたから4けたまで選べます。</li>
<li><b>見取り算</b>: 縦に並んだ数を上から順にそろばんで足し(赤い数は引き)、「答え合わせ」を押します。</li>
</ul>
<h2>フラッシュ暗算の練習でも使える</h2>
<p><a href="/#levels">フラッシュ暗算の練習</a>の画面の上にある「そろばん」ボタンを押すと、小さなそろばんが出ます。数字を見ながら玉を動かし、「この数で答える」でそのまま答えられます。頭の中のそろばんに慣れるまでの手助けに使ってください。</p>
<h2>よくある質問</h2>
{faq_html(qas)}
</div>'''
    app = {"@context": "https://schema.org", "@type": "WebApplication", "name": "画面で使えるそろばん | U-AIM ANZAN", "url": SITE + '/soroban/', "applicationCategory": "EducationalApplication", "operatingSystem": "Web", "inLanguage": "ja", "isAccessibleForFree": True, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "JPY"}}
    page('soroban/', '画面で使えるそろばん|タップで動く無料のそろばんと見取り算 | U-AIM ANZAN',
         'ブラウザで使える無料のそろばん。玉をタップやなぞりで動かし、5〜17けたに対応。数を置く練習と見取り算つき。スマホ・パソコン対応、登録なし。',
         body, [bl, app, faq_ld(qas)], extra_js=f'\n<script type="module" src="/js/soroban-page.js?v={V}"></script>')

def build_about():
    hc, bl = crumbs([('トップ', ''), ('このサイトについて', 'about/')])
    body = f'''<div class="wrap prose">{hc}
<h1 style="font-size:clamp(28px,4.6vw,44px);margin:14px 0 8px">このサイトについて</h1>
<p>{NAME} は、フラッシュ暗算を無料・登録なしで練習できる、個人が作っている非公式のサイトです。検定を行う団体や、そろばん教室とは関係ありません。</p>
<h2>級の条件について</h2>
<p>級・段ごとの桁数・口数・秒数は、日本フラッシュ暗算検定協会が公開している表の数字を使っています。説明の文章はこのサイトが自分で書いたものです。実際の検定の内容は各団体や教室に確かめてください。</p>
<h2>記録と個人情報</h2>
<p>練習の記録と設定は、お使いのブラウザの中(localStorage)にだけ保存します。サーバーへは送りません。ブラウザのデータを消すと記録も消えます。</p>
<p>このサイトには Google AdSense の広告が表示されることがあります。広告の配信のため、Google がCookieを使うことがあります。くわしくは <a href="https://policies.google.com/technologies/ads?hl=ja" rel="noopener">Googleの広告に関するポリシー</a> をご覧ください。</p>
<h2>商標について</h2>
<p>「フラッシュ暗算」は株式会社グリーン・フィールドの登録商標です。このサイトでは練習の内容を説明するためにこの言葉を使っています。</p>
<h2>出典</h2>{SOURCES}
<h2>運営</h2>
<p><a href="https://u-aim.com/">U-AIM</a></p>
</div>'''
    page('about/', 'このサイトについて | U-AIM ANZAN', 'U-AIM ANZAN は非公式のフラッシュ暗算練習サイトです。級の条件の出典、記録の保存場所、広告、商標について。', body, [bl])

def build_misc():
    urls = ''.join(f'<url><loc>{SITE}/{p}</loc><lastmod>{TODAY}</lastmod></url>\n' for p in PAGES)
    (ROOT / 'sitemap.xml').write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n', encoding='utf-8')
    (ROOT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n', encoding='utf-8')
    (ROOT / 'CNAME').write_text('anzan.u-aim.com\n')
    (ROOT / '.nojekyll').write_text('')
    (ROOT / 'ads.txt').write_text('google.com, pub-8050823753741478, DIRECT, f08c47fec0942fa0\n')
    (ROOT / '404.html').write_text((ROOT / 'index.html').read_text(encoding='utf-8').replace('<title>', '<meta name="robots" content="noindex"><title>', 1), encoding='utf-8')

if __name__ == '__main__':
    build_index()
    build_levels()
    build_kentei()
    build_blog()
    build_soroban()
    build_about()
    build_misc()
    print(len(PAGES), 'pages')
