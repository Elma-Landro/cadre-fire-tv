#!/usr/bin/env python3
"""Build a tiny dependency-free Activity in standard Android DEX 035 format.
The Java equivalent is in MainActivity.java. Only android.* and java.* APIs.
"""
import struct,hashlib,zlib,sys
from pathlib import Path
from collections import defaultdict
import re
def pack(fmt,*v): return struct.pack('<'+fmt,*v)
def u32(x): return pack('I',x)
def pad(n): return (-n)%4
def uleb(i):
 assert 0<=i<=0xffffffff
 return bytes([(i&127)|128])+uleb(i>>7) if i>=128 else bytes([i])
C='Lio/github/elmalandro/cadre/libre/v16/MainActivity;'
A='Landroid/app/Activity;'
V='Landroid/view/View;'
W='Landroid/webkit/WebView;'
S='Landroid/webkit/WebSettings;'
CH='Landroid/webkit/WebChromeClient;'
ST='Ljava/lang/String;'
E='Landroid/view/KeyEvent;'
K='Landroid/os/SystemClock;'
B='Landroid/os/Bundle;'
WC='Landroid/webkit/ValueCallback;'
CTX='Landroid/content/Context;'
WI='Landroid/view/Window;'
L='Lio/github/elmalandro/cadre/libre/v16/LocalClient;'
WEB='Landroid/webkit/WebViewClient;'
AM='Landroid/content/res/AssetManager;'
RES='Landroid/webkit/WebResourceResponse;'
IS='Ljava/io/InputStream;'
H='https://appassets.androidplatform.net/'
F=[(C,W,'screen'),(C,'J','lastBack'),(L,AM,'assets')]
supers={C:A,L:WEB}
M=set()
types=set(x for f in F for x in f[0:2])
strings=set(f[2] for f in F)
defs={}
def shorty(proto):
 return ''.join('L' if len(t)>1 else t for t in proto)
def method(cls,name,ret='V',*args):
 item=(cls,name,(ret,)+args)
 M.add(item); types.update([cls,ret,*args]); strings.update([name,shorty(item[2])])
 return item
class Body:
 def __init__(self,name,reg,ret='V',*args,flags=1,owner=C):
  self.id=method(owner,name,ret,*args)
  self.reg=reg;self.ins=1+len(args);self.flags=flags
  self.out=0;self.ops=[];self.labels={}
  defs[self.id]=self
 def op(self,*words):self.ops.extend(words)
 def label(self,n):self.labels[n]=len(self.ops)
 def branch(self,op,v,label):self.op(op|(v<<8),('target',label,len(self.ops)))
 def const(self,dst,val):
  if -8<=val<=7:self.op(0x12|dst<<8|(val&15)<<12)
  elif -32768<=val<=32767:self.op(0x13|dst<<8,val&65535)
  else:self.op(0x14|dst<<8,val&65535,(val>>16)&65535)
 def text(self,dst,val):strings.add(val);self.op(0x1a|dst<<8,('s',val))
 def new(self,dst,cls):types.add(cls);self.op(0x22|dst<<8,('t',cls))
 def field(self,op,dst,base,field):self.op(op|dst<<8|base<<12,('f',F[field]))
 def call(self,op,regs,cls,name,ret='V',*args):
  ref=method(cls,name,ret,*args)
  assert len(regs)==len(args)+(op!=0x71)
  assert all(0<=reg<self.reg<=16 for reg in regs)
  self.out=max(self.out,len(regs))
  self.op(op|len(regs)<<12,('m',ref),sum(reg<<(4*i) for i,reg in enumerate(regs)))
 def virtual(self,regs,*v):self.call(0x6e,regs,*v)
 def direct(self,regs,*v):self.call(0x70,regs,*v)
 def sup(self,regs,*v):self.call(0x6f,regs,*v)
 def static(self,regs,*v):self.call(0x71,regs,*v)
 def end(self):self.op(0x0e)
 def emit(self,idx):
  words=[]
  for t in self.ops:
   if type(t)==int:w=t
   elif t[0]=='target':
    delta=self.labels[t[1]]-t[2]
    assert delta!=0 and -32768<=delta<=32767
    w=delta&65535
   else:w=idx[t[0]][t[1]]
   words.append(w)
  return pack('HHHHII',self.reg,self.ins,self.out,0,0,len(words))+pack(str(len(words))+'H',*words)
x=Body('<init>',1,flags=0x10001)
x.direct([0],A,'<init>');x.end()
# onCreate: v4=this, v5=state
x=Body('onCreate',6,'V',B,flags=4)
x.sup([4,5],A,'onCreate','V',B)
x.virtual([4],A,'getWindow',WI);x.op(0x000c)
x.const(1,0x480);x.virtual([0,1],WI,'addFlags','V','I')
x.new(0,W);x.direct([0,4],W,'<init>','V',CTX)
x.field(0x5b,0,4,0)
x.const(1,0xff000000);x.virtual([0,1],W,'setBackgroundColor','V','I')
x.const(1,5894);x.virtual([0,1],V,'setSystemUiVisibility','V','I')
x.virtual([0],W,'getSettings',S);x.op(0x010c)
for flag,names in ((1,['setJavaScriptEnabled','setDomStorageEnabled']),(0,['setAllowFileAccess','setAllowContentAccess','setAllowFileAccessFromFileURLs','setAllowUniversalAccessFromFileURLs','setMediaPlaybackRequiresUserGesture'])):
 x.const(2,flag)
 for f in names:x.virtual([1,2],S,f,'V','Z')
x.new(1,CH);x.direct([1],CH,'<init>');x.virtual([0,1],W,'setWebChromeClient','V',CH)
x.new(1,L);x.virtual([4],A,'getAssets',AM);x.op(0x020c)
x.direct([1,2],L,'<init>','V',AM)
x.virtual([0,1],W,'setWebViewClient','V',WEB)
x.virtual([4,0],A,'setContentView','V',V)
x.virtual([0],V,'requestFocus','Z')
x.text(1,H+'index.html')
x.virtual([0,1],W,'loadUrl','V',ST);x.end()
def evaluate(x,regThis,script):
 x.field(0x54,0,regThis,0);x.text(1,script);x.const(2,0)
 x.virtual([0,1,2],W,'evaluateJavascript','V',ST,WC)
# Allow the system keyboard to receive prompt events. Forward remote buttons in the activity.
x=Body('dispatchKeyEvent',6,'Z',E)
x.virtual([5],E,'getKeyCode','I');x.op(0x030a)
for code in [19,20,21,22,23,66,82,85,87,88,89,90,126,127]:
 x.const(2,code);x.branch(0x32,0x23,'remote')
x.sup([4,5],A,'dispatchKeyEvent','Z',E);x.op(0x000a,0x000f)
x.label('remote')
x.virtual([5],E,'getAction','I');x.op(0x010a);x.branch(0x39,1,'done')
x.virtual([5],E,'getRepeatCount','I');x.op(0x010a);x.branch(0x39,1,'done')
x.field(0x54,0,4,0)
x.text(1,'window.fireKey && window.fireKey(')
x.static([3],ST,'valueOf',ST,'I');x.op(0x020c)
x.virtual([1,2],ST,'concat',ST,ST);x.op(0x010c)
x.text(2,')');x.virtual([1,2],ST,'concat',ST,ST);x.op(0x010c);x.const(2,0)
x.virtual([0,1,2],W,'evaluateJavascript','V',ST,WC)
x.label('done');x.const(0,1);x.op(0x000f)
# Back once dismisses the overlay. Double back exits within 1.7 seconds.
x=Body('onBackPressed',7)
x.static([],K,'elapsedRealtime','J');x.op(0x000b)
x.field(0x53,2,6,1)
x.op(0x029c,0x0200)  # sub-long v2, v0, v2
x.op(0x0416,1700) # const-wide/16 v4
x.op(0x0431,0x0402) # cmp-long v4, v2, v4
# Only a Back on an unobstructed player arms the exit title.
x.branch(0x3b,4,'route')
x.field(0x54,2,6,0)
x.virtual([2],W,'getTitle',ST);x.op(0x020c)
x.branch(0x38,2,'route')
x.text(3,'CadreExit')
x.virtual([2,3],ST,'matches','Z',ST);x.op(0x040a)
x.branch(0x39,4,'exit')
x.label('route')
x.field(0x5a,0,6,1);evaluate(x,6,'window.fireKey && window.fireKey(4)');x.end()
x.label('exit');x.virtual([6],A,'finish');x.end()
for n in ['onPause','onResume']:
 x=Body(n,4,flags=4)
 x.sup([3],A,n)
 x.field(0x54,0,3,0)
 x.virtual([0],W,n)
 if n=='onResume':
  x.const(1,5894);x.virtual([0,1],V,'setSystemUiVisibility','V','I')
 evaluate(x,3,'window.cadreLife && window.cadreLife('+('true' if n=='onResume' else 'false')+')')
 x.end()
# A same-origin local WebViewClient. Only files sealed in this package
# are resolved. Asset names are exact matches; the URL never becomes a path.
x=Body('<init>',2,'V',AM,flags=0x10001,owner=L)
x.direct([0],WEB,'<init>');x.field(0x5b,1,0,2);x.end()
x=Body('shouldInterceptRequest',8,RES,W,ST,owner=L) # this=v5, url=v7
x.text(0,H);x.virtual([7,0],ST,'startsWith','Z',ST);x.op(0x010a)
x.branch(0x39,1,'local');x.const(0,0);x.op(0x0011)
x.label('local');x.const(1,len(H));x.virtual([7,1],ST,'substring',ST,'I');x.op(0x010c)
mimes={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml',
       '.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.gif':'image/gif',
       '.mp4':'video/mp4','.webm':'video/webm'}
by_type=defaultdict(list)
base=Path(__file__).resolve().parent.parent/'assets'
for asset in sorted(base.rglob('*')):
 if asset.is_file():
  name=asset.relative_to(base).as_posix()
  assert re.fullmatch(r'[A-Za-z0-9._/-]+',name)
  by_type[mimes[asset.suffix]].append(name)
assert 'index.html' in by_type['text/html']
for mime,assets in sorted(by_type.items()):
 regex='(?:'+'|'.join(map(re.escape,assets))+')'
 x.text(2,regex);x.virtual([1,2],ST,'matches','Z',ST);x.op(0x020a);x.branch(0x38,2,'next'+mime)
 x.text(2,mime)
 if mime.startswith(('text/','application/')) or mime=='image/svg+xml':x.text(3,'UTF-8')
 else:x.const(3,0)
 x.field(0x54,4,5,2);x.virtual([4,1],AM,'open',IS,ST);x.op(0x040c)
 x.new(0,RES);x.direct([0,2,3,4],RES,'<init>','V',ST,ST,IS);x.op(0x0011)
 x.label('next'+mime)
x.new(0,RES);x.text(2,'text/plain');x.text(3,'UTF-8');x.const(4,0)
x.direct([0,2,3,4],RES,'<init>','V',ST,ST,IS);x.op(0x0011)
def build():
 strings.update(types)
 arr={'s':sorted(strings),'t':sorted(types)}
 arr['p']=sorted(set(x[2] for x in M))
 arr['f']=sorted(F,key=lambda m:(m[0],m[2],m[1]))
 arr['m']=sorted(M)
 idx={k:{v:i for i,v in enumerate(tab)} for k,tab in arr.items()}
 ss,tt,pp,ff,mm=(idx[k] for k in 'stpfm')
 offset=112; table=[]; records=[(0,1,0)]
 for i,(k,w) in enumerate(zip('stpfmc',[4,4,12,8,8,32])):
  count=len(supers) if k=='c' else len(arr[k])
  table.extend([count,offset]); records.append((i+1,count,offset));offset+=count*w
 data=bytearray()
 def pos():return offset+len(data)
 def align():data.extend(bytes(pad(pos())))
 def add(v):
  o=pos();data.extend(v);return o
 lists=sorted(set(p[1:] for p in pp if p[1:]))
 records.append((0x1001,len(lists),pos()))
 offsets={():0}
 for p in lists:
  align();offsets[p]=add(u32(len(p))+pack(str(len(p))+'H',*(tt[t] for t in p)))
 align()
 records.append((0x2001,len(defs),pos()));codes={}
 for d in sorted(defs):
  align();codes[d]=add(defs[d].emit(idx))
 records.append((0x2002,len(ss),pos()))
 st=[add(uleb(len(k))+k.encode('ascii')+b'\x00') for k in ss]
 records.append((0x2000,len(supers),pos()));classOffsets={}
 for owner in sorted(supers):
  d=[m for m in sorted(defs) if m[0]==owner]
  direct=[m for m in d if m[1]=='<init>']
  virtual=[m for m in d if m[1]!='<init>']
  fields=sorted((f for f in F if f[0]==owner),key=lambda f:ff[f])
  cls=uleb(0)+uleb(len(fields))+uleb(len(direct))+uleb(len(virtual))
  prev=0
  for f in fields:cls+=uleb(ff[f]-prev)+uleb(2);prev=ff[f]
  for methods in (direct,virtual):
   prev=0
   for m in methods:
    cls+=uleb(mm[m]-prev)+uleb(defs[m].flags)+uleb(codes[m]);prev=mm[m]
  classOffsets[owner]=add(cls)
 align()
 mapOffset=pos();records.append((0x1000,1,mapOffset))
 add(u32(len(records))+b''.join(pack('HHII',t,0,n,o) for t,n,o in records))
 out=bytearray(b'dex\n035\0'+bytes(24)+pack('20I',pos(),112,0x12345678,0,0,mapOffset,*table,len(data),offset))
 for s in st:out+=u32(s)
 for t in tt:out+=u32(ss[t])
 for p in pp:out+=pack('III',ss[shorty(p)],tt[p[0]],offsets[p[1:]])
 for f in ff:out+=pack('HHI',tt[f[0]],tt[f[1]],ss[f[2]])
 for m in mm:out+=pack('HHI',tt[m[0]],pp[m[2]],ss[m[1]])
 for owner in sorted(supers):
  out+=pack('IIIIIIII',tt[owner],1,tt[supers[owner]],0,0xffffffff,0,classOffsets[owner],0)
 assert len(out)==offset
 out+=data;out[12:32]=hashlib.sha1(out[32:]).digest();out[8:12]=u32(zlib.adler32(out[12:]))
 return out
if __name__=='__main__':Path(sys.argv[1]).write_bytes(build())
