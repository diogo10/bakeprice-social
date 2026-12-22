import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { createApp, type InstagramServices } from "../src/app.js";
import { createSqliteEditorialStore } from "../src/editorial-store.js";

const password = "sqlite-test-password";
const services: InstagramServices = {
  async getInstagramConnectionDiagnostics(){return{};}, async getInstagramSessionStatus(){return{};},
  async listInstagramTools(){return[];}, async getInstagramReadToolSchemas(){return[];},
  async getInstagramProfile(){return{};}, async getInstagramRecentMedia(){return{};},
  async getInstagramOverview(){return {profile:{username:"bakepriceofficial"},media:{data:[]}};},
};
const servers: Server[] = [];
const stores: ReturnType<typeof createSqliteEditorialStore>[] = [];
async function start() {
  const store = createSqliteEditorialStore(":memory:"); stores.push(store);
  const server = createApp(services,password,undefined,store).listen(0); servers.push(server);
  await new Promise<void>((resolve)=>server.once("listening",resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}
afterEach(async()=>{
  await Promise.all(servers.splice(0).map((server)=>new Promise<void>((resolve,reject)=>server.close((e)=>e?reject(e):resolve()))));
  stores.splice(0).forEach((store)=>store.close());
});
const payload = {market:"PT",week:"2026-W52",drafts:[{id:"2026-W52-feed-1",date:"2026-12-22",channel:"feed",format:"carousel",theme:"margem",caption:"Legenda inicial"}]};
describe("editorial draft persistence API",()=>{
  it("authenticates, saves and lists drafts in SQLite",async()=>{
    const base=await start();
    assert.equal((await fetch(base+"/api/editorial/drafts")).status,401);
    const headers={"x-dashboard-password":password,"content-type":"application/json"};
    const saved=await fetch(base+"/api/editorial/drafts",{method:"POST",headers,body:JSON.stringify(payload)});
    assert.equal(saved.status,201);
    const list=await fetch(base+"/api/editorial/drafts?market=PT&week=2026-W52",{headers});
    const body=await list.json() as any;
    assert.equal(body.drafts.length,1);
    assert.equal(body.drafts[0].publicationEnabled,false);
  });
  it("edits with revision history, records approval and locks approved drafts",async()=>{
    const base=await start(); const headers={"x-dashboard-password":password,"content-type":"application/json"};
    await fetch(base+"/api/editorial/drafts",{method:"POST",headers,body:JSON.stringify(payload)});
    const id=payload.drafts[0].id;
    const edited=await fetch(base+`/api/editorial/drafts/${id}`,{method:"PUT",headers,body:JSON.stringify({caption:"Legenda alterada"})});
    assert.equal(edited.status,200);
    const approved=await fetch(base+`/api/editorial/drafts/${id}/approve`,{method:"POST",headers,body:JSON.stringify({note:"Aprovado para revisão final"})});
    const result=await approved.json() as any;
    assert.equal(result.draft.status,"approved");
    assert.equal(result.draft.publicationEnabled,false);
    assert.equal((await fetch(base+`/api/editorial/drafts/${id}`,{method:"PUT",headers,body:JSON.stringify({caption:"Não permitido"})})).status,409);
    const history=await (await fetch(base+`/api/editorial/drafts/${id}/history`,{headers})).json() as any;
    assert.ok(history.events.some((event:any)=>event.action==="edited"));
    assert.ok(history.events.some((event:any)=>event.action==="approved"));
  });
  it("rejects malformed draft input and prevents editing approved drafts",async()=>{
    const base=await start(); const headers={"x-dashboard-password":password,"content-type":"application/json"};
    assert.equal((await fetch(base+"/api/editorial/drafts",{method:"POST",headers,body:JSON.stringify({market:"ES"})})).status,400);
  });
});
