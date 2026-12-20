#!/usr/bin/env python3
"""Independent offline structure, type and behaviour checks for Cadre DEX 035.
Usage: python tools/check_dex.py build/classes.dex assets
Pure Python. This deliberately handles just the instructions used by Cadre.
It does not replace testing on an Android device.
"""
from pathlib import Path
import zlib,struct,hashlib,sys,re
if not __debug__: raise RuntimeError('Assertions required')
raw=Path(sys.argv[1]).read_bytes()
def values(fmt,at): return struct.unpack_from('<'+fmt,raw,at)
def integer(at):return values('I',at)[0]
def readvar(pos):
    n=0
    for i in range(5):
        h=raw[pos+i]
        n|=(h&127)<<(7*i)
        if h<128:return n,pos+i+1
    raise AssertionError('ULEB overflow')
def ordered(a):assert sorted(set(a))==a
assert raw[:8]==b'dex\n035\0' and zlib.adler32(raw[12:])==integer(8)
assert raw[12:32]==hashlib.sha1(raw[32:]).digest()
assert values('5I',32)==(len(raw),112,0x12345678,0,0)
mp=integer(52)
assert mp%4==0 and mp+4+12*integer(mp)==len(raw)
sections={}
prev=-1
for i in range(integer(mp)):
    typ,pad,n,off=values('HHII',mp+4+12*i)
    assert pad==0 and n>0 and typ not in sections and prev<off<len(raw)
    sections[typ]=n,off
    prev=off
assert sections[0]==(1,0) and sections[4096]==(1,mp)
def table(k,fmt):
    n,o=sections[k]
    assert values('II',56+8*(k-1))==(n,o) and o%4==0
    return [values(fmt,o+struct.calcsize('<'+fmt)*i) for i in range(n)]
assert integer(104)+integer(108)==len(raw)
strings=[]
pos=sections[0x2002][1]
for (off,) in table(1,'I'):
    assert off==pos
    size,at=readvar(off)
    txt=raw[at:at+size].decode('ascii')
    assert raw[at+size]==0
    pos=at+size+1
    strings.append(txt)
assert sections[0x2002][0]==len(strings)
ordered(strings)
types=[strings[i]for (i,)in table(2,'I')]
ordered(types)
protos=[]
lists=set()
for s,r,o in table(3,'III'):
    args=()
    if o:
        assert o%4==0
        lists.add(o)
        args=tuple(types[k] for k in values(str(integer(o))+'H',o+4))
    assert 'V' not in args
    p=(types[r],*args)
    assert ''.join(t[0]for t in p)==strings[s]
    protos.append(p)
assert sections[0x1001]==(len(lists),min(lists))
ordered(protos)
fields=[(types[c],strings[s],types[t])for c,t,s in table(4,'HHI')]
methods=[(types[c],strings[s],protos[t])for c,t,s in table(5,'HHI')]
ordered(fields)
ordered(methods)
classes=table(6,'8I')
main='Lio/github/elmalandro/cadre/libre/v16/MainActivity;'
client='Lio/github/elmalandro/cadre/libre/v16/LocalClient;'
webclient='Landroid/webkit/WebViewClient;'
response='Landroid/webkit/WebResourceResponse;'
am='Landroid/content/res/AssetManager;'
origin='https://appassets.androidplatform.net/'
activity='Landroid/app/Activity;'
view='Landroid/view/View;'
web='Landroid/webkit/WebView;'
java='Ljava/lang/String;'
assert len(classes)==2
assert sections[8192]==(2,classes[0][6])
def var():
    global at
    n,at=readvar(at)
    return n
definitions={}
fieldlist=[]
previous=sections[8192][1]
for cl,flags,parent,inter,src,anns,at,static in classes:
    owner=types[cl]
    assert types[parent]=={main:activity,client:webclient}[owner]
    assert flags==1 and not(inter|anns|static) and previous==at
    sf,inf,dm,vm=var(),var(),var(),var()
    assert sf==0 and inf==sum(f[0]==owner for f in fields) and dm==1
    idx=0
    for i in range(inf):
        idx+=var()
        assert fields[idx][0]==owner and var()==2
        fieldlist.append(idx)
    for count in [dm,vm]:
        idx=0
        for j in range(count):
            delta,access,o=var(),var(),var()
            assert j==0 or delta>0
            idx+=delta
            c,name,proto=methods[idx]
            assert c==owner and (owner,name) not in definitions and o%4==0
            assert access==({'<init>':0x10001,'onCreate':4,'onPause':4,'onResume':4}.get(name,1))
            definitions[owner,name]=(o,proto)
    previous=at
assert sorted(fieldlist)==list(range(len(fields)))
assert {n for c,n in definitions if c==main}=={'<init>','onCreate','onPause','onResume','dispatchKeyEvent','onBackPressed'}
assert {n for c,n in definitions if c==client}=={'<init>','shouldInterceptRequest'}
assert definitions[client,'<init>'][1]==('V',am)
assert definitions[client,'shouldInterceptRequest'][1]==(response,web,java)
assert sections[8193]==(len(definitions),min(o for o,p in definitions.values()))
print('Header, map, checksums, indices, class data OK',len(strings),'strings',len(methods),'methods')
for owner,name,p in methods:
    print(' ',owner,name+'('+''.join(p[1:])+')'+p[0])
parentOf={client:webclient,main:activity,activity:'Landroid/content/Context;',web:view}
def kind(x):
    if isinstance(x,str):return java
    if isinstance(x,int):return 'I'
    return x[0]
def compatible(x,t):
    ty=kind(x)
    if t=='Z': return x in (0,1)
    if t.startswith('L') and x==0:return True
    while ty!=t:
        if ty not in parentOf:return False
        ty=parentOf[ty]
    return True
def run(name,key=0,action=0,repeat=0,delta=0,owner=main,url='',armed=False):
    off,proto=definitions[owner,name]
    n,ins,outs,tr,debug,size=values('4H2I',off)
    assert ins==len(proto) and n>=ins and not tr and not debug
    words=values(str(size)+'H',off+16)
    regs=[None]*(n-ins)+[(owner,)]+[(url if t==java else (t,))for t in proto[1:]]
    attrs={'assets':(am,),'screen':(web,),'lastBack':('J',100000-delta)}
    calls=[]
    def put(i,x):
        regs[i]=x
        if kind(x)=='J':regs[i+1]=('high',)
    def lng(i):
        assert regs[i][0]=='J' and regs[i+1]==('high',)
        return regs[i][1]
    result=None
    seen=set()
    pc=0
    while True:
        assert pc not in seen and 0<=pc<size
        seen.add(pc)
        u=words[pc]
        op=u&255
        d=u>>8
        a,b=d&15,d>>4
        arg=words[pc+1] if pc+1<size else None
        width=2
        if op in (0xa,0xb,0xc):
            assert result is not None
            assert op=={'I':10,'J':11}.get(kind(result),12)
            put(d,result)
            result=None
            width=1
        elif op==17:
            assert compatible(regs[d],proto[0])
            return calls,regs[d],attrs
        elif op in (14,15):
            assert (op==14 and proto[0]=='V') or (op==15 and compatible(regs[d],proto[0]))
            return calls,(None if op==14 else regs[d]),attrs
        elif op==18:put(a,b-16 if b>=8 else b);width=1
        elif op==19:put(d,arg if arg<32768 else arg-65536)
        elif op==20:put(d,arg+words[pc+2]*65536);width=3
        elif op==22:put(d,('J',arg))
        elif op==26:put(d,strings[arg])
        elif op==34:put(d,(types[arg],))
        elif op in (0x53,0x54,0x5a,0x5b):
            c,f,t=fields[arg]
            assert compatible(regs[b],c) and (t=='J')==(op in (0x53,0x5a))
            if op in (0x53,0x54):put(a,attrs[f])
            else:
                assert compatible(regs[a],t)
                attrs[f]=regs[a]
        elif op in (0x9c,0x31):
            x,y=lng(arg&255),lng(arg>>8)
            put(d,('J',x-y) if op==0x9c else (x>y)-(x<y))
        elif op==0x38:
            if regs[d]==0:width=arg if arg<32768 else arg-65536
        elif op in (0x32,0x39,0x3a,0x3b):
            ok=(regs[a]==regs[b]) if op==0x32 else ((regs[d]!=0) if op==0x39 else ((regs[d]<0) if op==0x3a else regs[d]>=0))
            if ok:width=arg if arg<32768 else arg-65536
        elif op in range(0x6e,0x72):
            c,f,p=methods[arg]
            expect=p[1:] if op==0x71 else (c,*p[1:])
            assert b==len(expect)<=outs and b<=4 and a==0
            regslist=words[pc+2]
            xs=[regs[(regslist>>(4*k))&15]for k in range(b)]
            assert all(compatible(x,t)for x,t in zip(xs,expect)),(name,pc,c,f,p,xs)
            assert (op==0x70)==(f=='<init>')
            if op==0x6f:assert c==activity
            assert (op==0x71)==(f in ('elapsedRealtime','valueOf'))
            result=None if p[0]=='V' else (p[0],)
            if f=='elapsedRealtime':result=('J',100000)
            if f=='getTitle':result='CadreExit' if armed else 'Cadre'
            if f=='startsWith':result=int(xs[0].startswith(xs[1]))
            if f=='substring':result=xs[0][xs[1]:]
            if f=='matches':result=int(re.fullmatch(xs[1],xs[0]) is not None)
            if f=='getAction':result=action
            if f=='getKeyCode':result=key
            if f=='getRepeatCount':result=repeat
            if f=='dispatchKeyEvent' or f=='requestFocus':result=1
            if f=='valueOf':result=str(xs[0])
            if f=='concat':result=xs[0]+xs[1]
            calls.append((f,xs[1:]))
            width=3
        else:raise AssertionError((name,pc,hex(op)))
        pc+=width
run('<init>')
assert run('<init>',owner=client)[2]['assets']==(am,)
for n in ('onPause','onResume','onCreate'):
    calls,_,attrs=run(n)
    if n=='onCreate':
        assert ('setWebViewClient',[(client,)]) in calls and calls[-1]==('loadUrl',[origin+'index.html'])
    print(n,calls)
for k in [19,20,21,22,23,66,82,85,87,88,89,90,126,127]:
    for a,r in [(0,0),(1,0),(0,1)]:
        calls,result,_=run('dispatchKeyEvent',key=k,action=a,repeat=r)
        assert result==1
        js=[args[0] for f,args in calls if f=='evaluateJavascript']
        assert js==([] if a or r else ['window.fireKey && window.fireKey('+str(k)+')'])
assert run('dispatchKeyEvent',key=4)[0][-1][0]=='dispatchKeyEvent'
for delta in [0,1,1699,1700,1701,100000]:
    assert run('onBackPressed',delta=delta)[0][-1][0]=='evaluateJavascript'
    calls,_,attrs=run('onBackPressed',delta=delta,armed=True)
    assert calls[-1][0]==('finish' if delta<1700 else 'evaluateJavascript'),(delta,calls)
    if delta>=1700:assert attrs['lastBack']==('J',100000)
print('Cadre DEX subset OK. Includes key, release, repeat and double-back simulations.')

assets=Path(sys.argv[2]) if len(sys.argv)>2 else Path('assets')
assert (assets/'index.html').is_file()
mimes={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml',
       '.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.gif':'image/gif',
       '.mp4':'video/mp4','.webm':'video/webm'}
nassets=0
for asset in assets.rglob('*'):
    if not asset.is_file(): continue
    path=asset.relative_to(assets).as_posix()
    calls,res,_=run('shouldInterceptRequest',owner=client,url=origin+path)
    assert res==(response,) and ('open',[path]) in calls,(path,calls[-1])
    charset='UTF-8' if asset.suffix in ('.js','.css','.html','.svg') else 0
    if charset:asset.read_text(encoding=charset)
    assert calls[-1]==('<init>',[mimes[asset.suffix],charset,('Ljava/io/InputStream;',)])
    nassets+=1
print('HTTPS client handles all',nassets,'assets.')
for bad in ['bad.html','index.html?not_valid','../','file:///','art/non_existent.jpg','']:
    calls,res,_=run('shouldInterceptRequest',owner=client,url=origin+bad)
    assert res==(response,) and not any(f=='open' for f,a in calls)
    assert calls[-1]==('<init>',['text/plain','UTF-8',0])
for other in ['https://www.googleapis.com/drive/v3/files/test','https://appassets.androidplatform.net.example.org/index.html','https://example.org/']:
    calls,res,_=run('shouldInterceptRequest',owner=client,url=other)
    assert res==0 and not any(f=='open' for f,a in calls)
print('Unknown local resources and network requests correctly distinguished.')
