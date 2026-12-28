export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  const headers={
    'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language':'bn-BD,bn;q=0.9,en;q=0.8',
    'Referer':'https://www.google.com/'
  };
  const clean=s=>s.replace(/<[^>]+>/g,' ')
    .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"')
    .replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
    .replace(/\s+/g,' ').trim();
  const urls=['https://www.jamuna.tv/','https://jamuna.tv/'];
  let debug=[];
  for(const url of urls){
    try{
      const r=await fetch(url,{headers,redirect:'follow'});
      const html=await r.text();
      debug.push({url,status:r.status,size:html.length});
      if(!r.ok||html.length<5000)continue;
      let heads=[];
      // h2/h3/h4 headlines
      heads.push(...[...html.matchAll(/<h([234])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map(m=>clean(m[2])));
      // anchor title attributes (many news sites put headline there)
      heads.push(...[...html.matchAll(/<a\b[^>]*\btitle="([^"]{15,160})"/gi)].map(m=>clean(m[1])));
      // JSON-LD headline fields
      heads.push(...[...html.matchAll(/"headline"\s*:\s*"([^"]{15,160})"/g)].map(m=>clean(m[1])));
      const uniq=[...new Set(heads.filter(t=>t.length>=15&&t.length<=160&&!/সব$/.test(t)))].slice(0,20);
      if(uniq.length>=3){
        res.setHeader('Cache-Control','s-maxage=300');
        return res.status(200).json({ok:true,headlines:uniq});
      }
    }catch(e){debug.push({url,error:String(e)})}
  }
  res.status(200).json({ok:false,headlines:[],debug});
}
