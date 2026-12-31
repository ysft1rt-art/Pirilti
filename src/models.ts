import {useEffect, useRef, useState} from 'react'
import {invoke} from '@tauri-apps/api/core'

export type CliProvider='codex'|'agy'|'claude'
export const cliProviders:CliProvider[]=['codex','agy','claude']
export type Provider=string
export const isCli=(p:Provider):p is CliProvider=>(cliProviders as string[]).includes(p)
type Row={id:string,label:string,levels?:string[],default_effort?:string|null,vision?:boolean}
export type Model={id:string,label:string,levels:string[],defaultEffort?:string,variants:Record<string,string>,vision:boolean}
export const levels:Record<string,string>={
  none:'Kapalı',minimal:'En az',low:'Düşük',medium:'Orta',high:'Yüksek',
  xhigh:'Çok yüksek',max:'Maksimum',ultra:'Ultra',persistent:'Sürekli'
}

// Only infer a Claude default for a version we can identify.
function claudeEffort(name:string){
  const match=/\b(opus|sonnet|haiku|fable)[ -](\d+)[.-](\d+)\b/i.exec(name)
  if(!match)return
  const family=match[1].toLowerCase()
  const version=Number(match[2])*100+Number(match[3])
  if(family==='opus'&&version===407)return 'xhigh'
  if(family==='fable')return version===502?'medium':undefined
  if(family==='haiku')return version===505?'medium':undefined
  if(version>=505)return 'medium'
  if(version>=406)return 'high'
}

export function automaticEffort(provider:Provider,models:Model[],id:string,defaultName?:string|null){
  const name=id||defaultName||''
  const target=models.find(m=>m.id===name||m.label===name||Object.values(m.variants).includes(name))
  if(provider==='agy'){
    const suffix=/\((\w+)\)$/.exec(name)?.[1].toLowerCase()
    return suffix||target?.levels.find(k=>target.variants[k]===name)
  }
  if(provider==='claude'){
    const override=target?.defaultEffort??models[0]?.defaultEffort
    if(override&&Object.hasOwn(levels,override))return override
    const resolved=id&&defaultName?.toLowerCase().startsWith('claude '+id+' ')?defaultName:name
    return claudeEffort(resolved)??claudeEffort(target?.label??'')
  }
  return target?.defaultEffort
}

// Antigravity encodes effort in the model ID. Keep its exact IDs for requests.
function group(provider:Provider,rows:Row[]){
  const groups=new Map<string,Model>()
  for(const row of rows){
    const label=row.label||row.id
    const match=provider==='agy' && /\s+\((\w+)\)$/.exec(label)
    const level=match && match[1].toLowerCase()
    if(level && Object.hasOwn(levels,level) && row.id.endsWith('-'+level)){
      const id=row.id.slice(0,-level.length-1)
      const item:Model=groups.get(id)??{id,label:label.slice(0,match.index),levels:[],variants:{},vision:false}
      item.vision||=row.vision??false
      item.variants[level]=row.id
      item.levels=Object.keys(levels).filter(k=>item.variants[k])
      groups.set(id,item)
    }else{
      groups.set(row.id,{id:row.id,label,defaultEffort:row.default_effort??undefined,levels:(row.levels??[]).filter(k=>Object.hasOwn(levels,k)),variants:{},vision:row.vision??false})
    }
  }
  return [...groups.values()]
}

const cacheKey=(p:Provider)=>'modelList.v1.'+p
function cached(p:Provider){
  try{return group(p,JSON.parse(localStorage.getItem(cacheKey(p))||'[]'))}
  catch{return []}
}

export function useModels(installed:Provider[],provider:Provider,open:boolean){
  const [lists,setLists]=useState<Record<string,Model[]>>(()=>Object.fromEntries(installed.map(p=>[p,cached(p)])))
  const [defaults,setDefaults]=useState<Partial<Record<Provider,string|null>>>({})
  const [pending,setPending]=useState<Partial<Record<Provider,boolean>>>({})
  const nextRefresh=useRef(new Map<Provider,number>())
  function load(p:Provider){
    if((nextRefresh.current.get(p)??0)>Date.now())return
    nextRefresh.current.set(p,Infinity)
    setPending(prev=>({...prev,[p]:true}))
    void invoke<string|null>('default_model',{provider:p}).then(name=>{
      setDefaults(prev=>({...prev,[p]:name||null}))
    }).catch(()=>setDefaults(prev=>({...prev,[p]:null})))
    void invoke<Row[]>('models',{provider:p}).then(rows=>{
      if(!rows.length)return
      const items=group(p,rows)
      setLists(prev=>({...prev,[p]:items}))
      nextRefresh.current.set(p,Date.now()+300_000)
      localStorage.setItem(cacheKey(p),JSON.stringify(rows))
    }).catch(()=>{}).finally(()=>{
      if(nextRefresh.current.get(p)===Infinity)nextRefresh.current.delete(p)
      setPending(prev=>({...prev,[p]:false}))
    })
  }
  useEffect(()=>{installed.forEach(load)},[installed])
  useEffect(()=>{if(open&&installed.includes(provider))load(provider)},[open,provider,installed])
  return {models:lists[provider]??[],defaults,loading:!!pending[provider]&&!(lists[provider]?.length)}
}
