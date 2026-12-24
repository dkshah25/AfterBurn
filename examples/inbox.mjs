import {createServer} from "node:http"
import {readFileSync} from "node:fs"
import {createHash} from "node:crypto"
const page=readFileSync(new URL("inbox.html",import.meta.url))
const build=createHash("sha256").update(page).digest("hex")
const server=createServer((req,res)=>{
 res.setHeader('X-Afterburn-Build',build)
 res.setHeader('Content-Type','text/html; charset=utf-8')
 if(req.url==='/missing')return res.writeHead(404).end('Missing')
 res.end(page)
})
server.listen(Number(process.argv[2]??4286),'127.0.0.1',()=>console.log("Inbox ready",build))
process.on('SIGTERM',()=>server.close())
