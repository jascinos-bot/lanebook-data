'use strict'
// The reader in LaneBook uses this exact validator too. No HTML or links in the feed.
const feedProtocol = (() => {
  const roster = {
    Vayne:'top', Quinn:'top', Kayle:'top', Jax:'top', Darius:'top', Kennen:'top', Camille:'top', Irelia:'top', Fiora:'top',
    Elise:'jungle', Kindred:'jungle', Ekko:'jungle', Graves:'jungle',
    Zeri:'adc', Draven:'adc', Corki:'adc', Kaisa:'adc', Caitlyn:'adc', MissFortune:'adc',
    Velkoz:'mid', Lux:'mid', Hwei:'mid', AurelionSol:'mid'
  }
  const ids = Object.keys(roster)
  const source = 'OP.GG'
  const scope = 'global/solo/diamond_plus'
  const slotNames = ['core','boots','max']
  const version = /^(?:1[0-9]|[2-9][0-9])\.(?:[1-9]|[1-9][0-9])$/
  const num = v => v.split('.').reduce((n,i) => n * 1000 + Number(i), 0)
  const validTime = (s,at) => typeof s==='string' && Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString()===s && Date.parse(s)<=at+5*60*1000 && Date.parse(s)>Date.UTC(2020,0,1)
  const integer = (n,min,max) => Number.isSafeInteger(n) && n>=min && n<=max
  const fields = (v,names) => v && typeof v==='object' && !Array.isArray(v) &&
    Object.keys(v).length===names.length && names.every(n=>Object.hasOwn(v,n))
  const item = s => typeof s==='string' && s.trim()===s && /^[\p{L}\p{M}\p{N} '\-’.,&:()!+/%]{1,72}$/u.test(s)
  const url = (id,kind) => 'https://op.gg/lol/champions/'+id.toLowerCase()+'/'+kind+'/'+roster[id]+'?tier=diamond_plus'
  function check(ok,why){ if (!ok) throw Error(why) }
  function validateTable(rows,key){
    check(Array.isArray(rows) && rows.length>=1 && rows.length<=({core:24,boots:12,max:6})[key], key+' table size')
    let total=0, seen=new Set(), lower=0, upper=Infinity
    for (const row of rows) {
      check(fields(row,['choice','bp','games']) && integer(row.bp,0,10000) && integer(row.games,1,20000000),key+' row')
      const c=row.choice
      check(key==='core' ? Array.isArray(c) && c.length>=3 && c.length<=6 && c.every(item) :
        key==='boots' ? item(c) : typeof c==='string' && c.split('').sort().join('')==='123',key+' choice')
      const label=JSON.stringify(c)
      check(!seen.has(label), key+' duplicate')
      seen.add(label)
      total+=row.bp
      // Rounded two-decimal pick rates must admit a common denominator.
      lower=Math.max(lower,row.games*10000/(row.bp+0.51))
      if(row.bp) upper=Math.min(upper,row.games*10000/(row.bp-0.51))
    }
    check(total<=10000+Math.ceil(rows.length/2) && total>=1 && lower<=upper+0.001,key+' inconsistent shares')
    check(rows.every((r,i)=>!i || rows[i-1].games>=r.games),key+' order')
  }
  function validate(data,now=Date.now()){
    check(fields(data,['schema','source','scope','patch','asOf','picks']) && data.schema===1 &&
      data.source===source && data.scope===scope && typeof data.patch==='string' && version.test(data.patch) &&
      validTime(data.asOf,now),'unexpected source, patch, time or format')
    check(fields(data.picks,ids),'wrong set of champions')
    for(const id of ids){
      const p=data.picks[id]
      check(fields(p,['role','win','core','boots','max']) && p.role===roster[id] && integer(p.win,0,10000),id+' scope')
      for(const k of slotNames) validateTable(p[k],k)
    }
    return data
  }
  return {roster,ids,source,scope,slotNames,version,num,url,check,validate,validateTable}
})()
if(typeof module!=='undefined' && module.exports) module.exports=feedProtocol
