import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
export function shop(pricing = "demo/pricing.json") {
  return createServer((req, res) => {
    try {
      const discount = JSON.parse(readFileSync(pricing, "utf8")).SAVE20;
      if (![0, 20].includes(discount)) throw Error();
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(`<!doctype html><html lang=en><meta name="viewport" content="width=device-width"><title>Fieldwork / Checkout</title>
<style>*{box-sizing:border-box}body{margin:0;background:#eeefe9;color:#213834;font:16px system-ui;display:grid;place-items:center;min-height:100vh}main{width:min(460px,95vw);background:white;padding:32px;border-radius:20px;box-shadow:0 16px 60px #24362c12}small{letter-spacing:.16em;color:#486557;font-weight:bold}h1{margin:10px 0 24px;letter-spacing:-1px}section,div{display:flex;align-items:center;gap:12px}section{background:#f5f6f1;padding:18px;border-radius:12px;margin-bottom:24px}i{background:repeating-linear-gradient(60deg,#273e38 0 7px,#d6ef78 7px 10px);width:48px;height:60px;border-radius:4px}strong{margin-left:auto}input,button{padding:14px;font:inherit;border-radius:9px;border:1px solid #abb6ad;min-width:0;flex:1}button{background:#193d35;color:white;border:none;cursor:pointer}div{margin-top:8px}div button{flex:none}main>button{width:100%}h2{border-top:1px solid #ddd;padding-top:18px}p{color:#496458}</style>
<main><small>FIELDWORK &nbsp; / &nbsp; SUPPLY CO.</small><h1>Checkout</h1><section><i></i>Studio journal × 2<strong>$100.00</strong></section>
<label for="code">Discount code</label><div><input id="code"><button id="apply">Apply</button></div>
<p role="status">Try SAVE20 for 20% off</p><h2>Total $100.00</h2><button id="confirmOrder">Confirm order</button></main>
<script>
let amount=100;
document.querySelector('#apply').onclick=()=>{
const valid=document.querySelector('#code').value==='SAVE20';
amount=100-(valid?${discount}:0);
document.querySelector('p').textContent=valid?'SAVE20 applied':'Unknown code';
document.querySelector('h2').textContent='Total $'+amount.toFixed(2);
if(valid&&amount===100)console.error('Coupon accepted without a discount')
}
document.querySelector('#confirmOrder').onclick=()=>{
location.hash='receipt';
document.querySelector('main').textContent='Order confirmed · $'+amount.toFixed(2)
}
</script></html>`);
    } catch {
      res
        .writeHead(500)
        .end("Check demo/pricing.json (SAVE20 must be 0 or 20)");
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = shop().listen(4173, "127.0.0.1", () =>
    console.log("Fieldwork checkout http://127.0.0.1:4173 • Ctrl+C to stop"),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      server.close();
      server.closeAllConnections();
    });
}
