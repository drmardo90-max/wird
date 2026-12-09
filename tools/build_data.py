# Build compact WIRD mushaf data from quran-qcf4 pages + verify against KFGQPC v18 + quran-meta quarters
import json, re, sys, collections
QCF='/tmp/dl/qcf/package'; KF='/tmp/dl/kf/hafs.json'; QM='/tmp/dl/qm/package/dist/HafsLists-DODprGP_.js'
kf=json.load(open(KF))
assert len(kf)==6236
# absolute ayah index
abs_id={}; i=0
for a in kf: i+=1; abs_id[(a['sora'],a['aya_no'])]=i; assert a['id']==i
js=open(QM).read()
def lst(name):
    m=re.search(name+r':\s*\[([^\]]*)\]',js); return [int(x) for x in m.group(1).replace('\n','').replace('\t','').split(',') if x.strip()]
QMQ=[x for x in lst('HizbQuarterList') if 0<x<6237]; assert len(QMQ)==240
JZ=[i+1 for i,a in enumerate(kf) if i==0 or kf[i-1]['jozz']!=a['jozz']]; assert len(JZ)==30
RUB={i+1 for i,a in enumerate(kf) if '۞' in a['aya_text']}
U=set(JZ)|RUB|{x for x in QMQ if kf[x-1]['aya_no']==1}
U-={x for x in JZ if x+1 in RUB}  # Madinah: juz 4 (3:92) and juz 11 (9:94) differ from hizb start (3:93, 9:93)
U-={x for x in JZ if x-1 in RUB}
HQ=sorted(U); assert len(HQ)==240, len(HQ)
print('quarters differing from quran-meta:',[(kf[x-1]['sora'],kf[x-1]['aya_no']) for x in sorted(set(HQ)^set(QMQ))])
fonts=[]; fidx={}
def F(n):
    if n not in fidx: fidx[n]=len(fonts); fonts.append(n)
    return fidx[n]
F('QCF4_QBSML')
pages={}; seen=collections.defaultdict(list); quarters_seen=[]
wordcount=collections.Counter(); ayah_page={}; ayah_lines=collections.defaultdict(set)
for p in range(1,605):
    d=json.load(open('%s/pages/%03d.json'%(QCF,p)))
    assert d['page']==p
    L=[]
    for ln in d['lines']:
        ws=ln['words']; t=ws[0]['type']
        if t=='surah_header':
            assert len(ws)==1; L.append({'k':'h','s':ws[0]['sura'],'f':F(ws[0]['font']),'c':ws[0]['char']}); continue
        if t=='bismillah':
            assert len(ws)==1; L.append({'k':'b','s':ws[0]['sura'],'f':F(ws[0]['font']),'c':ws[0]['char']}); continue
        row=[]
        for w in ws:
            s,v=map(int,w['verse_key'].split(':'))
            k={'word':'w','end':'e','quarter':'q'}[w['type']]
            if k=='w' and w['text'].startswith('#'): k='j'  # sajdah mark glyph
            if k=='w': wordcount[(s,v)]+=1; assert w['position']==wordcount[(s,v)],(p,w)
            if k=='q': quarters_seen.append(abs_id[(s,v)])
            ayah_page.setdefault((s,v),p); ayah_lines[(s,v)].add((p,ln['line']))
            row.append([ord(w['char']),F(w['font']),s,v,k])
        L.append({'k':'l','w':row})
    pages[p]=L
# verify vs KFGQPC
errs=[]
for a in kf:
    key=(a['sora'],a['aya_no'])
    if key not in ayah_page: errs.append(('missing',key)); continue
    if ayah_page[key]!=a['page']: errs.append(('page',key,ayah_page[key],a['page']))
    ls=sorted(l for pp,l in ayah_lines[key] if pp==a['page'])
    if ls[0]!=a['line_start']: errs.append(('line',key,ls[0],a['line_start']))
    t=a['aya_text'].replace('\xa0',' ').split()
    t=[x for x in t if not re.fullmatch(r'[٠-٩]+',x) and x!='۞']
    if len(t)!=wordcount[key]: errs.append(('words',key,wordcount[key],len(t)))
print('ayat',len(ayah_page),'words',sum(wordcount.values()),'errors',len(errs)); print(errs[:20])
qs=set(quarters_seen); print('quarter glyphs',len(quarters_seen),'all in quarter list:',qs<=set(HQ))
kfq={abs_id[(a['sora'],a['aya_no'])] for a in kf if '۞' in a['aya_text']}; print('KFGQPC ۞ == QCF4 quarter glyphs:',kfq==qs)
meta={'fonts':fonts,'hq':HQ,'juz':JZ,
 'sura':[[a['sora_name_ar'],] for a in []]}
# surah meta
sm={}
for a in kf: sm.setdefault(a['sora'],{'n':a['sora_name_ar'],'c':0,'p':a['page']}); sm[a['sora']]['c']+=1
meta['suras']=[[sm[s]['n'],sm[s]['c'],sm[s]['p']] for s in range(1,115)]
meta['ap']=[ayah_page[(a['sora'],a['aya_no'])] for a in kf]  # page of each absolute ayah start
meta['wc']=[wordcount[(a['sora'],a['aya_no'])] for a in kf]
del meta['sura']
# compact pages: line string encodings
out=[]
for p in range(1,605):
    pl=[]
    for l in pages[p]:
        if l['k'] in 'hb': pl.append([l['k'],l['s'],l['f'],l['c']])
        else: pl.append([[c-0xF000 if c>=0xF000 else c,f,s,v,k] for c,f,s,v,k in l['w']])
    out.append(pl)
meta['pages']=out
json.dump(meta,open(sys.argv[1],'w'),ensure_ascii=False,separators=(',',':'))
KNOWN={('words',(15,7),8,7),('words',(27,20),12,11),('words',(36,22),8,7)}  # QCF4 splits لوما / مالي into two glyphs
rest=[e for e in errs if e not in KNOWN]
print('unexplained errors:',rest)
if rest: sys.exit(1)
