#!/usr/bin/env python3
"""Build a signed Fire TV APK from an existing DEX and a directory of assets.

Needs Python 3.10+, cryptography, Pillow and the openssl command.
The private signing key must stay outside the assets and distribution.
This small fixed-format packager uses no SDK. It verifies the container,
not the Android runtime behaviour or bytecode of the supplied DEX.
"""
import argparse
import base64
import datetime as dt
import hashlib
import io
import os
from pathlib import Path
import struct
import subprocess
import tempfile
import zipfile

from PIL import Image, ImageDraw, ImageFont
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization as ser
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.serialization import pkcs7
from cryptography.x509.oid import NameOID

APP = 'io.github.elmalandro.cadre.libre.v16'
ANDROID = 'http://schemas.android.com/apk/res/android'
NONE = 0xffffffff
ICON, BANNER = 0x7f010000, 0x7f010001
PATHS = ('res/drawable-nodpi/icon.png', 'res/drawable-nodpi/banner.png')
MAGIC = b'APK Sig Block 42'
V2, RSA256 = 0x7109871a, 0x0103
DER = ser.Encoding.DER
SPKI = ser.PublicFormat.SubjectPublicKeyInfo

def check(val, msg):
    if not val:
        raise ValueError(msg)

def enc(fmt, *args): return struct.pack('<' + fmt, *args)
def u32(*args): return enc('I' * len(args), *args)
def u64(n): return enc('Q', n)
def read32(buf, pos): return struct.unpack_from('<I', buf, pos)[0]
def lp(buf): return u32(len(buf)) + buf
def digest(b): return hashlib.sha256(b).digest()
def b64(b): return base64.b64encode(digest(b)).decode('ascii')

def chunk(tag, head, body=b''):
    size = 8 + len(head)
    return enc('HHI', tag, size, size + len(body)) + head + body

def strings(items):
    data = bytearray()
    offsets = []
    for value in items:
        offsets.append(len(data))
        s = value.encode('utf-16le')
        data += enc('H', len(s) // 2) + s + b'\0\0'
    data += bytes(-len(data) % 4)
    header = u32(len(items), 0, 0, 28 + 4 * len(items), 0)
    return chunk(1, header, u32(*offsets) + data)

def manifest():
    ids = {
        'theme': 0x01010000, 'label': 0x01010001, 'icon': 0x01010002,
        'name': 0x01010003, 'exported': 0x01010010,
        'screenOrientation': 0x0101001e, 'minSdkVersion': 0x0101020c,
        'versionCode': 0x0101021b, 'versionName': 0x0101021c,
        'targetSdkVersion': 0x01010270, 'allowBackup': 0x01010280,
        'required': 0x0101028e,
        'hardwareAccelerated': 0x010102d3, 'banner': 0x010103f2,
        'usesCleartextTraffic': 0x010104ec,
    }
    pool = list(ids)
    def ix(s):
        if s not in pool:
            pool.append(s)
        return pool.index(s)
    prefix, ns = ix('android'), ix(ANDROID)
    nodes, stack = [], []
    def node(tag, payload):
        nodes.append(chunk(tag, u32(1 + len(nodes), NONE), payload))
    def start(tag, **attrs):
        stack.append(tag)
        items = []
        for k, v in sorted(attrs.items(), key=lambda p: ids.get(p[0], NONE)):
            raw = NONE
            if type(v) is str:
                typ, n = 3, ix(v)
                raw = n
            elif type(v) is bool:
                typ, n = 0x12, NONE if v else 0
            elif type(v) is int:
                typ, n = 0x10, v
            else:
                typ, n = v
            items.append(enc('IIIHBBI', ns if k in ids else NONE, ix(k),
                             raw, 8, 0, typ, n))
        node(0x102, enc('IIHHHHHH', NONE, ix(tag), 20, 20, len(items),
                        0, 0, 0) + b''.join(items))
    def end():
        node(0x103, u32(NONE, ix(stack.pop())))
    def empty(tag, **kw):
        start(tag, **kw)
        end()
    node(0x100, u32(prefix, ns))
    start('manifest', package=APP, versionCode=9, versionName='1.8')
    empty('uses-sdk', minSdkVersion=25, targetSdkVersion=28)
    empty('uses-permission', name='android.permission.INTERNET')
    empty('uses-feature', name='android.hardware.touchscreen', required=False)
    empty('uses-feature', name='android.software.leanback', required=False)
    # Framework Theme.Holo.NoActionBar.Fullscreen.
    start('application', label='Cadre Libre 1.8', icon=(1, ICON), banner=(1, BANNER),
          theme=(1, 0x0103006d), allowBackup=False, hardwareAccelerated=True,
          usesCleartextTraffic=False)
    start('activity', name=APP + '.MainActivity', exported=True,
          screenOrientation=0, icon=(1, ICON), banner=(1, BANNER))
    start('intent-filter')
    empty('action', name='android.intent.action.MAIN')
    for cat in ['LEANBACK_LAUNCHER', 'LAUNCHER']:
        empty('category', name='android.intent.category.' + cat)
    while stack:
        end()
    node(0x101, u32(prefix, ns))
    return chunk(3, b'', strings(pool) + chunk(0x180, b'', u32(*ids.values()))
                 + b''.join(nodes))

def resources():
    types, keys = strings(['drawable']), strings(['icon', 'banner'])
    name = APP.encode('utf-16le').ljust(256, b'\0')
    ph = u32(127) + name + u32(288, 1, 288 + len(types), 2, 0)
    spec = chunk(0x202, u32(1, 2), u32(0x40000000, 0x40000000))
    # ResTable_config with DENSITY_NONE for nodpi.
    config = u32(52) + bytes(10) + enc('H', 0xffff) + bytes(36)
    entries = b''.join(enc('HHIHBBI', 8, 2, i, 8, 0, 3, i) for i in range(2))
    table = chunk(0x201, u32(1, 2, 20 + len(config) + 8) + config,
                  u32(0, 16) + entries)
    package = chunk(0x200, ph, types + keys + spec + table)
    return chunk(2, u32(1), strings(PATHS) + package)

def icon(wide):
    # Draw the application mark at 4x resolution, with an inset mount.
    w, h = (320, 180) if wide else (192, 192)
    img = Image.new('RGB', (4*w, 4*h), '#132927')
    d = ImageDraw.Draw(img)
    ox, oy, z = (25, 45, 3.6) if wide else (26, 26, 5.6)
    def xy(x, y): return (round(4*(ox+z*x)), round(4*(oy+z*y)))
    d.rectangle([xy(0, 0), xy(25, 25)], fill='#f8edd1')
    d.rectangle([xy(1.7, 1.7), xy(23.3, 23.3)], fill='#183c3b')
    d.ellipse([xy(12.8, 4), xy(20.3, 11.5)], fill='#ffb864')
    d.polygon([xy(3.5, 15.3),xy(9, 9.5),xy(21.5,21.5),xy(3.5,21.5)],fill='#62bda6')
    d.polygon([xy(8,21.5),xy(17,13),xy(21.5,17),xy(21.5,21.5)],fill='#f8edd1')
    if wide:
        try:
            font = ImageFont.truetype('DejaVuSans.ttf', 202)
        except OSError:
            font = ImageFont.load_default(size=202)
        d.text((526, 360), 'Cadre', font=font, anchor='lm', fill='#f8edd1')
    dest = io.BytesIO()
    img.resize((w,h), Image.Resampling.LANCZOS).save(dest, 'PNG', optimize=True)
    return dest.getvalue()

def identity(path):
    if path.exists():
        key = ser.load_pem_private_key(path.read_bytes(), password=None)
        check(isinstance(key, rsa.RSAPrivateKey) and key.key_size >= 2048,
              'Expected an RSA key of at least 2048 bits')
    else:
        key = rsa.generate_private_key(public_exponent=65537, key_size=4096)
        path.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, 'wb') as fp:
            fp.write(key.private_bytes(ser.Encoding.PEM, ser.PrivateFormat.PKCS8,
                                       ser.NoEncryption()))
    # Keep certificate and fingerprint stable across rebuilds with the same key.
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Cadre')])
    num = int.from_bytes(digest(key.public_key().public_bytes(DER, SPKI))[:19], 'big')
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name)
            .public_key(key.public_key()).serial_number(num or 1)
            .not_valid_before(dt.datetime(2020,1,1,tzinfo=dt.timezone.utc))
            .not_valid_after(dt.datetime(2059,1,1,tzinfo=dt.timezone.utc))
            .sign(key, hashes.SHA256()))
    return key, cert

def record(name, data):
    raw = b'Name: ' + name.encode()
    lines = [raw[:70]]
    for pos in range(70, len(raw), 69):
        lines.append(b' ' + raw[pos:pos+69])
    return b'\r\n'.join(lines) + b'\r\nSHA-256-Digest: ' + b64(data).encode() + b'\r\n\r\n'

def jar_files(payload):
    chunks = {n:record(n, data) for n, data in payload.items()}
    head = b'Manifest-Version: 1.0\r\nCreated-By: Cadre\r\n\r\n'
    mf = head + b''.join(chunks.values())
    sf = (b'Signature-Version: 1.0\r\nCreated-By: Cadre\r\nX-Android-APK-Signed: 2\r\n'
          + b'SHA-256-Digest-Manifest: ' + b64(mf).encode() + b'\r\n\r\n'
          + b''.join(record(n, b) for n,b in chunks.items()))
    return mf, sf

def zip_v1(payload, key, cert):
    mf, sf = jar_files(payload)
    sig = (pkcs7.PKCS7SignatureBuilder().set_data(sf).add_signer(cert,key,hashes.SHA256())
           .sign(DER,[pkcs7.PKCS7Options.Binary, pkcs7.PKCS7Options.DetachedSignature,
                      pkcs7.PKCS7Options.NoAttributes]))
    files = {'META-INF/MANIFEST.MF':mf, 'META-INF/CADRE.SF':sf,
             'META-INF/CADRE.RSA':sig, **payload}
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, 'w', allowZip64=False) as z:
        for name, blob in files.items():
            zi = zipfile.ZipInfo(name, date_time=(2026,1,1,0,0,0))
            zi.external_attr = 0o100644 << 16
            pad = -(stream.tell() + 30 + len(name.encode()) + 6) % 4
            zi.extra = enc('HHH', 0xd935, 2+pad, 4) + bytes(pad)
            z.writestr(zi, blob, compress_type=(zipfile.ZIP_DEFLATED if name.startswith('assets/') and name.endswith(('.html','.js','.css','.svg')) else zipfile.ZIP_STORED))
    return stream.getvalue()

def apk_hash(*sections):
    parts = []
    for section in sections:
        for i in range(0,len(section),1048576):
            parts.append(digest(b'\xa5' + lp(section[i:i+1048576])))
    return digest(b'\x5a' + u32(len(parts)) + b''.join(parts))

def v2(data, key, cert):
    front = read32(data, len(data)-6)
    total = apk_hash(data[:front], data[front:-22], data[-22:])
    signed = lp(lp(u32(RSA256)+lp(total))) + lp(lp(cert.public_bytes(DER))) + lp(b'')
    sig = key.sign(signed, padding.PKCS1v15(), hashes.SHA256())
    signer = lp(signed) + lp(lp(u32(RSA256)+lp(sig))) + lp(key.public_key().public_bytes(DER,SPKI))
    pair = u32(V2) + lp(lp(signer))
    size = u64(len(pair) + 32)
    block = size + u64(len(pair)) + pair + size + MAGIC
    return data[:front] + block + data[front:-6] + u32(front + len(block)) + data[-2:]

def fields(data, n):
    result = []
    pos = 0
    for _ in range(n):
        length = read32(data, pos)
        pos += 4
        result.append(data[pos:pos+length])
        pos += length
    check(pos == len(data), 'Unexpected field size')
    return result

def one(data): return fields(data, 1)[0]

def verify(data):
    """Check all v1 entries through OpenSSL, then parse the v2 block independently."""
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        check(z.testzip() is None, 'Invalid ZIP CRC')
        check(len(z.namelist()) == len(set(z.namelist())), 'Duplicate entry')
        for f in z.infolist():
            n, m = struct.unpack_from('<HH', data, f.header_offset + 26)
            check((f.header_offset + 30 + n + m) % 4 == 0, 'Unaligned entry')
        payload = {n:z.read(n) for n in z.namelist() if not n.startswith('META-INF/')}
        mf, sf = jar_files(payload)
        check(mf == z.read('META-INF/MANIFEST.MF'), 'Wrong manifest digest')
        check(sf == z.read('META-INF/CADRE.SF'), 'Wrong signature file')
        der = z.read('META-INF/CADRE.RSA')
    with tempfile.TemporaryDirectory() as d:
        path = Path(d, 'CADRE.SF')
        path.write_bytes(sf)
        subprocess.run(['openssl','cms','-verify','-binary','-inform','DER',
                        '-noverify','-content',str(path),'-out',os.devnull],
                       input=der, check=True, capture_output=True)
    check(data[-22:-18] == b'PK\x05\x06' and data[-2:] == b'\0\0', 'EOCD')
    offset = read32(data, len(data)-6)
    check(offset + read32(data,len(data)-10) == len(data)-22, 'Central directory')
    check(data[offset-16:offset] == MAGIC, 'v2 magic')
    size = int.from_bytes(data[offset-24:offset-16], 'little')
    start = offset - size - 8
    block = data[start:offset]
    first, pair, tag = struct.unpack_from('<QQI', block)
    check(first == size and pair + 40 == len(block) and tag == V2, 'v2 sizes')
    signed, signatures, pubkey = fields(one(one(block[20:-24])),3)
    digests, certs, attrs = fields(signed,3)
    cert = x509.load_der_x509_certificate(one(certs))
    check(not attrs and cert.public_key().public_bytes(DER,SPKI)==pubkey, 'v2 public key')
    check(pkcs7.load_der_pkcs7_certificates(der)==[cert], 'v1/v2 signer mismatch')
    cert.verify_directly_issued_by(cert)
    check(read32(one(digests),0)==read32(one(signatures),0)==RSA256, 'v2 algorithm')
    cert.public_key().verify(one(one(signatures)[4:]),signed,padding.PKCS1v15(),hashes.SHA256())
    eocd = data[-22:-6]+u32(start)+data[-2:]
    parts = bytearray()
    for part in (data[:start],data[offset:-22],eocd):
        while part:
            piece,part = part[:1<<20],part[1<<20:]
            parts.extend(digest(enc('BI',165,len(piece))+piece))
    expected = digest(enc('BI',90,len(parts)//32)+parts)
    check(one(one(digests)[4:])==expected, 'v2 digest')
    return digest(one(certs)).hex()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ['dex','assets','out','key']:
        parser.add_argument('--'+name, type=Path, required=True)
    a = parser.parse_args()
    check(a.assets.is_dir(), 'Missing assets directory')
    for f in [a.out,a.key,a.dex]:
        check(not f.resolve().is_relative_to(a.assets.resolve()), 'Keep build files outside assets')
    check(len({x.resolve() for x in (a.out,a.key,a.dex)})==3,'Paths must differ')
    dex = a.dex.read_bytes()
    check(dex.startswith(b'dex\n'), 'Invalid DEX header')
    files = {'AndroidManifest.xml':manifest(), 'classes.dex':dex,
             'resources.arsc':resources(), PATHS[0]:icon(False), PATHS[1]:icon(True)}
    for f in sorted(a.assets.rglob('*')):
        check(not f.is_symlink(), 'No symlinks in assets')
        if not f.is_file():
            continue
        name = f.relative_to(a.assets).as_posix()
        check(not any(c in name for c in '\n\r\\') and
              f.suffix.lower() not in ('.pem','.key','.jks','.keystore','.p12'),
              'Invalid asset ' + name)
        files['assets/'+name] = f.read_bytes()
    for notice in ('LICENSE','NOTICE'):
        files['assets/'+notice+'.txt'] = (Path(__file__).resolve().parents[1] / notice).read_bytes()
    key, cert = identity(a.key)
    apk = v2(zip_v1(files,key,cert),key,cert)
    fingerprint = verify(apk)
    a.out.parent.mkdir(parents=True,exist_ok=True)
    a.out.write_bytes(apk)
    print(f'{a.out} ({len(apk)} bytes), ZIP + v1 + v2 verified')
    print('Certificate SHA256',fingerprint)
    print('APK SHA256',digest(apk).hex())

if __name__ == '__main__':
    main()
