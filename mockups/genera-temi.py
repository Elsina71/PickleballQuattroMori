import re, json
import os
root=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
mock=open(root+'mockups/20-temi.html').read()
svgs=re.findall(r'url\("(data:image/svg\+xml,[^"]+)"\)', mock)
# order in file: protour hero, protour img, kitchen hero(court), kitchen img(paddle)
PLAYER, _, COURT, PADDLE = svgs[0], svgs[1], svgs[2], svgs[3]

def hx(c):
    c=c.lstrip('#'); return tuple(int(c[i:i+2],16) for i in (0,2,4))
def mix(a,b,t):
    A,B=hx(a),hx(b); return '#%02x%02x%02x'%tuple(round(A[i]*(1-t)+B[i]*t) for i in range(3))

# key: (nome, desc, fonts[head, body], dark, vars, extra_css)
T = {}
def add(key,nome,desc,fh,fb,dark,v,extra='',weight=800):
    T[key]=dict(nome=nome,desc=desc,fh=fh,fb=fb,dark=dark,v=v,extra=extra,weight=weight)

add('moderno','Moderno','Verde campo e lime, pulito.','Inter','Inter',False,dict(bg='#f3f6f4',surface='#ffffff',text='#0f2324',muted='#5a6e6f',border='#dfe7e3',primary='#0f6e5a',pink='#ffffff',accent='#d4f542',accentInk='#0f3d3e',top='#0f3d3e',topInk='#ffffff',hero='linear-gradient(135deg,#0f3d3e 0%,#0f6e5a 100%)',heroInk='#ffffff',free='#dff5e3',busy='#fbe0de',sel='#ffd23f',radius='14px',rbtn='10px'))
add('notte','Notte','Scuro e riposante.','Inter','Inter',True,dict(bg='#0c1415',surface='#13201f',text='#e5efec',muted='#92a8a3',border='#243634',primary='#5fd3b0',pink='#06201a',accent='#d4f542',accentInk='#0c1415',top='#0a1111',topInk='#e5efec',hero='linear-gradient(135deg,#0f2e2b 0%,#153a31 100%)',heroInk='#e5efec',free='#12351f',busy='#4a1a18',sel='#d4a017',radius='14px',rbtn='10px'))
add('quattromori','Quattro Mori','Omaggio alla Sardegna: bianco, rosso e nero.','Cinzel','Lato',False,dict(bg='#faf7f2',surface='#ffffff',text='#1b1b1b',muted='#6b6b6b',border='#e6ded3',primary='#c8102e',pink='#ffffff',accent='#1b1b1b',accentInk='#ffffff',top='#ffffff',topInk='#1b1b1b',hero='linear-gradient(90deg,#c8102e 0 12px,#ffffff 12px)',heroInk='#1b1b1b',free='#e7f5ea',busy='#f7d4d8',sel='#1b1b1b',radius='4px',rbtn='3px'),
 "{s} .topbar{{border-bottom:4px solid #c8102e}}{s} .hero{{border:2px solid #1b1b1b}}{s} h1,{s} .h1{{letter-spacing:.04em}}{s} .strip-slots .slot.sel button{{color:#fff}}{s} .hero .btn:not(.primary){{background:#fff;color:#1b1b1b;border-color:#1b1b1b}}",700)
add('diner','American Diner','Anni ’50: rosso ciliegia, azzurro, scacchi, neon.','Lobster','Nunito',False,dict(bg='#fff8ee',surface='#ffffff',text='#1e2a4a',muted='#6b6f86',border='#f1d9c2',primary='#d62839',pink='#ffffff',accent='#5bc0eb',accentInk='#1e2a4a',top='#d62839',topInk='#ffffff',hero='#1e2a4a',heroInk='#ffffff',free='#d8f3dc',busy='#ffccd5',sel='#ffd23f',radius='18px',rbtn='18px'),
 "{s} .topbar{{border-bottom:10px solid transparent;border-image:repeating-linear-gradient(90deg,#111 0 10px,#fff 10px 20px) 10}}{s} .hero h1{{color:#ffd23f;text-shadow:0 0 12px #ff4d6d,0 0 2px #fff}}{s} .btn.primary{{box-shadow:0 4px 0 #8f1623}}",400)
add('varsity','College USA','Varsity americano: blu navy, rosso, scritte da college.','Graduate','Oswald',False,dict(bg='#f2f0ea',surface='#ffffff',text='#0b1f44',muted='#5b6275',border='#d9d4c7',primary='#b3202a',pink='#ffffff',accent='#f2c14e',accentInk='#0b1f44',top='#0b1f44',topInk='#f2c14e',hero='repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 12px,transparent 12px 24px),#b3202a',heroInk='#ffffff',free='#e3eee3',busy='#f3d0d2',sel='#f2c14e',radius='6px',rbtn='4px'),
 "{s} .hero h1{{-webkit-text-stroke:1px #0b1f44;text-shadow:3px 3px 0 #0b1f44}}{s} .btn{{border-width:2px}}",400)
add('funny','Funny','Colori pop, forme morbide, emoji.','Baloo 2','Baloo 2',False,dict(bg='#fff8ec',surface='#ffffff',text='#2b1d4a',muted='#74698c',border='#f1dfbd',primary='#ff5c8a',pink='#ffffff',accent='#ffd23f',accentInk='#2b1d4a',top='#7b4dff',topInk='#ffffff',hero='linear-gradient(120deg,#7b4dff 0%,#ff5c8a 55%,#ffb03f 100%)',heroInk='#ffffff',free='#dcf7ee',busy='#ffd6e0',sel='#ffd23f',radius='22px',rbtn='999px'))
add('tropical','Tropicale','Turchese, corallo, palme e scritte corsive.','Pacifico','Nunito',False,dict(bg='#fdf6e9',surface='#ffffff',text='#12404a',muted='#5f7f84',border='#f0e0c4',primary='#ff6f59',pink='#ffffff',accent='#ffbe0b',accentInk='#12404a',top='#2ec4b6',topInk='#ffffff',hero='linear-gradient(160deg,#2ec4b6,#3a86ff)',heroInk='#ffffff',free='#d9f5f1',busy='#ffd5cc',sel='#ffbe0b',radius='20px',rbtn='999px'),
 "{s} .hero::after{{content:'🌴';position:absolute;right:18px;bottom:6px;font-size:64px}}{s} .hero{{position:relative}}",400)
add('neon','Neon Arcade','Sala giochi anni ’80: neon rosa e azzurro.','Press Start 2P','Orbitron',True,dict(bg='#0d0221',surface='#1a0b3d',text='#f5e9ff',muted='#b39ddb',border='#3b1f7a',primary='#ff2a6d',pink='#ffffff',accent='#05d9e8',accentInk='#0d0221',top='#0d0221',topInk='#05d9e8',hero='linear-gradient(180deg,#2d1b69,#ff2a6d)',heroInk='#ffffff',free='#0b3d4a',busy='#5c0f2e',sel='#f9c80e',radius='4px',rbtn='2px'),
 "{s} h1,{s} .h1{{font-size:1.2rem;line-height:1.6}}{s} .hero h1{{font-size:clamp(1.1rem,3vw,1.7rem);text-shadow:0 0 10px #05d9e8}}{s} h2{{font-size:.9rem;line-height:1.6}}{s} h3{{font-size:.8rem;line-height:1.6}}{s} .card{{box-shadow:0 0 0 1px #05d9e8,0 0 16px rgba(5,217,232,.3)}}",400)
add('pastello','Pastello','Rosa cipria, lilla, menta.','Fredoka','Fredoka',False,dict(bg='#fdf4f8',surface='#ffffff',text='#4a3b52',muted='#8c7b95',border='#f0dfea',primary='#9b6fd6',pink='#ffffff',accent='#ffc8dd',accentInk='#4a3b52',top='#cdb4db',topInk='#4a3b52',hero='linear-gradient(135deg,#ffc8dd,#bde0fe)',heroInk='#4a3b52',free='#d8f3dc',busy='#ffd6e0',sel='#fff1a8',radius='24px',rbtn='999px'),'',700)
add('club','Tennis Club Vintage','Crema, verde bosco, dettagli dorati.','Playfair Display','Lora',False,dict(bg='#f6f1e4',surface='#fffdf7',text='#1f3a2e',muted='#6e7a70',border='#dfd6bd',primary='#1f5134',pink='#f6f1e4',accent='#b08d57',accentInk='#ffffff',top='#1f5134',topInk='#f6f1e4',hero='#1f5134',heroInk='#f6f1e4',free='#e4efe2',busy='#f1d9d2',sel='#e9d8a6',radius='3px',rbtn='2px'),
 "{s} .hero{{border:3px double #b08d57}}{s} .card{{border-color:#b08d57}}{s} .hero h1{{font-style:italic}}",700)
add('fumetto','Fumetto','Bordi neri spessi, giallo, retino, scritte urlate.','Bangers','Comic Neue',False,dict(bg='#fff3b0',surface='#ffffff',text='#111111',muted='#444444',border='#111111',primary='#e63946',pink='#ffffff',accent='#ffe66d',accentInk='#111111',top='#111111',topInk='#ffe66d',hero='radial-gradient(#ffd23f 20%,transparent 21%) 0 0/12px 12px,#e63946',heroInk='#ffffff',free='#b7efc5',busy='#ffadad',sel='#ffe66d',radius='10px',rbtn='10px'),
 "{s} .card,{s} .hero,{s} .btn{{border:3px solid #111;box-shadow:4px 4px 0 #111}}{s} h1,{s} .h1,{s} h2{{letter-spacing:.04em}}{s} .hero h1{{-webkit-text-stroke:1px #111}}{s} .strip-slots .slot button,{s} .strip-slots .slot>div{{border:2px solid #111}}",400)
add('nordico','Minimal Nordico','Grigi caldi, legno chiaro, molto spazio.','Manrope','Manrope',False,dict(bg='#f7f6f3',surface='#ffffff',text='#2e2e2e',muted='#8a8780',border='#e8e5df',primary='#3d5a80',pink='#ffffff',accent='#e0c9a6',accentInk='#2e2e2e',top='#f7f6f3',topInk='#2e2e2e',hero='#e9e4da',heroInk='#2e2e2e',free='#e3ede6',busy='#f0dcdc',sel='#e0c9a6',radius='12px',rbtn='10px'),
 "{s} .topbar{{border-bottom:1px solid #e8e5df}}{s} .hero .btn:not(.primary){{background:#fff;border-color:#ccc}}",600)
add('aurora','Aurora','Vetro smerigliato su sfumature viola-azzurre.','Poppins','Poppins',True,dict(bg='linear-gradient(135deg,#667eea,#764ba2 50%,#f093fb) fixed',surface='rgba(255,255,255,.2)',text='#ffffff',muted='rgba(255,255,255,.82)',border='rgba(255,255,255,.35)',primary='#ffffff',pink='#5b3aa4',accent='#ffffff',accentInk='#5b3aa4',top='rgba(40,20,90,.35)',topInk='#ffffff',hero='rgba(255,255,255,.18)',heroInk='#ffffff',free='rgba(134,239,172,.5)',busy='rgba(252,165,165,.6)',sel='rgba(253,224,71,.9)',radius='18px',rbtn='999px',surface2='rgba(255,255,255,.12)',soft='rgba(255,255,255,.18)'),
 "{s} .card,{s} .hero,{s} .topbar{{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}}{s} .dialog{{background:#5b3aa4}}{s} input:not([type=checkbox]),{s} select,{s} textarea{{background:rgba(255,255,255,.9);color:#2b1d4a}}{s} .mainnav{{background:transparent}}",700)
add('energy','Sport Energy','Nero e arancione, scritte inclinate da sponsor.','Anton','Oswald',False,dict(bg='#f2f2f2',surface='#ffffff',text='#111111',muted='#666666',border='#dddddd',primary='#ff5f00',pink='#ffffff',accent='#ff5f00',accentInk='#111111',top='#111111',topInk='#ffffff',hero='linear-gradient(115deg,#111 60%,#ff5f00 60%)',heroInk='#ffffff',free='#dcfce7',busy='#fee2e2',sel='#ff5f00',radius='0px',rbtn='0px'),
 "{s} h1,{s} .h1,{s} h2{{text-transform:uppercase;font-style:italic;letter-spacing:.02em}}{s} .btn{{text-transform:uppercase;letter-spacing:.04em}}",400)
add('natura','Natura','Verdi caldi, terra, forme organiche.','Nunito','Nunito',False,dict(bg='#f4f1e6',surface='#fffdf6',text='#2f3e1f',muted='#6b7258',border='#e2dcc4',primary='#588157',pink='#ffffff',accent='#e9c46a',accentInk='#2f3e1f',top='#3a5a40',topInk='#f4f1e6',hero='linear-gradient(135deg,#a3b18a,#588157)',heroInk='#ffffff',free='#dde7c7',busy='#f2d0c4',sel='#e9c46a',radius='26px 8px',rbtn='999px'),
 "{s} .hero::after{{content:'🌿';position:absolute;right:18px;top:10px;font-size:48px}}{s} .hero{{position:relative}}")
add('brutal','Brutalista','Bianco e nero, giallo acido, macchina da scrivere.','Space Mono','Space Mono',False,dict(bg='#ffffff',surface='#ffffff',text='#000000',muted='#333333',border='#000000',primary='#000000',pink='#e4ff1a',accent='#e4ff1a',accentInk='#000000',top='#e4ff1a',topInk='#000000',hero='#000000',heroInk='#e4ff1a',free='#ffffff',busy='#000000',sel='#e4ff1a',radius='0px',rbtn='0px'),
 "{s} .card,{s} .topbar,{s} .btn{{border:3px solid #000}}{s} .strip-slots .slot button,{s} .strip-slots .slot>div{{border:2px solid #000}}{s} h1,{s} .h1{{text-transform:uppercase}}{s} .slot.busy>div,{s} .slot.busy button{{color:#e4ff1a}}",700)
add('gold','Lusso','Nero e oro, eleganza da club privato.','Cormorant Garamond','Montserrat',True,dict(bg='#0e0e0e',surface='#171717',text='#f1e7d0',muted='#b5a888',border='#3a3222',primary='#d4af37',pink='#0e0e0e',accent='#d4af37',accentInk='#0e0e0e',top='#0e0e0e',topInk='#d4af37',hero='linear-gradient(135deg,#1c1c1c,#2b2416)',heroInk='#f1e7d0',free='#1f3324',busy='#3b1d1d',sel='#d4af37',radius='2px',rbtn='2px'),
 "{s} .hero{{border:1px solid #d4af37}}{s} .topbar{{border-bottom:1px solid #d4af37}}{s} h1,{s} .h1{{letter-spacing:.06em}}",600)
add('memphis','Pop Memphis','Anni ’80 italiani: righe e colori a contrasto.','Rubik','Rubik',False,dict(bg='#fffdf5',surface='#ffffff',text='#1a1a2e',muted='#555555',border='#1a1a2e',primary='#ff006e',pink='#ffffff',accent='#3a86ff',accentInk='#ffffff',top='#fb5607',topInk='#ffffff',hero='repeating-linear-gradient(45deg,#ffbe0b 0 16px,#ff006e 16px 32px,#3a86ff 32px 48px)',heroInk='#ffffff',free='#caffbf',busy='#ffadad',sel='#fdffb6',radius='0 20px',rbtn='0 14px'),
 "{s} .hero h1,{s} .hero .kicker,{s} .hero p{{background:#1a1a2e;display:table;padding:2px 10px}}{s} .card{{border:2px solid #1a1a2e;box-shadow:6px 6px 0 #ffbe0b}}")
add('seventies','Retro ’70','Arancio, senape e marrone, arcobaleni.','Shrikhand','Nunito',False,dict(bg='#fbeedb',surface='#fff7ea',text='#4a2c17',muted='#8a6a4f',border='#ecd3b0',primary='#d95d39',pink='#ffffff',accent='#f0a202',accentInk='#4a2c17',top='#4a2c17',topInk='#fbeedb',hero='repeating-linear-gradient(180deg,#d95d39 0 22px,#f18805 22px 44px,#f0a202 44px 66px,#7a9e7e 66px 88px)',heroInk='#ffffff',free='#e3ecd2',busy='#f5cfc0',sel='#f0a202',radius='30px',rbtn='999px'),
 "{s} .hero h1{{text-shadow:3px 3px 0 #4a2c17}}{s} .hero p,{s} .hero .kicker{{text-shadow:1px 1px 0 #4a2c17}}",400)
add('oceano','Oceano','Blu profondo e onde.','Righteous','Nunito',False,dict(bg='#eef6fb',surface='#ffffff',text='#0a2540',muted='#5c7089',border='#d5e6f2',primary='#0077b6',pink='#ffffff',accent='#90e0ef',accentInk='#03045e',top='#03045e',topInk='#caf0f8',hero='linear-gradient(180deg,#0077b6,#03045e)',heroInk='#ffffff',free='#d6f5e3',busy='#fcd5d5',sel='#ffd166',radius='16px',rbtn='999px'),
 "{s} .hero{{position:relative;overflow:hidden;padding-bottom:40px}}{s} .hero::after{{content:'';position:absolute;left:0;right:0;bottom:0;height:22px;background:radial-gradient(circle at 14px -6px,transparent 17px,#eef6fb 18px) 0 0/28px 22px repeat-x}}",400)
add('cartoon','Cartoon Classico','Cerchi rossi, giallo e contorni neri spessi.','Luckiest Guy','Sniglet',False,dict(bg='#fff6d6',surface='#ffffff',text='#1a1a1a',muted='#555555',border='#1a1a1a',primary='#e0301e',pink='#ffffff',accent='#ffd400',accentInk='#1a1a1a',top='#e0301e',topInk='#ffffff',hero='repeating-radial-gradient(circle at 85% 50%,#e0301e 0 22px,#b31b10 22px 44px)',heroInk='#ffffff',free='#b9f6ca',busy='#ff8a80',sel='#ffd400',radius='16px',rbtn='16px'),
 "{s} .card,{s} .hero,{s} .btn,{s} .topbar{{border:3px solid #1a1a1a}}{s} .card{{box-shadow:3px 4px 0 #1a1a1a}}{s} .hero h1{{color:#ffd400;-webkit-text-stroke:1.5px #1a1a1a;text-shadow:4px 4px 0 #1a1a1a;transform:rotate(-2deg)}}{s} .strip-slots .slot button,{s} .strip-slots .slot>div{{border:2px solid #1a1a1a;border-radius:8px}}{s} .hero{{position:relative}}{s} .hero::after{{content:'💥';position:absolute;right:20px;top:14px;font-size:54px}}",400)
add('kawaii','Kawaii','Pastello, nuvolette e faccine.','Mochiy Pop One','M PLUS Rounded 1c',False,dict(bg='#fff0f6',surface='#ffffff',text='#5a3d5c',muted='#9b7f9e',border='#ffd1e3',primary='#ff6fa5',pink='#ffffff',accent='#8fd3fe',accentInk='#1f3b57',top='#ffb3d1',topInk='#5a3d5c',hero='radial-gradient(circle at 20% 120%,#fff 0 50px,transparent 51px),radial-gradient(circle at 45% 130%,#fff 0 60px,transparent 61px),linear-gradient(135deg,#ffc6e0,#c7e9ff)',heroInk='#5a3d5c',free='#c9f7dd',busy='#ffc2d4',sel='#fff1a1',radius='26px',rbtn='999px'),
 "{s} .hero h1::after{{content:' (◕‿◕)';font-size:.55em}}{s} .hero{{position:relative}}{s} .hero::after{{content:'🌸';position:absolute;right:20px;top:14px;font-size:46px}}{s} .strip-slots .slot button,{s} .strip-slots .slot>div{{border-radius:99px}}{s} .card{{border:2px dashed #ffb3d1}}",400)
add('avventura','Cartoon Avventura','Cielo, nuvole, prato e contorni spessi.','Titan One','Nunito',False,dict(bg='#e6f7ff',surface='#ffffff',text='#23395b',muted='#5c7a99',border='#23395b',primary='#ff7a00',pink='#ffffff',accent='#7ed957',accentInk='#1d3b10',top='#3fa9f5',topInk='#ffffff',hero='radial-gradient(ellipse at 80% 30%,#fff 0 26px,transparent 27px),radial-gradient(ellipse at 88% 34%,#fff 0 20px,transparent 21px),linear-gradient(180deg,#8fd6ff 0 72%,#7ed957 72%)',heroInk='#23395b',free='#c8f5b0',busy='#ffb199',sel='#ffe14d',radius='20px',rbtn='999px'),
 "{s} .card,{s} .hero{{border:3px solid #23395b}}{s} .hero h1{{color:#fff;-webkit-text-stroke:1.5px #23395b;text-shadow:0 4px 0 #23395b}}{s} .btn{{border:3px solid #23395b}}{s} .strip-slots .slot button,{s} .strip-slots .slot>div{{border:2px solid #23395b;border-radius:10px}}{s} .hero{{position:relative}}{s} .hero::before{{content:'☀️';position:absolute;left:60%;top:12px;font-size:40px}}{s} .hero-ball{{display:none}}",400)
add('protour','Pro Tour','Blu notte, lime elettrico e il giocatore in azione.','Bebas Neue','Barlow Condensed',True,dict(bg='#0b1426',surface='#121e36',text='#eaf1ff',muted='#9fb0cf',border='#22335a',primary='#c6ff00',pink='#0b1426',accent='#c6ff00',accentInk='#0b1426',top='#070d1a',topInk='#ffffff',hero=f'linear-gradient(90deg,rgba(7,13,26,.96) 42%,rgba(7,13,26,0) 70%),url("{PLAYER}") right center/auto 100% no-repeat,#0b1426',heroInk='#ffffff',free='#16402a',busy='#4d1a22',sel='#c6ff00',radius='6px',rbtn='4px'),
 "{s} h1,{s} .h1{{letter-spacing:.03em}}{s} .hero h1{{font-size:clamp(2.2rem,6vw,3.2rem)}}{s} .hero .kicker::before{{content:'● LIVE  ';color:#ff3b3b}}{s} .btn{{text-transform:uppercase;letter-spacing:.06em}}{s} .hero-ball{{display:none}}{s} .card{{border-left:4px solid #c6ff00}}"+"{s} .article-img.ball{{background:url(\"%s\") center/contain no-repeat,#0b1426}}{s} .article-img.ball .hero-ball{{display:none}}"%PLAYER,400)
add('kitchen','Kitchen','I colori del campo: blu, verde e le righe bianche.','Rajdhani','Exo 2',False,dict(bg='#e9f0f6',surface='#ffffff',text='#12314f',muted='#5b7590',border='#cfdcea',primary='#1f6fb2',pink='#ffffff',accent='#ffe600',accentInk='#12314f',top='#2e7d4f',topInk='#ffffff',hero=f'linear-gradient(90deg,rgba(31,111,178,.96) 45%,rgba(31,111,178,.1) 72%),url("{COURT}") right center/cover,#1f6fb2',heroInk='#ffffff',free='#d6f0dd',busy='#f8d2d2',sel='#ffe600',radius='8px',rbtn='6px'),
 "{s} .hero{{border:6px solid #2e7d4f}}{s} h1,{s} .h1{{text-transform:uppercase}}{s} .hero .kicker::after{{content:'  · NON VOLLEY ZONE';opacity:.8}}{s} .hero-ball{{display:none}}{s} .card{{border-top:4px solid #1f6fb2}}"+"{s} .article-img.ball{{background:url(\"%s\") center/contain no-repeat,#1f6fb2}}{s} .article-img.ball .hero-ball{{display:none}}"%PADDLE,700)
add('semplice','Semplice','Essenziale, bianco e nero, molto leggibile.','system-ui','system-ui',False,dict(bg='#ffffff',surface='#ffffff',text='#111111',muted='#555555',border='#d9d9d9',primary='#111111',pink='#ffffff',accent='#111111',accentInk='#ffffff',top='#ffffff',topInk='#111111',hero='#f6f6f6',heroInk='#111111',free='#e6f4ea',busy='#f6d7d7',sel='#ffd23f',radius='6px',rbtn='6px'),
 "{s} .topbar{{border-bottom:1px solid #d9d9d9}}{s} .hero-ball{{display:none}}{s} .hero .btn:not(.primary){{background:#fff;border-color:#111}}",700)

out=["/* Temi grafici a scelta dell'utente (generato): colori, caratteri e decorazioni. */"]
for k,t in T.items():
    v=t['v']; s=f'[data-theme="{k}"]'
    solid = v['surface'].startswith('#')
    surface2 = v.get('surface2') or (mix(v['surface'], v['text'], .04) if solid else 'rgba(255,255,255,.12)')
    soft = v.get('soft') or (mix(v['surface'], v['primary'], .14) if solid and v['primary'].startswith('#') else 'rgba(255,255,255,.18)')
    free=v['free']; busy=v['busy']; sel=v['sel']
    freeb = mix(free, '#1a7f37' if not t['dark'] else '#4ade80', .35) if free.startswith('#') else 'rgba(255,255,255,.5)'
    busyb = mix(busy, '#b42318' if not t['dark'] else '#f87171', .35) if busy.startswith('#') else 'rgba(255,255,255,.5)'
    busyink = '#ffb4ab' if t['dark'] else '#b42318'
    fonts = lambda f: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' if f=='system-ui' else f'"{f}", system-ui, sans-serif'
    out.append(f"""{s} {{
  --bg: {v['bg']}; --surface: {v['surface']}; --surface-2: {surface2}; --text: {v['text']}; --muted: {v['muted']}; --border: {v['border']};
  --primary: {v['primary']}; --primary-ink: {v['pink']}; --primary-soft: {soft}; --accent: {v['accent']}; --accent-ink: {v['accentInk']};
  --top-bg: {v['top']}; --top-ink: {v['topInk']}; --hero-bg: {v['hero']}; --hero-ink: {v['heroInk']};
  --slot-free: {free}; --slot-free-b: {freeb}; --slot-busy: {busy}; --slot-busy-b: {busyb}; --slot-busy-ink: {busyink}; --slot-sel: {sel}; --slot-sel-ink: {'#0b1426' if t['dark'] and k!='gold' else ('#fff' if sel in ('#1b1b1b','#000000') else '#3b2f00')};
  --radius: {v['radius']}; --radius-btn: {v['rbtn']}; --font: {fonts(t['fb'])}; --font-head: {fonts(t['fh'])}; --head-weight: {t['weight']};
  {'--danger: #f07167; --danger-soft: #3a1714; --ok: #4cc38a; --ok-soft: #10301f; --warn-soft: #33300f; --shadow: none; color-scheme: dark;' if t['dark'] else 'color-scheme: light;'}
}}""")
    if t['extra']: out.append(t['extra'].format(s=s))
open(root+'css/temi.css','w').write('\n'.join(out)+'\n')

gf = {}
for k,t in T.items():
    fams = []
    for f in {t['fh'], t['fb']}:
        if f in ('system-ui','Inter'): continue
        single = f in ('Press Start 2P','Bangers','Anton','Lobster','Pacifico','Shrikhand','Righteous','Graduate','Luckiest Guy','Mochiy Pop One','Titan One','Bebas Neue')
        fams.append('family='+f.replace(' ','+')+('' if single else ':wght@400;600;700;800' if f not in ('Cinzel','Lato','Comic Neue','Sniglet','Rajdhani','Cormorant Garamond','M PLUS Rounded 1c','Lora','Space Mono') else ':wght@400;700'))
    gf[k] = '&'.join(sorted(fams))
meta = {k: {'nome': t['nome'], 'desc': t['desc'], 'fonts': gf[k]} for k,t in T.items()}
js = f"""// Temi grafici a scelta dell'utente: nome, descrizione e caratteri (scaricati solo quando servono).
const Temi = (() => {{
  const LIST = {json.dumps(meta, ensure_ascii=False, indent=1)};
  const loaded = new Set();
  function loadFonts(k) {{
    const t = LIST[k];
    if (!t || !t.fonts || loaded.has(k)) return;
    loaded.add(k);
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'fonts/temi/' + k + '.css';   // caratteri sul nostro sito (scaricati da Google Fonts)
    document.head.appendChild(l);
  }}
  // Tema di partenza per chi apre l'app la prima volta.
  const DEFAULT = 'kitchen';
  // save = true solo quando l'utente sceglie un tema (così chi non ha mai scelto vede sempre il tema di partenza).
  function apply(k, save) {{
    if (!LIST[k]) k = DEFAULT;
    loadFonts(k);
    document.documentElement.setAttribute('data-theme', k);
    if (save) try {{ localStorage.setItem('pbm-tema', k); }} catch (e) {{ /* ignora */ }}
    return k;
  }}
  function saved() {{
    try {{ return localStorage.getItem('pbm-tema'); }} catch (e) {{ return null; }}
  }}
  const loadAll = () => Object.keys(LIST).forEach(loadFonts);
  return {{ LIST, DEFAULT, apply, saved, loadFonts, loadAll }};
}})();
"""
open(root+'js/temi.js','w').write(js)
print(len(T), 'temi')
