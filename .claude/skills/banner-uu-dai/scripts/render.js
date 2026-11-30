const {chromium}=require('playwright');
(async()=>{
 const px=process.env.HTTPS_PROXY||process.env.https_proxy;
 const b=await chromium.launch(px?{proxy:{server:px}}:{});
 const p=await b.newPage({viewport:{width:1200,height:1200},deviceScaleFactor:+process.argv[3]||1,ignoreHTTPSErrors:true});
 await p.goto('file://'+process.cwd()+'/banner.html',{waitUntil:'networkidle'});
 await p.evaluate(()=>document.fonts.ready);
 console.log(await p.evaluate(()=>[...document.fonts].map(f=>f.family+':'+f.status).filter((v,i,a)=>a.indexOf(v)==i).join(' ')));
 await p.screenshot({path:process.argv[2]});
 await b.close();
})();
