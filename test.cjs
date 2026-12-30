'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const api=require('./validate.cjs')
const tool=require('./refresh.cjs')
const snapshot=require('./latest.json')
const filters='[Diamond+] Diamond+ All Servers Patch 16.24'
const header='for Middle, Patch 16.24 Ranked Solo/Duo Win rate 50.30% Pick rate 3.50% Ban rate 1.25%'
const items=filters+' Lux Items '+header+
  ' Core builds Core Items Table Pick rate Win rate [One] [Two] [Three] 30.00% 1,200 games 51.20% [Early] [One] [Two] [Three] 10.00% 400 games 51.20%'+
  ' Boots Core Items Table Pick rate Win rate Fast Shoes 80.00% 1,600 games 50.45% Strong Shoes 20.00% 400 games 52.00% Starter items Core Items Table Pick rate Win rate '
const skills=filters+' Lux Skills '+header+
  ' Skills Skill order [Light] E [Spark] Q [Shield] W 95.00% 950 games Pick rate 62.00% Win rate [Light] E [Spark] Q [Shield] W 95.00% 950 games Pick rate 62.00% Win rate [Spark] Q [Light] E [Shield] W 5.00% 50 games Pick rate 55.00% Win rate All Skills Skill table '
test('complete published snapshot',()=>{
  api.validate(snapshot)
  assert.equal(api.ids.length,23)
  const adc=['Caitlyn','Corki','Draven','Kaisa','MissFortune','Zeri']
  assert.deepEqual(api.ids.filter(c=>api.roster[c]==='adc').sort(),adc)
  for(const id of adc){
    assert.equal(snapshot.picks[id].role,'adc')
    for(const kind of ['items','skills']){
      assert.equal(api.url(id,kind),'https://op.gg/lol/champions/'+id.toLowerCase()+'/'+kind+'/adc?tier=diamond_plus')
    }
  }
  for(const id of ['Vayne','Quinn','Kayle','Camille']){
    assert.equal(snapshot.picks[id].role,'top')
    assert.equal(api.url(id,'items'),'https://op.gg/lol/champions/'+id.toLowerCase()+'/items/top?tier=diamond_plus')
    assert.equal(api.url(id,'skills'),'https://op.gg/lol/champions/'+id.toLowerCase()+'/skills/top?tier=diamond_plus')
  }
  assert.equal(snapshot.picks.Jax.role,'top')
  assert.equal(snapshot.picks.Darius.role,'top')
  assert.equal(api.url('Jax','skills'),'https://op.gg/lol/champions/jax/skills/top?tier=diamond_plus')
  assert.equal(api.url('Kaisa','items'),'https://op.gg/lol/champions/kaisa/items/adc?tier=diamond_plus')
})
test('retains early components and deduplicates repeated skill cards',()=>{
  const v=tool.parse('Lux','16.24',items,skills)
  assert.equal(v.win,5030)
  assert.deepEqual(v.core.map(o=>o.choice.length),[3,4])
  assert.equal(v.core[0].games,1200)
  assert.equal(v.boots[1].choice,'Strong Shoes')
  assert.deepEqual(v.max.map(o=>o.choice),['312','132'])
})
test('recognises both new Bottom display names and rejects the wrong pick or lane',()=>{
  for(const [id,label] of [['Caitlyn','Caitlyn'],['MissFortune','Miss Fortune']]){
    const bottom=s=>s.replace('Lux',label).replace('Middle','Bottom')
    const row=tool.parse(id,'16.24',bottom(items),bottom(skills))
    assert.equal(row.role,'adc')
    assert.equal(row.max[0].choice,'312')
    assert.throws(()=>tool.parse(id,'16.24',bottom(items),skills.replace('Lux',label)))
    assert.throws(()=>tool.parse(id,'16.24',bottom(items).replace(label,'Draven'),bottom(skills)))
    const missing=structuredClone(snapshot)
    delete missing.picks[id]
    assert.throws(()=>api.validate(missing))
    const wrong=structuredClone(snapshot)
    wrong.picks[id].role='mid'
    assert.throws(()=>api.validate(wrong))
  }
})
test('rejects wrong filters, partial tables and inconsistent counts',()=>{
  for(const invalid of [items.replace('Diamond+','Gold'),items.replace('Middle','Bottom'),items.replace('All Servers','Korea'),items.replace('Lux','Hwei'),items.replace('1,600','160'),items.replace('Core builds','Changed')]){
    assert.throws(()=>tool.parse('Lux','16.24',invalid,skills))
  }
  assert.throws(()=>tool.parse('Lux','16.23',items,skills))
  assert.throws(()=>tool.parse('Lux','16.24',items,skills.replace('16.24 Ranked','16.23 Ranked')))
})
test('no foreign or incomplete data',()=>{
  for(const mutate of [d=>delete d.picks.Vayne,d=>delete d.picks.Quinn,d=>delete d.picks.Camille,d=>delete d.picks.Jax,d=>delete d.picks.Kayle,d=>d.picks.Hwei.win=11000,d=>d.scope='global/all',d=>d.picks.Lux.max[0].choice='333',d=>d.picks.Lux.core[0].choice[0]='<script>',d=>d.asOf='invalid',d=>d.picks.Lux.role='adc',d=>d.extra='arbitrary']){
    const sample=structuredClone(snapshot)
    mutate(sample)
    assert.throws(()=>api.validate(sample))
  }
})
test('rollbacks and incomplete runs cannot replace good data',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lanebook-check-'))
  const file=path.join(dir,'latest.json')
  try{
    assert.equal(tool.publish(snapshot,dir),true)
    const original=fs.readFileSync(file,'utf8')
    assert.equal(tool.publish(snapshot,dir),false)
    assert.throws(()=>tool.publish({...snapshot,patch:'10.1'},dir))
    await assert.rejects(tool.collect(async(_,id)=>id?'offline':'["16.24.1"]',async()=>{}))
    assert.equal(fs.readFileSync(file,'utf8'),original)
  }finally{
    if(fs.existsSync(file))fs.unlinkSync(file)
    fs.rmdirSync(dir)
  }
})
