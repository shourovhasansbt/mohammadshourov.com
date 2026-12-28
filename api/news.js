export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  try{
    const r=await fetch('https://www.jamuna.tv/',{headers:{'User-Agent':'Mozilla/5.0'}});
    const html=await r.text();
    const heads=[...html.matchAll(/<h[234][^>]*>(.*?)<\/h[234]>/gis)]
      .map(m=>m[1].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim())
      .filter(t=>t.length>15);
    const uniq=[...new Set(heads)].slice(0,20);
    res.setHeader('Cache-Control','s-maxage=300');
    res.status(200).json({ok:true,headlines:uniq});
  }catch(e){res.status(500).json({ok:false,error:String(e)})}
}
