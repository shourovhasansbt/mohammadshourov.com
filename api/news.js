export default async function handler(req,res){
  res.setHeader('Access-Control-Allow-Origin','*');
  try{
    const r=await fetch('https://news-api-fs.vercel.app/api/popular');
    const data=await r.json();
    res.setHeader('Cache-Control','s-maxage=300');
    res.status(200).json(data);
  }catch(e){res.status(500).json({success:false,error:String(e)})}
}
