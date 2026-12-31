import {addressHint,languages,percent,systemLanguage,useLanguage,type Lang,type Locale} from './i18n'
import { type CSSProperties, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Channel, invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { Brain, ArrowUp, ArrowLeft, Check, ChevronDown, Copy, Paperclip, Keyboard, Moon, Palette, RotateCcw, Settings2, Square, Sun, X, Power, Blend, ChevronRight, Languages, Gauge, Monitor, Plus, Search, AlertCircle, Globe, GlobeLock, Telescope, ArrowUpRight, UserRound, MessageCircle, Trash2, KeyRound, Sparkles, Infinity as InfinityIcon } from 'lucide-react'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import '@fontsource-variable/manrope'
import codex from '@lobehub/icons-static-svg/icons/openai.svg'
import agy from '@lobehub/icons-static-svg/icons/gemini-color.svg'
import claude from '@lobehub/icons-static-svg/icons/claude-color.svg'
import groq from '@lobehub/icons-static-svg/icons/groq.svg'
import deepseek from '@lobehub/icons-static-svg/icons/deepseek-color.svg'
import mistral from '@lobehub/icons-static-svg/icons/mistral-color.svg'
import xai from '@lobehub/icons-static-svg/icons/xai.svg'
import cerebras from '@lobehub/icons-static-svg/icons/cerebras-color.svg'
import together from '@lobehub/icons-static-svg/icons/together-color.svg'
import perplexity from '@lobehub/icons-static-svg/icons/perplexity-color.svg'
import cohere from '@lobehub/icons-static-svg/icons/cohere-color.svg'
import openrouter from '@lobehub/icons-static-svg/icons/openrouter-color.svg'
import lmstudio from '@lobehub/icons-static-svg/icons/lmstudio.svg'
import ollama from '@lobehub/icons-static-svg/icons/ollama.svg'
import huggingface from '@lobehub/icons-static-svg/icons/huggingface-color.svg'
import nvidia from '@lobehub/icons-static-svg/icons/nvidia-color.svg'
import moonshot from '@lobehub/icons-static-svg/icons/moonshot.svg'
import zhipu from '@lobehub/icons-static-svg/icons/zhipu-color.svg'
import minimax from '@lobehub/icons-static-svg/icons/minimax-color.svg'
import alibaba from '@lobehub/icons-static-svg/icons/alibaba-color.svg'
import fireworks from '@lobehub/icons-static-svg/icons/fireworks-color.svg'
import './style.css'
import {QuotaRows,useQuotas} from './quotas'

import {automaticEffort,cliProviders,isCli,levels,useModels,type CliProvider,type Provider,type Model} from './models'
import {useCatalog,type CatalogProvider} from './catalog'
import {modelBrand,modelIcons} from './brands'
import {formatDuration,MAX_IMAGE_BYTES,MAX_VIDEO_BYTES,mediaKind,readImage,readVideo,type Attachment} from './media'
type Panel = 'language'|'settings'|'picker'|'effort'|'web'|'catalog'|'apikey'|null
const webModes = ['off','auto','deep'] as const
type WebMode = typeof webModes[number]
const webIcons = {off:GlobeLock,auto:Globe,deep:Telescope}
type AnswerUpdate = {kind:'answer',text:string}|{kind:'searching'|'reviewing'}
function sourceUrl(href?:string){
 if(!href||href.length>8192||!URL.canParse(href))return
 const url=new URL(href)
 if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password)return url
}
const names:Record<CliProvider,string> = {codex:'ChatGPT',agy:'Gemini',claude:'Claude'}
const tools:Record<CliProvider,string> = {codex:'Codex',agy:'Antigravity',claude:'Claude Code'}
const menuName = (id:CliProvider)=>names[id]+' ('+tools[id]+')'
function shortModelName(label:string){
 const name=label.replace(/^(?:GPT|Gemini|Claude)[ -]+/i,'').trim()
 return name.replace(/-/g,' ').replace(/\b[a-z]/g,c=>c.toUpperCase())||label
}
const fallbackKeys = ['Alt+Q','Ctrl+Space','Ctrl+Shift+Space','Alt+Space','Ctrl+Shift+Q','Alt+Z']
const pref = (k:string, fallback='')=> localStorage.getItem(k) || fallback
const save = (k:string,v:string)=> localStorage.setItem(k,v)
const localBase = (value:string)=>{
 try{const h=new URL(value).hostname;return h==='localhost'||h==='127.0.0.1'||h==='::1'||h==='[::1]'}catch{return false}
}
const cleanName=(value:string)=>value.replace(/[\p{Cc}\p{Bidi_Control}]/gu,'').replace(/\s+/gu,' ').trim().slice(0,32)
const keyLabel = (k:string)=>k.split('+').map(part=>{
 const labels:Record<string,string>={Super:'Win',Space:'Space',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'}
 return labels[part]??part.replace(/^(Key|Digit)/,'')
}).join(' + ')

function ShortcutRecorder({value,bind,t}:{t:Locale['t'],value:string,bind:(key:string)=>Promise<void>}){
 const [recording,setRecording]=useState(false)
 const [saving,setSaving]=useState(false)
 const [preview,setPreview]=useState('')
 function cancel(){
   setRecording(false)
   setPreview('')
 }
 return <div className="setting shortcut">
   <Keyboard/>{t.shortcut}
   {recording&&<small>Esc</small>}
   <button className="pill" aria-label={t.shortcut} aria-pressed={recording} disabled={saving}
     data-tip={recording?t.close:t.record}
     onClick={()=>recording?cancel():setRecording(true)} onBlur={cancel}
     onKeyDown={e=>{
       if(!recording)return
       e.stopPropagation()
       if(e.key==='Tab'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){cancel();return}
       e.preventDefault()
       if(e.repeat)return
       if(e.key==='Escape'){cancel();return}
       const mods=[e.ctrlKey&&'Ctrl',e.altKey&&'Alt',e.shiftKey&&'Shift',e.metaKey&&'Super'].filter(Boolean)
       if(['Control','Alt','Shift','Meta','AltGraph'].includes(e.key)){
         setPreview(keyLabel(mods.join('+'))+' + …')
         return
       }
       if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)){
         setPreview(t.modifier)
         return
       }
       const key=[...mods,e.code.replace(/^Key(?=[A-Z]$)/,'')].join('+')
       cancel()
       setSaving(true)
       void bind(key).catch(()=>{}).finally(()=>setSaving(false))
     }}
     onKeyUp={e=>{
       if(recording&&!e.ctrlKey&&!e.altKey&&!e.shiftKey&&!e.metaKey&&['Control','Alt','Shift','Meta'].includes(e.key))setPreview('')
     }}>
     {saving?t.saving:recording?preview||t.press:keyLabel(value)||t.shortcut}
   </button>
 </div>
}
const freshId = ()=>crypto.getRandomValues(new Uint32Array(1))[0]
const brandIcons:Record<string,string>={
 codex,agy,claude,openai:codex,groq,deepseek,mistral,xai,cerebras,togetherai:together,
 perplexity,cohere,openrouter,lmstudio,'ollama-cloud':ollama,huggingface,nvidia,
 moonshotai:moonshot,zai:zhipu,minimax,alibaba,google:agy,anthropic:claude,'fireworks-ai':fireworks
}
// API providers resell other vendors' models, so prefer the model's own logo
// (e.g. DeepSeek for a DeepSeek model served by Fireworks) and fall back to
// the provider logo when the family is unknown.
function SymbolIcon({id,model}:{id:Provider,model?:string}){
 const brand=model&&!isCli(id)?modelBrand(model):undefined
 const key=brand&&modelIcons[brand]?brand:id
 const src=(brand&&modelIcons[brand])||brandIcons[id]
 return src
   ?<img className="provider-icon" data-provider={key} alt="" src={src} draggable={false}/>
   :<Sparkles className="provider-icon fallback-icon"/>
}
// Model list rows show the model's brand only; unknown families stay blank.
function ModelIcon({model}:{model:string}){
 const brand=modelBrand(model)
 const src=brand&&modelIcons[brand]
 return src?<img className="provider-icon" data-provider={brand} alt="" src={src} draggable={false}/>:null
}
function Tooltip(){
 const [target,setTarget]=useState<HTMLElement|null>(null)
 const tip=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   let timer:number|undefined
   let active:HTMLElement|null=null
   function hide(){
     clearTimeout(timer)
     active=null
     setTarget(null)
   }
   function enter(event:Event){
     const el=event.target
     if(!(el instanceof Element))return
     if(event.type==='focusin'&&!el.matches(':focus-visible'))return
     const next=el.closest<HTMLElement>('[data-tip]')
     if(next===active)return
     hide()
     if(!next)return
     active=next
     timer=window.setTimeout(()=>{if(next.isConnected)setTarget(next)},320)
   }
   function leave(event:PointerEvent){
     if(event.relatedTarget instanceof Node && active?.contains(event.relatedTarget))return
     hide()
   }
   const controller=new AbortController()
   const {signal}=controller
   document.addEventListener('pointerover',enter,{signal})
   document.addEventListener('pointerout',leave,{signal})
   document.addEventListener('focusin',enter,{signal})
   document.addEventListener('focusout',hide,{signal})
   document.addEventListener('pointerdown',hide,{signal,capture:true})
   document.addEventListener('keydown',hide,{signal,capture:true})
   document.addEventListener('scroll',hide,{signal,capture:true})
   window.addEventListener('blur',hide,{signal})
   window.addEventListener('resize',hide,{signal})
   return ()=>{clearTimeout(timer);controller.abort()}
 },[])
 useLayoutEffect(()=>{
   const box=tip.current
   if(!target||!box)return
   if(!target.isConnected){setTarget(null);return}
   box.textContent=target.dataset.tip||''
   const rect=target.getBoundingClientRect()
   const x=rect.left+(rect.width-box.offsetWidth)/2
   const above=rect.top-box.offsetHeight-7
   box.style.left=Math.max(12,Math.min(x,innerWidth-box.offsetWidth-12))+'px'
   box.style.top=(above>=10?above:Math.min(rect.bottom+7,innerHeight-box.offsetHeight-10))+'px'
   target.setAttribute('aria-describedby','tooltip')
   return ()=>target.removeAttribute('aria-describedby')
 })
 return target?<div ref={tip} id="tooltip" role="tooltip"/>:null
}
function LanguagePanel({locale,system,back,choose}:{
 locale:Locale,system:Lang,back:()=>void,choose:(code:string)=>void
}){
 const {lang,t,choice}=locale
 const display=new Intl.DisplayNames([lang],{type:'language'})
 const options=[['system',t.system],...Object.entries(languages)]
 const group=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{group.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()},[])
 function move(e:React.KeyboardEvent<HTMLDivElement>){
   const buttons=Array.from(e.currentTarget.querySelectorAll('button'))
   const index=buttons.indexOf(e.target as HTMLButtonElement)
   const cols=getComputedStyle(e.currentTarget).gridTemplateColumns.split(' ').length
   const rtl=lang==='ar'
   let next=index
   switch(e.key){
     case 'Home':next=0;break
     case 'End':next=buttons.length-1;break
     case 'ArrowUp':next=Math.max(0,index-cols);break
     case 'ArrowDown':next=index===0?1:index+cols;break
     case 'ArrowLeft':next+=rtl?1:-1;break
     case 'ArrowRight':next+=rtl?-1:1;break
     default:return
   }
   e.preventDefault()
   buttons[next]?.focus()
 }
 return <section className="settings language-panel">
   <button className="back" data-tip={t.back+' · Esc'} onClick={back}><ArrowLeft/>{t.language}</button>
   <div ref={group} className="language-grid" role="group" aria-label={t.language} onKeyDown={move}>
     {options.map(([code,name])=>{
       const auto=code==='system'
       const subtitle=auto?languages[system]:display.of(code==='zh-CN'?'zh-Hans':code==='zh-TW'?'zh-Hant':code)
       return <button key={code} data-language={code} aria-pressed={choice===code} onClick={()=>choose(code)}>
         {auto&&<Monitor/>}
         <span><bdi lang={auto?lang:code}>{name}</bdi>
           {subtitle?.toLowerCase()!==name.toLowerCase()&&<small><bdi>{subtitle}</bdi></small>}
         </span>
         {choice===code&&<Check/>}
       </button>
     })}
   </div>
 </section>
}

const hintIntervalMs=30*60*1000
const hintFadeMs=200
function useQuestionHint(t:Locale['t'],mode:WebMode,active:boolean){
 const hints={off:t.offHints,auto:[t.ask,...t.hints],deep:t.deepHints}[mode]
 const count=hints.length
 const [index,setIndex]=useState(()=>Math.floor(Math.random()*count))
 const [fading,setFading]=useState(false)
 const [hidden,setHidden]=useState(false)
 function next(){setIndex(i=>i+1)}
 const onOpen=useEffectEvent(()=>{
   // Pick any other hint, even if the language changed while the app was open.
   const offset=1+Math.floor(Math.random()*(count-1))
   setIndex(i=>(i+offset)%count)
   setHidden(false)
 })
 useEffect(()=>{
   if(!active||hidden)return
   let swap:number|undefined
   const timer=window.setTimeout(()=>{
     setFading(true)
     swap=window.setTimeout(()=>{
       next()
       setFading(false)
     },hintFadeMs)
   },hintIntervalMs-hintFadeMs)
   return ()=>{
     clearTimeout(timer)
     clearTimeout(swap)
     setFading(false)
   }
 },[active,hidden,index,mode])
 return {text:hints[index%count],fading:active&&fading,next,first:()=>setIndex(0),onOpen,onHide:()=>setHidden(true)}
}

function EffortSlider({choices,effort,automaticText,autoLabel,modelName,canAuto,t,levelName,select,reset}:{
 choices:string[],effort:string,automaticText:string,autoLabel:string|null,modelName:string,canAuto:boolean,
 t:Locale['t'],levelName:(id:string)=>string|undefined,select:(level:string)=>void,reset:()=>void
}){
 if(!choices.length)return null
 const stops=canAuto?['',...choices]:choices
 const label=(level:string)=>levelName(level)||level
 const current=effort?label(effort):automaticText
 const index=Math.max(0,stops.indexOf(effort))
 const top=choices[choices.length-1]
 const topLabel=label(top)
 const showMax=choices.length>1&&['max','ultra','persistent'].includes(top)
 const fill=stops.length>1?index/(stops.length-1)*100:0
 return <section className="menu reasoning-slider" aria-label={t.effort}>
   <div className="effort-head">
     <div className="effort-heading">
       <strong key={current}>{current}</strong>
       <small><bdi>{modelName}</bdi></small>
     </div>
     {canAuto&&<button className="effort-reset" aria-label={t.auto} data-tip={t.auto+(autoLabel?' · '+autoLabel:'')} onClick={reset}><RotateCcw/></button>}
   </div>
   {stops.length>1?<div className="effort-row">
     <div className="effort-track" style={{'--fill':fill+'%'} as CSSProperties}>
       <span className="effort-fill" aria-hidden="true"/>
       <div className="effort-dots" aria-hidden="true">
         {stops.map((level,i)=><span key={level||'auto'} className={i===index?'active':''}/>)}
       </div>
       <input autoFocus type="range" min={0} max={stops.length-1} step={1} value={index}
         aria-label={t.effort} aria-valuetext={current}
         onChange={e=>select(stops[+e.target.value])}/>
       <span className="effort-thumb" aria-hidden="true" style={{left:`calc(${fill}% + ${14-fill*0.28}px)`}}/>
     </div>
     {showMax&&<button className="effort-max" aria-label={topLabel} data-tip={t.effort+' · '+topLabel} onClick={()=>select(top)}><InfinityIcon/></button>}
   </div>:<button className="effort-single" aria-pressed={effort===choices[0]} onClick={()=>select(choices[0])}>
     <span>{label(choices[0])}</span>{effort===choices[0]&&<Check/>}
   </button>}
 </section>
}

function App({system}:{system:Lang}){
 const locale=useLanguage(system)
 const {t,lang,choice,select}=locale
 const levelName=(id:string)=>{
   const value=Object.hasOwn(levels,id)?t[id as keyof typeof t]:undefined
   return typeof value==='string'?value:undefined
 }
 const [provider,setProvider]=useState<Provider>(pref('provider','codex') as Provider)
 const [blocked,setBlocked]=useState<Provider[]>([])
 const [installed,setInstalled]=useState<Provider[]>([])
 const [model,setModel]=useState(pref(provider))

 const [query,setQuery]=useState('')
 const providerTabs=useRef<HTMLDivElement>(null)
 const languageButton=useRef<HTMLButtonElement>(null)
 function backToSettings(){
   setPanel('settings')
   requestAnimationFrame(()=>languageButton.current?.focus())
 }
 const [panel,setPanel]=useState<Panel>(null)
 const {index:catalog,loading:catalogLoading,reload:reloadCatalog}=useCatalog(panel==='catalog'||panel==='apikey')
 const [catalogQuery,setCatalogQuery]=useState('')
 const [apiChoice,setApiChoice]=useState<CatalogProvider|null>(null)
 const [keyDraft,setKeyDraft]=useState('')
 const [baseDraft,setBaseDraft]=useState('')
 const [storedBase,setStoredBase]=useState('')
 const [savingKey,setSavingKey]=useState(false)
 const nameField=useRef<HTMLInputElement>(null)
 const [nameDraft,setNameDraft]=useState(()=>cleanName(pref('displayName')))
 const name=cleanName(nameDraft)
 function changeName(value:string){
   const next=cleanName(value)
   if(next)save('displayName',next)
   else localStorage.removeItem('displayName')
   setNameDraft(value)
 }
 const [web,setWeb]=useState<WebMode>(()=>webModes.find(mode=>mode===pref('web'))??'auto')
 const [status,setStatus]=useState<'thinking'|'searching'|'reviewing'>('thinking')
 const webLabels={off:t.none,auto:t.auto,deep:t.deep}
 const webTips={off:t.webOff,auto:t.webAuto,deep:t.webDeep}
 const webTitle=t.web+' · '+webLabels[web]
 const WebIcon=webIcons[web]
 const [showGreetings,setShowGreetings]=useState(()=>pref('showGreetings','on')==='on')
 const [showQuotas,setShowQuotas]=useState(()=>pref('showQuotas','on')==='on')
 const [effortSlider,setEffortSlider]=useState(()=>pref('effortSlider','off')==='on')
 const quotas=useQuotas(installed.filter(isCli),showQuotas&&panel==='picker')
 const {models,loading,defaults}=useModels(installed,provider,panel==='picker'||panel==='effort')
 const apiProviders=installed.filter(p=>!isCli(p))
 const providerName=(id:Provider)=>isCli(id)?names[id]:catalog.find(p=>p.id===id)?.name||pref('apiName:'+id)||id
 const defaultName=defaults[provider]
 const defaultInfo=defaultName??(defaultName===undefined?t.loading:t.unknownModel)
 const selected=models.find(m=>m.id===model||Object.values(m.variants).includes(model))
 const apiProvider=!isCli(provider)
 const activeModel=selected??(model?undefined:models[0])
 const vision=provider==='codex'||(apiProvider&&!!activeModel?.vision)
 const defaultModel=provider==='claude'
   ?models.find(m=>m.id===defaultName||m.label===defaultName||Object.values(m.variants).includes(defaultName||'')):undefined
 const commonLevels=!model&&provider!=='agy'&&models.length
   ?provider==='claude'
     ?defaultModel?.levels??[]
     :models[0].levels.filter(k=>models.every(m=>m.levels.includes(k))):[]
 const choices=selected?.levels??commonLevels
 const variant=selected?.levels.find(k=>selected.variants[k]===model)
 const effortKey='effort:'+provider+':'+(selected?.id??model)
 const [effortSaved,setEffortSaved]=useState<Record<string,string>>({})
 const saved=Object.hasOwn(effortSaved,effortKey)?effortSaved[effortKey]:pref(effortKey)
 const effort=variant||(choices.includes(saved)?saved:'')
 const autoLevel=automaticEffort(provider,models,model,defaultName)
 const autoLabel=(autoLevel&&Object.hasOwn(levels,autoLevel)?levelName(autoLevel):null)??null
 const automaticText=autoLabel?t.auto+' · '+autoLabel:t.auto
 const [hotkey,setHotkey]=useState(pref('hotkey','Alt+Q'))
 const [systemLight,setSystemLight]=useState(()=>matchMedia('(prefers-color-scheme: light)').matches)
 useEffect(()=>{
   const media=matchMedia('(prefers-color-scheme: light)')
   const update=()=>setSystemLight(media.matches)
   media.addEventListener('change',update)
   update()
   return ()=>media.removeEventListener('change',update)
 },[])
 const [theme,setTheme]=useState(pref('theme','dark'))
 const [transparency,setTransparency]=useState(Number(pref('transparency','42')))
 const [transparent,setTransparent]=useState(pref('transparent',pref('frost','off'))==='on')
 const [startup,setStartup]=useState(false)
 const [text,setText]=useState('')
 const [answer,setAnswer]=useState('')
 const [busy,setBusy]=useState(false)
 const [copied,setCopied]=useState(false)
 const [error,setError]=useState('')
 const [attachment,setAttachment]=useState<Attachment|null>(null)
 const [preparing,setPreparing]=useState(false)
 const reading=useRef(false)
 const hint=useQuestionHint(t,web,showGreetings&&!text&&!attachment&&!preparing&&!busy&&!answer&&!panel)
 const askLabel=showGreetings||!isCli(provider)?t.ask:{codex:t.askChatGPT,agy:t.askGemini,claude:t.askClaude}[provider]
 const placeholder=preparing?t.loading:showGreetings?addressHint(lang,name,attachment?.kind==='video'?t.videoAsk:attachment?t.imageAsk:hint.text,new Date().getHours()):askLabel
 const input=useRef<HTMLTextAreaElement>(null)
 const card=useRef<HTMLDivElement>(null)
 const picker=useRef<HTMLInputElement>(null)
 const current=useRef<number|null>(null)
 const prepareCodex=installed.includes('codex')&&provider==='codex'&&(!!text.trim()||!!attachment)&&!answer&&!busy
 const streamCodex=web==='off'&&!attachment
 useEffect(()=>{
   // Only prepare the CLI. The draft stays in the webview until submit.
   if(!busy)void invoke('prepare_codex',{enabled:prepareCodex,stream:streamCodex}).catch(()=>{})
 },[prepareCodex,streamCodex,busy])
 const generation=useRef(0)
 const focus=()=>input.current?.focus()
 const stop=()=>{
    if(current.current!==null)void invoke('cancel',{id:current.current})
    current.current=null
    setBusy(false)
 }
 function clearQuestion(){
    stop();generation.current++;reading.current=false;setPreparing(false);setText('');setAnswer('');setAttachment(null);setError('');setPanel(null);setCopied(false)
 }
 function reset(){
    hint.next()
    clearQuestion()
    requestAnimationFrame(focus)
 }
 function changeProvider(p:Provider,close=true){
    if(reading.current){generation.current++;reading.current=false;setPreparing(false)}
    setAttachment(null)
    setQuery('')
    setProvider(p);save('provider',p);setModel(pref(p));setError('')
    if(close){setPanel(null);focus()}
 }
 async function bind(key:string){
    try{await invoke('shortcut',{key});setHotkey(key);save('hotkey',key);setError('')}
    catch(e){setError(lang==='tr'?String(e):t.badShortcut);throw e}
 }
 async function reloadInstalled(){
    const result=await invoke<{ready:Provider[],blocked:Provider[]}>('installed')
    setBlocked(result.blocked);setInstalled(result.ready)
    return result
 }
 function errorText(e:unknown){
    const message=String(e)
    const code=message.split(' ',1)[0].slice(1)
    return message.startsWith('@')&&Object.hasOwn(t,code)?t[code as keyof typeof t]+message.slice(code.length+1):message
 }
 async function chooseApi(p:CatalogProvider){
    const pinned=await invoke<string|null>('api_base',{provider:p.id}).catch(()=>null)
    setApiChoice(p);setKeyDraft('');setStoredBase(pinned||'')
    setBaseDraft(pinned||pref('apiBase:'+p.id)||p.api);setPanel('apikey')
 }
 async function saveKey(){
    if(!apiChoice||savingKey)return
    setSavingKey(true)
    try{
      const trimmed=baseDraft.trim().replace(/\/+$/,'')
      await invoke('api_set_key',{provider:apiChoice.id,key:keyDraft,base:trimmed})
      save('apiName:'+apiChoice.id,apiChoice.name)
      save('apiBase:'+apiChoice.id,trimmed)
      await reloadInstalled()
      const id=apiChoice.id
      setApiChoice(null);setKeyDraft('');setError('')
      changeProvider(id)
    }catch(e){setError(errorText(e))}
    finally{setSavingKey(false)}
 }
 async function removeProvider(id:Provider){
    try{
      await invoke('api_remove_key',{provider:id})
      localStorage.removeItem('apiName:'+id)
      localStorage.removeItem('apiBase:'+id)
      const {ready}=await reloadInstalled()
      setApiChoice(null);setPanel(null);setError('')
      if(provider===id)changeProvider(ready[0]??'codex')
    }catch(e){setError(errorText(e))}
 }
 useEffect(()=>{
    const handlers=[
        listen('clear',()=>{hint.onHide();clearQuestion()}),
        listen('focus-input',()=>{
          hint.onOpen()
          card.current?.animate([{opacity:.55,transform:'translateY(-6px) scale(.99)'},{opacity:1,transform:'none'}],{duration:145,easing:'ease-out'})
          requestAnimationFrame(()=>{if(!document.querySelector('.search'))focus()})
        }),
        listen<number>('limit',e=>document.documentElement.style.setProperty('--screen',e.payload+'px'))
    ]
    const observer=new ResizeObserver(entries=>{
      const height=Math.ceil(entries[0].borderBoxSize[0].blockSize)
      void invoke('fit',{height})
    })
    observer.observe(card.current!)
    const released=()=>{void invoke('file_dialog',{open:false}).catch(()=>{})}
    window.addEventListener('focus',released)
    void (async()=>{
       await Promise.all(handlers)
       const {ready:found,blocked}=await reloadInstalled()
       if(blocked.includes(provider))setError(providerName(provider)+' · '+t.unverified+'. '+t.install)
       else if(found.length && !found.includes(provider))changeProvider(found[0])
       else if(!found.length)setError(t.install)
       try{await invoke('shortcut',{key:hotkey})}
       catch{
         setHotkey('')
         for(const key of fallbackKeys.filter(k=>k!==hotkey)){
           try{await bind(key);setError(t.fallback+' · '+keyLabel(key)+'.');break}catch{}
         }
       }
       await invoke('ready')
       setStartup(await invoke<boolean>('startup').catch(()=>false))
    })().catch(e=>{setError(String(e));void invoke('ready')})
    return ()=>{observer.disconnect();window.removeEventListener('focus',released);handlers.forEach(async h=>(await h)())}
 },[])
 useLayoutEffect(()=>{
    const t=input.current
    if(t){t.style.height='0';t.style.height=Math.min(t.scrollHeight,126)+'px'}
 },[text,panel,busy,answer,placeholder])
 useEffect(()=>{
    const el=providerTabs.current
    if(panel!=='picker'||!el)return
    const wheel=(e:WheelEvent)=>{
      if(el.scrollWidth<=el.clientWidth)return
      const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
      if(!delta)return
      e.preventDefault()
      el.scrollLeft+=delta
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
 },[panel])
 useEffect(()=>{
    if(panel!=='picker')return
    providerTabs.current?.querySelector<HTMLButtonElement>('[role=tab][aria-selected=true]')?.scrollIntoView({inline:'nearest',block:'nearest'})
 },[panel,provider,apiProviders.length])
 useEffect(()=>{
   function handle(e:KeyboardEvent){
      if(e.key==='Escape'){
        e.preventDefault()
        if(panel==='language'){backToSettings();return}
        if(panel==='apikey'){setApiChoice(null);setPanel('catalog');return}
        if(panel==='catalog'){setPanel('picker');return}
        if(panel){setPanel(null);requestAnimationFrame(focus)}
        else {stop();void invoke('hide')}
      }
      if(e.ctrlKey && e.key==='Enter' && answer && !busy){e.preventDefault();reset()}
   }
   window.addEventListener('keydown',handle)
   return()=>window.removeEventListener('keydown',handle)
 },[panel,answer,busy])
 async function openPicker(){
    try{await invoke('file_dialog',{open:true})}
    catch(e){setError(String(e));return}
    picker.current?.click()
 }
 async function attach(file?:File){
   if(!file||busy||reading.current)return
   const kind=mediaKind(file)
   if(!kind){setError(t.imageSize);return}
   if(!vision){setError(apiProvider?t.noVision:t.onlyCodex);return}
   if(kind==='image'&&file.size>MAX_IMAGE_BYTES){setError(t.imageSize);return}
   if(kind==='video'&&file.size>MAX_VIDEO_BYTES){setError(t.videoSize);return}
   const id=++generation.current
   reading.current=true;setPreparing(true)
   try{
     if(kind==='image'){
       const data=await readImage(file)
       if(id===generation.current){setAttachment({kind,name:file.name,preview:data,frames:[data],duration:0});setError('')}
     }else{
       const {frames,duration}=await readVideo(file)
       if(id===generation.current&&frames.length){
         setAttachment({kind,name:file.name,preview:frames[0],frames,duration});setError('')
       }
     }
   }catch{if(id===generation.current)setError(kind==='video'?t.videoError:t.imageSize)}
   finally{if(id===generation.current){reading.current=false;setPreparing(false);focus()}}
 }
 async function send(){
    if(current.current!==null||preparing||(!text.trim()&&!attachment)||!installed.includes(provider))return
    const id=freshId()
    current.current=id
    setBusy(true);setPanel(null);setCopied(false);setAnswer('');setError('')
    setStatus('thinking')
    const output=new Channel<AnswerUpdate>()
    output.onmessage=update=>{
      if(current.current!==id)return
      if(update.kind==='answer')setAnswer(update.text)
      else {setAnswer('');setStatus(update.kind)}
    }
    try{
      const result=await invoke<string>('ask',{req:{id,provider,search:isCli(provider)?web:'off',name:name||null,model,effort:provider==='agy'?'':effort,prompt:text.trim()||(attachment?.kind==='video'?t.describeVideo:t.describe),images:attachment?attachment.frames.map(f=>f.split(',')[1]):[]},output})
      if(current.current===id)setAnswer(result)
    }catch(e){if(current.current===id){
        if(provider==='codex')setAnswer('')
        const message=String(e)
        const code=message.split(' ',1)[0].slice(1)
        setError(message.startsWith('@')&&Object.hasOwn(t,code)
          ? t[code as keyof typeof t]+message.slice(code.length+1)
          : message)
      }}
    finally{if(current.current===id){current.current=null;setBusy(false)}}
 }
 function toggle(p:Panel){
    setQuery('')
    if(panel===p){setPanel(null);requestAnimationFrame(focus)}
    else setPanel(p)
 }
 const search=query.trim().toLowerCase()
 const shown=models.filter(m=>[m.label,m.id,...Object.values(m.variants)].some(s=>s.toLowerCase().includes(search)))
 const catalogSearch=catalogQuery.trim().toLowerCase()
 const shownProviders=catalog.filter(p=>[p.name,p.id].some(s=>s.toLowerCase().includes(catalogSearch)))
 const baseNow=baseDraft.trim().replace(/\/+$/,'')
 const baseChanged=!!apiChoice&&installed.includes(apiChoice.id)&&!!storedBase&&baseNow!==storedBase.replace(/\/+$/,'')
 const keyRequired=!keyDraft.trim()&&!localBase(baseDraft)&&(!apiChoice||!installed.includes(apiChoice.id)||baseChanged)
 const defaultLabel=models.find(m=>m.id===defaultName||Object.values(m.variants).includes(defaultName||''))?.label||defaultName
 const modelName=model?shortModelName(selected?.label||model):defaultLabel?shortModelName(defaultLabel.replace(/\s*\((?:low|medium|high|xhigh|max|ultra|minimal|none|persistent)\)$/i,'')):t.default
 // Resolve the logo from the selected model only; never mix in the provider
 // default label, otherwise a hand-typed id would inherit the default's brand.
 const brandText=selected?selected.id+' '+selected.label:model||defaultLabel||''
 const result=!!answer||busy
 function choose(id:string){
   save(provider,id);setModel(id);setPanel(null);setError('');requestAnimationFrame(focus)
 }
 function chooseModel(m:Model){
   const ids=Object.values(m.variants)
   const remembered=pref('effort:'+provider+':'+m.id)
   choose(ids.find(id=>id===search)||ids.find(id=>id===model)||m.variants[remembered]||m.variants.medium||ids[0]||m.id)
 }
 function storeEffort(level:string){
   save(effortKey,level)
   setEffortSaved(prev=>({...prev,[effortKey]:level}))
 }
 function chooseEffort(level:string){
   storeEffort(level)
   choose(selected?.variants[level]||model)
 }
 function selectEffort(level:string){
   storeEffort(level)
   if(provider!=='agy'||!level)return
   const next=selected?.variants[level]
   if(next&&next!==model){save(provider,next);setModel(next)}
 }
 return <div ref={card} className={'card '+(theme==='system'?(systemLight?'light':'dark'):theme)}
   style={{'--opacity':transparent?1-transparency/100:1} as CSSProperties}>
   <header onMouseDown={e=>{if(e.button===0&&!(e.target as Element).closest('button'))void getCurrentWindow().startDragging()}}>
      <button className={'icon '+(panel==='settings'?'selected':'')} data-tip={panel==='settings'?t.close:t.settings} aria-label={t.settings} onClick={()=>toggle('settings')}><Settings2/></button>
   </header>
   {panel==='language'?<LanguagePanel locale={locale} system={system} back={backToSettings}
     choose={code=>{setError('');select(code);backToSettings()}}/>:panel==='settings'?<section className="settings">
     <button className="back" data-tip={t.back+' · Esc'} onClick={()=>toggle('settings')}><ArrowLeft/> {t.settings}</button>
     <div className="setting name-setting">
       <UserRound/>
       <div><label htmlFor="display-name">{t.displayName}</label>
         <small id="name-notice">{t.nameNotice}</small>
       </div>
       <div className="name-field">
         <input ref={nameField} id="display-name" dir="auto" value={nameDraft} maxLength={32} placeholder={t.namePlaceholder}
           autoComplete="off" spellCheck={false} aria-describedby="name-notice"
           onChange={e=>changeName(e.currentTarget.value)}
           onBlur={()=>setNameDraft(name)}
           onKeyDown={e=>{
             if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();e.stopPropagation();toggle('settings')}
           }}/>
         {name&&<button className="icon" aria-label={t.clearName} data-tip={t.clearName}
           onClick={()=>{changeName('');nameField.current?.focus()}}><X/></button>}
       </div>
     </div>
     <button ref={languageButton} className="language-link" data-tip={t.language} onClick={()=>setPanel('language')}>
       <Languages/>{t.language}<span>{choice==='system'?t.system+' · ':''}<bdi>{languages[lang]}</bdi></span><ChevronRight/>
     </button>
     <ShortcutRecorder t={t} value={hotkey} bind={bind}/>
     <div className="setting" role="group" aria-label={t.appearance}>
       <Palette/>{t.appearance}
       <div className="themes">
         {([['dark',t.dark,Moon],['light',t.light,Sun],['system',t.system,Monitor]] as const).map(([id,name,Icon])=>
           <button key={id} data-tip={t.appearance+' · '+name} aria-pressed={theme===id} onClick={()=>{save('theme',id);setTheme(id)}}><Icon/>{name}</button>)}
       </div>
     </div>
     <div className="setting">
       <Blend/>{t.opacity}
       <input aria-label={t.opacity} type="range" min="10" max="75" step="1" disabled={!transparent}
         style={{'--fill':(transparency-10)/65*100+'%'} as CSSProperties}
         value={transparency} aria-valuetext={percent(lang,transparency)}
         onChange={e=>{setTransparency(+e.target.value);save('transparency',e.target.value)}}/>
       <output>{percent(lang,transparent?transparency:0)}</output>
       <button className="switch" data-tip={t.opacity} aria-label={t.opacity} role="switch" aria-checked={transparent} onClick={()=>{
         save('transparent',transparent?'off':'on');setTransparent(!transparent)
       }}><span/></button>
     </div>
     <label><Brain/>{t.effortSlider}<button className="switch" role="switch" aria-label={t.effortSlider} aria-checked={effortSlider}
       data-tip={t.effortSlider}
       onClick={()=>{save('effortSlider',effortSlider?'off':'on');setEffortSlider(!effortSlider)}}><span/></button></label>
     <label><MessageCircle/>{t.greetings}<button className="switch" role="switch" aria-label={t.greetings} aria-checked={showGreetings}
       data-tip={t.greetings}
       onClick={()=>{save('showGreetings',showGreetings?'off':'on');setShowGreetings(!showGreetings)}}><span/></button></label>
     <label><Gauge/>{t.limits}<button className="switch" role="switch" aria-label={t.limits} aria-checked={showQuotas}
       data-tip={t.limits}
       onClick={()=>{save('showQuotas',showQuotas?'off':'on');setShowQuotas(!showQuotas)}}><span/></button></label>
     <label><Power/>{t.startup}<button data-tip={t.startup} aria-label={t.startup}  role="switch" aria-checked={startup} className="switch" onClick={()=>void invoke<boolean>('startup',{enabled:!startup}).then(setStartup).catch(e=>setError(String(e)))}><span/></button></label>
     <p className="usage"><strong>{t.account}</strong> {t.cost} {showQuotas?t.on:t.off}</p>
     <p>{t.independent}</p>
     <p>{t.keys}</p>
   </section>:<>
    <div className="compose" onClick={()=>{setPanel(null);focus()}}>
      {attachment&&<div className={'preview '+attachment.kind}>
        <img src={attachment.preview} alt={attachment.kind==='video'?attachment.name:t.image}/>
        {attachment.kind==='video'&&attachment.duration>0&&<span className="duration">{formatDuration(attachment.duration)}</span>}
        {!result&&<button className="icon" aria-label={attachment.kind==='video'?t.removeVideo:t.remove} data-tip={attachment.kind==='video'?t.removeVideo:t.remove} onClick={()=>setAttachment(null)}><X/></button>}
      </div>}
      <textarea dir="auto" autoFocus spellCheck={false} aria-label={askLabel} rows={1} ref={input}
       className={hint.fading?'hint-out':''} placeholder={placeholder} value={text} readOnly={result} maxLength={22000}
       onChange={e=>setText(e.target.value)}
       onPaste={e=>{const f=e.clipboardData.files[0];if(f&&!result){e.preventDefault();void attach(f)}}}
       onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!result){e.preventDefault();void send()}}}/>
    </div>
    {result&&<section className="response">
      {answer?<article dir="auto"><Markdown remarkPlugins={[gfm]} skipHtml components={{
        a:({children,href})=>{
          const url=sourceUrl(href)
          if(!url)return <span>{children}</span>
          const host=url.hostname.replace(/^www\./,'')
          const plain=children===href||children===url.href||children===host||children===url.hostname
          const open=()=>void invoke('open_source',{href:url.href}).catch(()=>setError(t.linkError))
          return <a role="link" tabIndex={0} title={url.href} onClick={open} onKeyDown={e=>{if(e.key==='Enter')open()}}>
            {plain?<bdi>{host}</bdi>:children}<ArrowUpRight/>{!plain&&<small><bdi>{host}</bdi></small>}
          </a>
        },img:({alt})=><span>{alt}</span>
      }}>{answer}</Markdown></article>:<div className="waiting" role="status">{t[status]}</div>}
    </section>}
    <footer>
     {!result&&vision&&<>
       <input ref={picker} type="file" hidden accept="image/png,image/jpeg,video/mp4,video/webm,video/quicktime,video/ogg,.mp4,.m4v,.webm,.mov,.ogv,.ogg" onChange={e=>{void invoke('file_dialog',{open:false}).catch(()=>{});void attach(e.target.files?.[0]);e.target.value=''}}/>
       <button className="icon add" data-tip={t.attach+' · Ctrl + V'} aria-label={t.attach} disabled={preparing} onClick={()=>void openPicker()}><Paperclip/></button><div className="divider"/>
     </>}
     <button data-tip={t.provider+' · '+t.model} className={'picker '+(panel==='picker'?'selected':'')} disabled={result||preparing} onClick={()=>toggle('picker')}><SymbolIcon id={provider} model={brandText}/><span className="pick-text"><span className="pick-provider">{providerName(provider)}</span>{!result&&<><span className="pick-sep">·</span><span className="pick-model">{modelName}</span></>}</span>{!result&&<ChevronDown className="caret"/>}</button>
     {!result&&<button className={'effort '+(panel==='effort'?'selected':'')} aria-label={t.effort}
       disabled={!choices.length} data-tip={choices.length?t.effort:autoLabel?t.default+' · '+autoLabel:!model?t.model:t.unknownLevel}
       onClick={()=>toggle('effort')}><Brain/>{levelName(effort)||automaticText}<ChevronDown className="caret"/></button>}
     <div className="space"/>
     {!result&&isCli(provider)&&<button className={'icon web '+web+(panel==='web'?' selected':'')} aria-label={webTitle}
       data-tip={webTitle} aria-expanded={panel==='web'} onClick={()=>toggle('web')}>
       <WebIcon/>
     </button>}
     {busy?<button className="pill" data-tip={t.stop} onClick={stop}><Square fill="currentColor" size={12}/>{t.stop}</button>:answer?<>
       <button className="icon" aria-label={t.retry} data-tip={t.retry} onClick={()=>void send()}><RotateCcw/></button>
       <button className="pill" data-tip={t.copy} onClick={async()=>{try{await navigator.clipboard.writeText(answer);setCopied(true);setTimeout(()=>setCopied(false),1800)}catch{setError(t.copyError)}}}>{copied?<Check/>:<Copy/>}{copied?t.copied:t.copy}</button>
       <button className="send new" data-tip={t.newQuestion+' · Ctrl + Enter'} onClick={reset}><Plus/>{t.newQuestion}</button>
     </>:<button className="send" aria-label={t.send} data-tip={!installed.includes(provider)?t.provider:!text.trim()&&!attachment?askLabel:t.send+' · Enter'} disabled={preparing||(!text.trim()&&!attachment)||!installed.includes(provider)} onClick={()=>void send()}><ArrowUp size={21} strokeWidth={2.4}/></button>}
    </footer>
    {panel==='web'&&<section className="menu web-menu" aria-label={t.web} onKeyDown={e=>{
      const buttons=Array.from(e.currentTarget.querySelectorAll('button'))
      const index=buttons.indexOf(e.target as HTMLButtonElement)
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault()
        buttons[(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()
      }
    }}>
      {webModes.map(mode=>{
        const Icon=webIcons[mode]
        return <button key={mode} aria-pressed={web===mode} autoFocus={web===mode}
          data-tip={t.web+' · '+webLabels[mode]}
          onClick={()=>{
            if(mode!==web){save('web',mode);setWeb(mode);hint.first()}
            toggle('web')
          }}>
          <Icon/><span>{webLabels[mode]}<small>{webTips[mode]}</small></span>
          {web===mode&&<Check/>}
        </button>
      })}
    </section>}
    {panel==='picker'&&<section className="menu picker-menu">
      <div className="provider-bar">
      <div ref={providerTabs} className="provider-tabs" role="tablist" aria-label={t.provider} onKeyDown={e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
        const tabs=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
        const index=tabs.indexOf(e.target as HTMLButtonElement)
        if(index<0)return
        e.preventDefault()
        const rtl=lang==='ar'
        const next=e.key==='Home'?0:e.key==='End'?tabs.length-1
          :index+(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)*(rtl&&e.key!=='ArrowUp'&&e.key!=='ArrowDown'?-1:1)
        tabs[(next+tabs.length)%tabs.length]?.focus()
      }}>
        {cliProviders.map(p=>{
          const ready=installed.includes(p)
          return <button key={p} role="tab" aria-selected={p===provider} className={'provider-tab'+(p===provider?' active':'')}
            disabled={!ready||preparing||!!attachment}
            data-tip={menuName(p)+' · '+(ready?(attachment?(attachment.kind==='video'?t.removeVideo:t.remove):t.use):blocked.includes(p)?t.unverified:t.missing)}
            onClick={()=>changeProvider(p,false)}>
            <SymbolIcon id={p}/>{names[p]}{!ready&&<small>{blocked.includes(p)?t.unverified:t.missing}</small>}
          </button>
        })}
        {apiProviders.map(p=><button key={p} role="tab" aria-selected={p===provider} className={'provider-tab'+(p===provider?' active':'')}
          disabled={preparing||!!attachment}
          data-tip={providerName(p)+' · '+(attachment?(attachment.kind==='video'?t.removeVideo:t.remove):t.use)}
          onClick={()=>changeProvider(p,false)}>
          <SymbolIcon id={p}/>{providerName(p)}
        </button>)}
      </div>
      <button className="provider-tab add-tab" disabled={!!attachment} aria-label={t.addProvider}
        data-tip={attachment?(attachment.kind==='video'?t.removeVideo:t.remove):t.addProvider}
        onClick={()=>{setCatalogQuery('');setApiChoice(null);setPanel('catalog')}}><Plus/></button>
      </div>
      <div className="search"><Search/><input autoFocus value={query} placeholder={t.search} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&search){if(shown.length)chooseModel(shown[0]);else choose(query.trim())}}}/></div>
      <div className="list">
        {!query&&<button data-tip={t.default} onClick={()=>choose('')}>{t.default} <small className="default-info">{defaultInfo}</small><div className="space"/>{!model&&<Check/>}</button>}
        {shown.map(m=><button data-tip={t.use+' · '+m.label} key={m.id} onClick={()=>chooseModel(m)}>{!isCli(provider)&&<ModelIcon model={m.id+' '+m.label}/>}{m.label}<div className="space"/>{selected===m&&<Check/>}</button>)}
        {!shown.length&&query.trim()&&<button data-tip={t.use} onClick={()=>choose(query.trim())}>{t.use} · {query.trim()}</button>}
        {loading&&<p>{t.loading}</p>}
      </div>
      {showQuotas&&installed.includes(provider)&&isCli(provider)&&<QuotaRows locale={locale} entry={quotas[provider]}/>}
      <p className="usage">{t.cost}</p>
    </section>}
    {panel==='catalog'&&<section className="menu">
      <button className="back" data-tip={t.back+' · Esc'} onClick={()=>setPanel('picker')}><ArrowLeft/>{t.addProvider}</button>
      <div className="search"><Search/><input autoFocus value={catalogQuery} placeholder={t.searchProviders} onChange={e=>setCatalogQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&shownProviders.length)chooseApi(shownProviders[0])}}/></div>
      <div className="list">
        {shownProviders.map(p=><button key={p.id} data-tip={p.name+' · '+(installed.includes(p.id)?t.configured:t.use)} onClick={()=>chooseApi(p)}>
          <SymbolIcon id={p.id}/><span className="provider-label">{p.name}</span><div className="space"/>{installed.includes(p.id)&&<small>{t.configured}</small>}<ChevronRight className="caret"/>
        </button>)}
        {!shownProviders.length&&<p>{catalogLoading?t.loading:t.catalogError}</p>}
      </div>
      {shownProviders.length>0&&<button className="catalog-refresh" data-tip={t.refresh} onClick={reloadCatalog}><RotateCcw/><small>{catalogLoading?t.loading:t.refresh}</small></button>}
    </section>}
    {panel==='apikey'&&apiChoice&&<section className="settings api-key-panel">
      <button className="back" data-tip={t.back+' · Esc'} onClick={()=>{setApiChoice(null);setPanel('catalog')}}><ArrowLeft/>{apiChoice.name}</button>
      <form className="key-form" onSubmit={e=>{e.preventDefault();void saveKey()}}>
        <div className="setting">
          <KeyRound/>{t.apiKey}
          <div className="name-field key-field">
            <input type="password" autoFocus autoComplete="off" spellCheck={false} value={keyDraft} aria-label={t.apiKey}
              placeholder={installed.includes(apiChoice.id)?'••••••••':apiChoice.env||t.apiKeyPlaceholder}
              onChange={e=>setKeyDraft(e.target.value)}/>
          </div>
        </div>
        <p className="key-hint">{t.apiKeyHint}</p>
        <div className="setting">
          <GlobeLock/>{t.baseUrl}
          <div className="name-field key-field">
            <input dir="ltr" autoComplete="off" spellCheck={false} value={baseDraft} aria-label={t.baseUrl}
              onChange={e=>setBaseDraft(e.target.value)}/>
          </div>
        </div>
        {baseChanged&&<p className="key-hint warn">{t.apiBaseChanged}</p>}
        <p className="key-hint">{t.apiNote}</p>
        <div className="key-actions">
          {installed.includes(apiChoice.id)&&<button type="button" className="pill danger" onClick={()=>void removeProvider(apiChoice.id)}><Trash2/>{t.removeProvider}</button>}
          <div className="space"/>
          <button type="submit" className="pill primary" disabled={savingKey||keyRequired}>
            {savingKey?t.saving:<><Check/>{t.save}</>}
          </button>
        </div>
      </form>
    </section>}
    {panel==='effort'&&(effortSlider
      ?<EffortSlider choices={choices} effort={effort} automaticText={automaticText} autoLabel={autoLabel}
        modelName={modelName} canAuto={!variant} t={t} levelName={levelName} select={selectEffort} reset={()=>selectEffort('')}/>
      :<section className="menu reasoning">
        <div className="list">
          {(variant?choices:['',...choices]).map(level=>
            <button key={level} data-tip={level?t.effort+' · '+levelName(level):t.default} onClick={()=>chooseEffort(level)}>
              {levelName(level)||t.auto}{!level&&<small className="default-info">{autoLabel||t.unknownLevel}</small>}<div className="space"/>{level===effort&&<Check/>}
            </button>)}
        </div>
      </section>)}
   </>}
   <Tooltip/>
   {error&&<aside role="alert"><AlertCircle/>{error}<button className="icon" aria-label={t.close} data-tip={t.close} onClick={()=>setError('')}><X/></button></aside>}
 </div>
}
void systemLanguage().then(system=>createRoot(document.getElementById('root')!).render(<App system={system}/>))
