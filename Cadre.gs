/*
 * Cadre — passerelle privée Google Apps Script, moteur V8.
 * Lectures Drive et Alchemy facultatif. Ne jamais journaliser la requête.
 * Depuis l'éditeur, exécuter initialiserCadre une fois, puis lire CLE_CADRE
 * dans les propriétés du script. Voir DRIVE.txt.
 */
const RACINE_ = PropertiesService.getScriptProperties().getProperty('DOSSIER_CADRE') || '';
const INVENTAIRE_ = 'Inventaire.csv';
const ID_ = /^[A-Za-z0-9_-]{10,180}$/;
const CLE_ = /^[0-9a-f]{64}$/;
const IMAGE_ = /^image\/(?:jpeg|png|gif|webp|svg\+xml)$/;
const DOSSIER_ = 'application/vnd.google-apps.folder';
const MAX_OCTETS_ = 4000000;
const MAX_PIXELS_ = 13000000;

function initialiserCadre() {
  racine_();
  const verrou = LockService.getScriptLock();
  verrou.waitLock(5000);
  try {
    const props = PropertiesService.getScriptProperties();
    if (!props.getProperty('CLE_CADRE')) {
      const cle = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
      if (!CLE_.test(cle)) throw new Error('Initialisation impossible.');
      props.setProperty('CLE_CADRE', cle);
    }
  } finally { verrou.releaseLock(); }
}

function racine_() {
  if (!ID_.test(RACINE_)) throw new Error('Définis DOSSIER_CADRE dans les propriétés du script.');
  const d = DriveApp.getFolderById(RACINE_);
  if (d.getId() !== RACINE_ || d.isTrashed()) throw new Error('Dossier indisponible.');
  return d;
}

function json_(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

function refus_() { return json_({ok:false, error:'Accès refusé.'}); }
function doGet() { return refus_(); }

function autorise_(cle) {
  if (typeof cle !== 'string' || !CLE_.test(cle)) return false;
  const attendue = PropertiesService.getScriptProperties().getProperty('CLE_CADRE');
  if (!attendue || !CLE_.test(attendue)) return false;
  let diff = 0;
  for (let i=0; i<64; i++) diff |= cle.charCodeAt(i) ^ attendue.charCodeAt(i);
  return diff === 0;
}

function doPost(e) {
  try {
    const post = e && e.postData;
    if (!post || !/^text\/plain(?:\s*;|$)/i.test(post.type || '') ||
        typeof post.contents !== 'string' || post.contents.length > 3000) return refus_();
    const req = JSON.parse(post.contents);
    if (!req || !autorise_(req.key)) return refus_();
    if (req.op === 'alchemy') return json_(pageAlchemy_(req));
    if (req.op === 'list') {
      const report={heic:0}, items=liste_(report);
      return json_(report.heic ? {ok:true,items,heic:report.heic} : {ok:true,items});
    }
    if (req.op === 'image' && typeof req.id === 'string' && ID_.test(req.id) &&
        typeof req.preview === 'boolean') return json_(image_(req.id,req.preview));
    return json_({ok:false,error:'Requête invalide.'});
  } catch (_) {
    return json_({ok:false,error:'Ressource indisponible.'});
  }
}

// Requêtes sortantes exclusivement vers Google. Ne suivre aucune redirection
// avec un jeton OAuth. La réponse brute ne franchit pas la passerelle.
function google_(url) {
  if (!/^https:\/\/(?:www\.googleapis\.com\/drive\/v3\/files|(?:lh[0-9]+\.)?(?:googleusercontent\.com|ggpht\.com)\/)/.test(url)) return null;
  try {
    const r=UrlFetchApp.fetch(url,{method:'get',headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},
      followRedirects:false,muteHttpExceptions:true});
    return r.getResponseCode()===200 ? r : null;
  } catch (_) { return null; }
}

function texte_(s) {
  return String(s || '').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,200);
}

// Le CSV n'accorde aucun droit ni accès à un fichier. Il enrichit uniquement
// les identifiants découverts pendant le parcours de la racine.
function cartels_(racine) {
  const index = new Map();
  try {
    const it = racine.getFilesByName(INVENTAIRE_);
    if (!it.hasNext()) return index;
    const csv = it.next();
    if (it.hasNext() || csv.isTrashed() || csv.getMimeType() !== 'text/csv' || csv.getSize()>4000000) return index;
    const lignes = Utilities.parseCsv(csv.getBlob().getDataAsString('UTF-8').replace(/^\uFEFF/,''),';');
    const entete = lignes.shift();
    const cols = ['Lien Drive','Titre','Collection','Réseau','Galerie'].map(n=>entete.indexOf(n));
    if (cols.some(i=>i<0)) return index;
    lignes.forEach(l=>{
      const [lien,title,collection,chain,g]=cols.map(i=>l[i] || '');
      const m = /^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)\//.exec(lien);
      if (!m || !ID_.test(m[1])) return;
      const item=index.get(m[1]) || {title:texte_(title),collection:texte_(collection),chain:texte_(chain),galleries:[]};
      const field=n=>texte_(l[entete.indexOf(n)]);
      item.artist=field('Artiste');item.year=field('Année');item.token=field('Token');
      item.contract=field('Contrat');item.onchain=/^(oui|1|true)$/i.test(field('On-chain'));
      item.w=Number(field('Largeur'))||0;item.h=Number(field('Hauteur'))||0;
      g.split(' / ').map(texte_).forEach(n=>{if(n && !item.galleries.includes(n)) item.galleries.push(n);});
      index.set(m[1],item);
    });
  } catch (_) { index.clear(); }
  return index;
}

function heif_(mime,name) {
  return /^image\/hei[cf](-sequence)?$/i.test(mime) || /\.hei[cf]$/i.test(name);
}
function liste_(report) {
  const racine=racine_(), index=cartels_(racine);
  const items=[], vus=new Set(), pile=[{id:RACINE_,nom:'',chaine:''}];
  let api=true;
  while (pile.length) {
    const d=pile.pop();
    if (vus.has(d.id)) continue;
    vus.add(d.id);
    let lignes=api ? enfantsRapides_(d.id) : null;
    if (!lignes) {api=false; lignes=enfantsDrive_(d.id);}
    lignes.forEach(f=>{
      if (!ID_.test(f.id) || vus.has(f.id) || f.trashed ||
          !Array.isArray(f.parents) || f.parents.length!==1 || f.parents[0]!==d.id) return;
      if (f.mimeType===DOSSIER_) {
        pile.push({id:f.id,nom:texte_(f.name),chaine:d.chaine || texte_(f.name)});
        return;
      }
      if (heif_(f.mimeType,f.name)) {if(report)report.heic++;return;}
      if (!IMAGE_.test(f.mimeType) || !(Number(f.size)>0)) return;
      vus.add(f.id);
      const c=index.get(f.id) || {};
      items.push({id:f.id,title:c.title || texte_(f.name).replace(/\.[^.]+$/,''),
        collection:c.collection || d.nom,chain:c.chain || d.chaine,galleries:c.galleries || [],
        artist:c.artist,year:c.year,token:c.token,contract:c.contract,onchain:c.onchain,w:c.w,h:c.h,
        size:Number(f.size),mime:f.mimeType,version:String(Date.parse(f.modifiedTime) || 0)+'-'+String(f.size)});
    });
  }
  items.sort((a,b)=>a.collection.localeCompare(b.collection) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return items;
}

function enfantsRapides_(id) {
  // Dossiers déjà validés. Pagination complète, repli sur DriveApp si
  // l’API Drive v3 n’est pas activée dans le projet Google Cloud.
  const base='https://www.googleapis.com/drive/v3/files?pageSize=1000&spaces=drive&q='+
    encodeURIComponent("'"+id+"' in parents and trashed = false")+
    '&fields='+encodeURIComponent('nextPageToken,incompleteSearch,files(id,name,mimeType,parents,size,modifiedTime,trashed)');
  const liste=[], pages=new Set();
  let page='';
  do {
    if (pages.has(page)) return null;
    pages.add(page);
    const r=google_(base+(page?'&pageToken='+encodeURIComponent(page):''));
    if (!r) return null;
    const obj=JSON.parse(r.getContentText());
    if (obj.incompleteSearch || !Array.isArray(obj.files)) return null;
    obj.files.forEach(f=>liste.push(f));
    page=obj.nextPageToken || '';
  } while (page);
  return liste;
}

function enfantsDrive_(id) {
  const d=DriveApp.getFolderById(id);
  if (d.isTrashed()) return [];
  const lignes=[], dossiers=d.getFolders(), fichiers=d.getFiles();
  while (dossiers.hasNext()) {
    const s=dossiers.next();
    if (!s.isTrashed()) lignes.push({id:s.getId(),name:s.getName(),parents:[id],mimeType:DOSSIER_});
  }
  while (fichiers.hasNext()) {
    const f=fichiers.next(), mime=f.getMimeType();
    if ((IMAGE_.test(mime)||heif_(mime,f.getName())) && !f.isTrashed()) lignes.push({id:f.getId(),name:f.getName(),
      parents:[id],mimeType:mime,size:f.getSize(),modifiedTime:f.getLastUpdated().toISOString()});
  }
  return lignes;
}

function dansCadre_(f) {
  // Aucun chemin issu du client, du CSV ou d'un raccourci n'est suivi.
  // Une photo déplacée depuis le dernier listing doit cesser d'être lisible.
  const vus=new Set();
  let noeud=f;
  while (true) {
    if (noeud.isTrashed()) return false;
    const id=noeud.getId();
    if (id===RACINE_) return true;
    if (vus.has(id)) return false;
    vus.add(id);
    const parents=noeud.getParents();
    if (!parents.hasNext()) return false;
    noeud=parents.next();
    if (parents.hasNext()) return false;
  }
}

function image_(id,preview) {
  const f=DriveApp.getFileById(id), mime=f.getMimeType();
  if (f.getId()!==id || !IMAGE_.test(mime) || !dansCadre_(f)) throw new Error();
  const taille=Number(f.getSize());
  if (taille>0 && taille<=MAX_OCTETS_ && !preview) {
    const a=f.getBlob().getBytes();
    if (a.length===taille && dimensionsOk_(a,mime)) return paquet_(mime,a,false);
  }
  const r=google_('https://www.googleapis.com/drive/v3/files/'+id+'?fields=thumbnailLink');
  if (r) {
    const u=JSON.parse(r.getContentText()).thumbnailLink || '';
    if (/^https:\/\/(?:lh[0-9]+\.)?(?:googleusercontent\.com|ggpht\.com)\//.test(u)) {
      // La substitution du suffixe de taille est une optimisation facultative.
      const hd=u.replace(/=s\d+(?=[-?&]|$)/,'=s1920');
      const reponse=google_(hd);
      if (reponse) {
        const p=apercu_(reponse.getBlob());
        if (p) return p;
      }
    }
  }
  const p=apercu_(f.getThumbnail());
  if (p) return p;
  throw new Error();
}

function paquet_(mime,a,preview) {
  return {ok:true,mime:mime,base64:Utilities.base64Encode(a),preview:preview};
}

function apercu_(blob) {
  if (!blob) return null;
  const a=blob.getBytes();
  if (!a.length || a.length>MAX_OCTETS_) return null;
  for (const mime of ['image/jpeg','image/png','image/webp','image/gif']) {
    if (dimensionsOk_(a,mime)) return paquet_(mime,a,true);
  }
  return null;
}

// Lire les en-têtes sans décompresser l'image, même pour les GIF animés.
// Dimensions inconnues ou trop grandes : demander une vignette à Drive.
function dimensionsOk_(a,mime) {
  const b=i=>a[i]&255, le=i=>b(i)+256*b(i+1), be=i=>256*b(i)+b(i+1);
  const tag=(i,s)=>i+s.length<=a.length && s.split('').every((c,j)=>b(i+j)===c.charCodeAt(0));
  const ok=(w,h)=>w>0 && h>0 && w*h<=MAX_PIXELS_;
  if (a.length<10) return false;
  if (mime==='image/png' && a.length>=24 && b(0)===137 && tag(1,'PNG\r\n\x1a\n') && tag(12,'IHDR'))
    return ok(65536*be(16)+be(18),65536*be(20)+be(22));
  if (mime==='image/gif' && (tag(0,'GIF87a') || tag(0,'GIF89a'))) return ok(le(6),le(8));
  if (mime==='image/webp' && tag(0,'RIFF') && tag(8,'WEBP')) {
    if (a.length>=30 && tag(12,'VP8X')) return ok(1+le(24)+65536*b(26),1+le(27)+65536*b(29));
    if (a.length>=30 && tag(12,'VP8 ') && b(23)===157 && le(24)===10753) return ok(le(26)&16383,le(28)&16383);
    if (a.length>=25 && tag(12,'VP8L') && b(20)===47) return ok(1+(le(21)&16383),1+((b(22)>>6)+(b(23)<<2)+((b(24)&15)<<10)));
  }
  if (mime==='image/jpeg' && be(0)===65496) {
    let i=2;
    while (i+8<a.length && b(i)===255) {
      while (i<a.length && b(i)===255) i++;
      const m=b(i++), n=be(i);
      if (m===218 || m===217 || n<2 || i+n>a.length) return false;
      if (m>=192 && m<=207 && m!==196 && m!==200 && m!==204)
        return n>=8 && ok(be(i+5),be(i+3));
      i+=n;
    }
  }
  if (mime==='image/svg+xml') {
    const debut=Utilities.newBlob(a.slice(0,8192)).getDataAsString('UTF-8');
    const t=debut.match(/<svg\b[^>]*>/i);
    if (!t || /<html\b/i.test(debut)) return false;
    const w=t[0].match(/\bwidth\s*=\s*["']([\d.]+)(?:px)?["']/i);
    const h=t[0].match(/\bheight\s*=\s*["']([\d.]+)(?:px)?["']/i);
    if (w && h) return ok(Number(w[1]),Number(h[1]));
    const v=t[0].match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
    if (!v) return true;
    const box=v[1].trim().split(/[\s,]+/).map(Number);
    return box.length===4 && ok(box[2],box[3]);
  }
  return false;
}

const RESEAUX_ALCHEMY_ = {
  Ethereum:'eth-mainnet', Polygon:'polygon-mainnet', Base:'base-mainnet',
  Optimism:'opt-mainnet', Arbitrum:'arb-mainnet'
};

function pageAlchemy_(req) {
  const refus={ok:false,error:'ALCHEMY_ERROR'};
  const config={ok:false,error:'ALCHEMY_CONFIG'};
  try {
    const chain=req.network, cursor=req.cursor===undefined ? '' : req.cursor;
    const curseurValide=s=>typeof s==='string' && s.length<=640 && !/[\x00-\x1f\x7f]/.test(s);
    if (typeof chain!=='string' || !Object.prototype.hasOwnProperty.call(RESEAUX_ALCHEMY_,chain) ||
        !curseurValide(cursor)) return refus;
    const props=PropertiesService.getScriptProperties();
    const cle=(props.getProperty('ALCHEMY_KEY') || '').trim();
    const compte=(props.getProperty('ADRESSE_EVM') || '').trim().toLowerCase();
    if (!/^[a-zA-Z0-9_-]{8,160}$/.test(cle) || !/^0x[0-9a-f]{40}$/.test(compte)) return config;
    const base='https://'+RESEAUX_ALCHEMY_[chain]+'.g.alchemy.com/nft/v3/'+cle+'/getNFTsForOwner';
    const url=base+'?owner='+compte+'&withMetadata=true&pageSize=100&excludeFilters%5B%5D=SPAM'+
      (cursor?'&pageKey='+encodeURIComponent(cursor):'');
    if (url.length>2082) return refus;
    const r=UrlFetchApp.fetch(url,{method:'get',headers:{Accept:'application/json'},escaping:false,
      followRedirects:false,muteHttpExceptions:true});
    const code=r.getResponseCode();
    if (code===429) return {ok:false,error:'ALCHEMY_RATE'};
    if (code===401 || code===403) return config;
    if (code!==200) return refus;
    const page=JSON.parse(r.getContentText());
    if (!page || !Array.isArray(page.ownedNfts) || page.ownedNfts.length>100) return refus;
    const next=page.pageKey==null ? '' : page.pageKey;

    // Un texte ou une URL de métadonnées n’est jamais une instruction. Seule
    // une liste de champs est transmise, jamais une réponse ou erreur brute.
    function sensible(s) {
      let val=s;
      for (let i=0;i<3;i++) {
        const lower=val.toLowerCase();
        if (lower.includes(cle.toLowerCase()) || lower.includes(req.key) || lower.includes(compte) ||
            /opensea|seadn|[?&](?:api[-_]?key|key|token|access_token|auth|signature|x-amz-[^=]+)=/i.test(val))
          return true;
        if (!/%[0-9a-f]{2}/i.test(val)) break;
        try { val=decodeURIComponent(val); } catch (_) { return true; }
      }
      return false;
    }
    if (!curseurValide(next) || sensible(next) || (next && next===cursor)) return refus;
    const champ=s=>typeof s==='string' && s.length<=4096 && !sensible(s) ? texte_(s) : '';
    const media=s=>{
      if (typeof s!=='string' || !s || s.length>2048 || /[\s\\\x00-\x1f\x7f]/.test(s) || sensible(s)) return '';
      s=s.replace(/^ipfs:\/\/(?:ipfs\/)?([a-z0-9]{32,120})(\/|$)/i,'https://ipfs.io/ipfs/$1$2');
      const m=/^https:\/\/([a-z0-9.-]+)\//i.exec(s);
      if (!m || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(m[1]) ||
          /(?:^|\.)(?:localhost|local|internal|g\.alchemy\.com)$/i.test(m[1])) return '';
      return s;
    };
    const items=[];
    for (const nft of page.ownedNfts) {
      if (!nft || !nft.contract || nft.contract.isSpam===true || nft.isSpam===true) continue;
      const contract=nft.contract.address;
      if (typeof contract!=='string' || !/^0x[0-9a-f]{40}$/i.test(contract) || sensible(contract)) continue;
      // Un identifiant ERC-1155 peut dépasser largement la précision de Number.
      let token=nft.tokenId;
      if (Number.isSafeInteger(token)) token=String(token);
      if (typeof token!=='string' || !/^[0-9]{1,78}$/.test(token) || sensible(token)) continue;
      token=token.replace(/^0+(?=\d)/,'');
      const standard=({ERC721:'ERC-721', ERC1155:'ERC-1155', ERC404:'ERC-404'})[nft.tokenType];
      if (typeof standard!=='string') continue;
      const image=nft.image || {}, meta=(nft.raw && nft.raw.metadata) || {};
      const original=media(image.originalUrl) || media(meta.image);
      const url=media(image.cachedUrl) || original || media(image.pngUrl) || media(image.thumbnailUrl);
      if (!url) continue;
      const collection=champ(nft.contract.name) || champ(nft.contract.symbol);
      const title=champ(nft.name) || champ(meta.name) || ((collection || 'NFT')+' #'+token);
      items.push({title,chain,contract:contract.toLowerCase(),token,standard,collection,url,
        fallback:original===url?'':original});
    }
    return {ok:true,items,next};
  } catch (_) { return refus; }
}
