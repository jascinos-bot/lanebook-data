'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: pause } = require('node:timers/promises')
const api = require('./validate.cjs')
const { check } = api
const versions = 'https://ddragon.leagueoflegends.com/api/versions.json'
const labels = {top:'Top', jungle:'Jungle', adc:'Bottom', mid:'Middle'}
const display = {Kaisa:"Kai'Sa", Velkoz:"Vel'Koz", AurelionSol:'Aurelion Sol', MissFortune:'Miss Fortune'}
const points = text => Math.round(Number(text)*100)
const count = text => Number(text.replace(/,/g,''))
function plain(raw){
  return raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<img\b[^>]*?\balt="([^"]+)"[^>]*>/gi,' [$1] ').replace(/<[^>]+>/g,' ')
    .replace(/&#x27;|&#39;|&apos;|’/gi,"'").replace(/&amp;/g,'&').replace(/&nbsp;/g,' ')
    .replace(/\s+/g,' ').trim()
}
function page(raw,id,type,patch){
  const s=plain(raw), name=display[id]||id
  const head=name+' '+(type==='items'?'Items':'Skills')+' for '+labels[api.roster[id]]+', Patch '
  const header=s.split(head)[1]
  check(header && header.match(/^(\d+\.\d+)\b/)?.[1]===patch,id+' '+type+' champion, lane or patch')
  check(s.includes('[Diamond+] Diamond+') && s.includes('All Servers Patch ') && header.includes('Ranked Solo/Duo'),id+' '+type+' filters')
  return header
}
function rows(matches,make,key){
  const map=new Map()
  for (const m of matches) {
    const r=make(m), tag=JSON.stringify(r.choice)
    if (map.has(tag)) check(JSON.stringify(map.get(tag))===JSON.stringify(r),'conflicting '+key+' entries')
    map.set(tag,r)
  }
  const sorted=[...map.values()].sort((a,b)=>b.games-a.games)
  api.validateTable(sorted,key)
  return sorted
}
function parse(id,patch,items,skills){
  const a=page(items,id,'items',patch), b=page(skills,id,'skills',patch)
  const heading=' Core Items Table Pick rate Win rate '
  const coreText=a.split('Core builds'+heading)[1]?.split('Boots'+heading)[0]
  const bootText=a.split('Boots'+heading)[1]?.split('Starter items'+heading)[0]
  const order=b.split('Skills Skill order ')[1]?.split('All Skills Skill table')[0]
  const win=a.match(/Win rate ([0-9.]+)% Pick rate [0-9.]+% Ban rate /)
  check(coreText && bootText && order && win,id+' missing table')
  // A path may include an early component. Keep it separate from the bare three-item path.
  const core=rows(coreText.matchAll(/((?:\[[^\]]+\] )+)([0-9.]+)% ([0-9,]+) games? [0-9.]+%/g),
    m=>({choice:[...m[1].matchAll(/\[([^\]]+)\]/g)].map(v=>v[1]),bp:points(m[2]),games:count(m[3])}),'core')
  const boots=rows(bootText.matchAll(/(?:^| )([^%\[\]]{1,72}?) ([0-9.]+)% ([0-9,]+) games? [0-9.]+%/g),
    m=>({choice:m[1].trim(),bp:points(m[2]),games:count(m[3])}),'boots')
  const max=rows(order.matchAll(/\[[^\]]+\] ([QWE]) \[[^\]]+\] ([QWE]) \[[^\]]+\] ([QWE]) ([0-9.]+)% ([0-9,]+) games? Pick rate/g),
    m=>({choice:m.slice(1,4).map(k=>'QWE'.indexOf(k)+1).join(''),bp:points(m[4]),games:count(m[5])}),'max')
  return {role:api.roster[id],win:points(win[1]),core,boots,max}
}
async function get(url){
  const r=await fetch(url,{
    signal:AbortSignal.timeout(25000),redirect:'error',credentials:'omit',
    headers:{'Accept-Language':'en','User-Agent':'LaneBook public patch check/1.0'}
  })
  if(!r.ok)throw Error('HTTP '+r.status+' from '+new URL(url).host)
  const data=await r.text()
  check(data.length<=4000000,'Unexpected response size')
  return data
}
async function collect(load=get,wait=()=>pause(1500),now=()=>new Date()){
  const latest=JSON.parse(await load(versions))[0]
  check(typeof latest==='string' && /^\d+\.\d+\.\d+$/.test(latest),'Missing Riot patch')
  const patch=latest.split('.').slice(0,2).join('.')
  check(api.version.test(patch),'Unrecognised Riot patch')
  const picks={}
  for(const id of api.ids){
    try{
      const items=await load(api.url(id,'items'),id,'items')
      page(items,id,'items',patch)
      await wait()
      const skills=await load(api.url(id,'skills'),id,'skills')
      picks[id]=parse(id,patch,items,skills)
    }catch(e){throw Error(id+' · '+e.message)}
    await wait()
  }
  const asOf=now().toISOString()
  return api.validate({schema:1,source:api.source,scope:api.scope,patch,asOf,picks})
}
function publish(data,dir=__dirname){
  api.validate(data)
  const target=path.join(dir,'latest.json')
  if(fs.existsSync(target)){
    const old=api.validate(JSON.parse(fs.readFileSync(target,'utf8')))
    check(api.num(data.patch)>=api.num(old.patch) && data.asOf>=old.asOf,'Refusing older data')
    if(data.asOf.slice(0,10)===old.asOf.slice(0,10) && data.patch===old.patch &&
      JSON.stringify(data.picks)===JSON.stringify(old.picks))return false
  }
  const temp=target+'.tmp'
  fs.writeFileSync(temp,JSON.stringify(data)+'\n')
  fs.renameSync(temp,target)
  return true
}
if(require.main===module)collect().then(data=>{
  const wrote=publish(data)
  console.log(wrote?'Updated':'Already current',data.patch,api.ids.length+' role picks')
}).catch(e=>{
  console.error('Keeping the previous snapshot.',e.message)
  process.exitCode=1
})
module.exports={parse,page,collect,publish}
