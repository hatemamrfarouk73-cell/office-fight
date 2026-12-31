#!/bin/sh
# Version 3 (work in progress; v2 is the published one). Builds ../docs/v3/index.html, which shares ../docs/assets and ../docs/vendor with the original game.
cd "$(dirname "$0")" && python3 - <<'P'
import glob,shutil,os
rd=lambda f:open('src/'+f,encoding='utf8').read()
parts=[rd(os.path.basename(f)) for f in sorted(glob.glob('src/0*.js'))];head=rd('head.html');end='</script>\n</body>\n</html>\n'
def r(a,b):
    global head; assert head.count(a)==1,a; head=head.replace(a,b)
url=open('../site-url.txt').read().strip() if os.path.exists('../site-url.txt') else ''
d='احدف أدوات المكتب على زمايلك واتفادى اللي جاي عليك. افتح اللينك، اعمل شكلك والعب.'
r('<title>حرب المكتب</title>','<title>حرب المكتب</title>\n<meta name="description" content="%s">\n<meta property="og:title" content="حرب المكتب">\n<meta property="og:description" content="%s">\n<meta property="og:type" content="website">\n<meta property="og:image" content="%scover.jpg">\n<meta name="twitter:card" content="summary_large_image">\n<link rel="icon" href="../icon.png">'%(d,d,url))
r('https://cdn.jsdelivr.net/npm/three@0.170.0/build/','../vendor/three/build/');r('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/','../vendor/three/examples/jsm/')
i=head.index('  <fieldset><legend>الدور');j=head.index('\n',i);head=head[:i]+'  <div id="floors" hidden></div>'+head[j:]
r('<claude-share></claude-share>','');r('<p id="live">','<p id="live" role="status">')
r('  <button id="go" disabled>بنفتح المكتب...</button>','  <button id="go" disabled>بنفتح المكتب...</button>\n  <button id="invite" type="button">انسخ لينك الدعوة</button>')
r('  <button id="resume">كمّل لعب</button>','  <button id="resume">كمّل لعب</button>\n  <button id="invite2">انسخ لينك الدعوة</button>')
r('</style>','#invite{min-height:48px;border:2px solid var(--teal);background:none;color:var(--teal);font-weight:700;border-radius:3px;overflow-wrap:anywhere}\n</style>')
r('<script type="module">','<script src="../vendor/mqtt.min.js"></script>\n<script type="module">\n')
os.makedirs('../docs/v3',exist_ok=True)
page=head+'self.__public = true;\n'+rd('public-count.js')+rd('public-room.js')+''.join(parts)+end
page=page.replace("'assets/","'../assets/").replace('`assets/','`../assets/')
open('../docs/v3/index.html','w',encoding='utf8').write(page)
shutil.copyfile('src/stats.html','../docs/v3/stats.html')
P
# stop here if the joined script does not parse
command -v node >/dev/null && { t=$(mktemp -d); sed -n '/^<script type="module">/,/^<\/script>/p' ../docs/v3/index.html | sed '1d;$d' > "$t/a.mjs"; node --check "$t/a.mjs"; r=$?; rm -r "$t"; exit $r; }
