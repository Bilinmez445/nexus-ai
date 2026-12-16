import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
import { marked } from "https://cdn.jsdelivr.net/npm/marked@15.0.7/+esm";
import DOMPurify from "https://cdn.jsdelivr.net/npm/dompurify@3.2.6/+esm";

const $ = id => document.getElementById(id);
const STORAGE_KEY = "nexus_local_chats_v21";
const MODEL_ID = "onnx-community/Qwen2.5-0.5B-Instruct";
let chats = loadChats(), activeId = chats[0]?.id || null;
let generator = null, loading = false, busy = false, toastTimer;

function uid(){return crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random();}
function loadChats(){try{const v=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]");return Array.isArray(v)?v:[]}catch{return[]}}
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(chats))}catch{toast("Tarayıcı depolama alanı dolmuş olabilir.")}}
function active(){return chats.find(c=>c.id===activeId)||null}
function toast(s){const el=$("toast");el.textContent=s;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2400)}
function setStatus(s,ready=false){$("statusText").textContent=s;$("statusDot").classList.toggle("ready",ready)}
function setStartup(message,detail,percent=0,state="loading"){
 const panel=$("startupLoad"); if(!panel)return;
 panel.classList.toggle("ready",state==="ready"); panel.classList.toggle("error",state==="error");
 $("startupTitle").textContent=message; $("startupDescription").textContent=detail;
 $("startupPercent").textContent=state==="ready"?"✓":state==="error"?"!":Math.round(percent)+"%";
 $("startupBar").style.width=Math.max(0,Math.min(100,percent))+"%";
 $("startupSpinner").style.display=state==="ready"?"block":"block";
}
function titleFor(s){s=s.replace(/\s+/g," ").trim();return s.length>30?s.slice(0,30)+"…":s||"Yeni sohbet"}
function newChat(){const c={id:uid(),title:"Yeni sohbet",messages:[]};chats.unshift(c);activeId=c.id;save();render();$("prompt").focus();$("sidebar").classList.remove("open")}
function ensureChat(){if(!active())newChat();return active()}
function render(){
 const list=$("history");list.replaceChildren();
 chats.forEach(c=>{const b=document.createElement("button");b.className="history-item"+(c.id===activeId?" active":"");b.textContent="◌  "+(c.title||"Yeni sohbet");b.onclick=()=>{activeId=c.id;render();$("sidebar").classList.remove("open")};list.append(b)});
 const c=active();$("chatTitle").textContent=c?.title||"Yeni sohbet";$("welcome").style.display=c&&c.messages.length?"none":"block";
 const box=$("messages");box.replaceChildren();if(c)c.messages.forEach(m=>box.append(makeMessage(m)));
 if(busy){const row=document.createElement("div");row.className="message assistant";const av=document.createElement("div");av.className="avatar";av.textContent="N";const bubble=document.createElement("div");bubble.className="bubble";const dots=document.createElement("div");dots.className="typing";dots.innerHTML="<i></i><i></i><i></i>";bubble.append(dots);row.append(av,bubble);box.append(row)}
 $("conversation").scrollTop=$("conversation").scrollHeight;
}
function makeMessage(m){
 const row=document.createElement("article");row.className="message "+(m.role==="user"?"user":"assistant");
 const av=document.createElement("div");av.className="avatar";av.textContent=m.role==="user"?"S":"N";
 const bubble=document.createElement("div");bubble.className="bubble";
 if(m.role==="user")bubble.textContent=m.text;
 else{
  bubble.innerHTML=DOMPurify.sanitize(marked.parse(m.text,{breaks:true,gfm:true}),{USE_PROFILES:{html:false}});
  decorateCode(bubble);const actions=document.createElement("div");actions.className="message-actions";
  const copy=document.createElement("button");copy.textContent="Yanıtı kopyala";copy.onclick=()=>copyText(m.text);actions.append(copy);bubble.append(actions);
 }
 row.append(av,bubble);return row;
}
function decorateCode(root){
 root.querySelectorAll("pre").forEach(pre=>{if(pre.parentElement.classList.contains("code-wrap"))return;
  const code=pre.querySelector("code");const lang=[...(code?.classList||[])].find(c=>c.startsWith("language-"))?.slice(9)||"code";
  const wrap=document.createElement("div");wrap.className="code-wrap";const head=document.createElement("div");head.className="code-head";
  const label=document.createElement("span");label.textContent=lang.toUpperCase();const btn=document.createElement("button");btn.className="copy-code";btn.textContent="Kopyala";btn.onclick=()=>copyText(code?.textContent||"");
  head.append(label,btn);pre.replaceWith(wrap);wrap.append(head,pre);
 });
}
function copyText(text){if(navigator.clipboard?.writeText)navigator.clipboard.writeText(text).then(()=>toast("Panoya kopyalandı.")).catch(()=>fallbackCopy(text));else fallbackCopy(text)}
function fallbackCopy(text){const t=document.createElement("textarea");t.value=text;document.body.append(t);t.select();try{document.execCommand("copy");toast("Panoya kopyalandı.")}catch{toast("Kopyalama başarısız.")}t.remove()}
function resize(){const t=$("prompt");t.style.height="auto";t.style.height=Math.min(t.scrollHeight,160)+"px"}

async function loadModel(){
 if(generator){toast("Model zaten hazır.");return}if(loading)return;
 loading=true;$("loadModelBtn").disabled=true;$("loadProgress").hidden=false;setStartup("NEXUS modeli yükleniyor","İlk ziyarette model dosyaları internetten indirilir. Sonraki açılışlarda önbellek kullanılabilir.",0,"loading");
 $("progressBar").style.width="0%";$("progressText").textContent="Model hazırlanıyor...";$("progressPercent").textContent="";
 setStatus("Model indiriliyor...");env.allowLocalModels=false;env.useBrowserCache=true;
 let device=$("webgpuCheck").checked&&navigator.gpu?"webgpu":"wasm";
 const progress=info=>{
  if(info.status==="progress"&&Number.isFinite(info.progress)){const p=Math.max(0,Math.min(100,info.progress));$("progressBar").style.width=p+"%";$("progressText").textContent=info.file||"Model indiriliyor...";$("progressPercent").textContent=Math.round(p)+"%";setStartup("Model indiriliyor",info.file||"Model dosyaları indiriliyor...",p,"loading")}
  else if(info.status==="initiate"){$("progressText").textContent="İndiriliyor: "+(info.file||"model");setStartup("Model dosyaları indiriliyor",info.file||"İlk kurulum yapılıyor...",0,"loading")}
  else if(info.status==="ready")$("progressText").textContent="Model başlatılıyor...";
 };
 try{
  try{generator=await pipeline("text-generation",MODEL_ID,{device,dtype:"q4",progress_callback:progress})}
  catch(gpuError){if(device!=="webgpu")throw gpuError;setStatus("WebGPU açılamadı; WASM deneniyor...");$("progressText").textContent="Grafik hızlandırması açılamadı. WASM deneniyor...";device="wasm";generator=await pipeline("text-generation",MODEL_ID,{device,dtype:"q4",progress_callback:progress})}
  $("progressBar").style.width="100%";$("progressText").textContent="Model hazır";$("progressPercent").textContent="100%";setStatus("Yerel model hazır",true);setStartup("NEXUS hazır","Model yüklendi. Artık sohbet edebilirsin.",100,"ready");toast("NEXUS hazır.");setTimeout(()=>$("settingsModal").classList.remove("open"),700);
 }catch(e){generator=null;setStatus("Model yüklenemedi");$("progressText").textContent="Yükleme başarısız: "+(e?.message||String(e));setStartup("Model yüklenemedi","İnternetini kontrol et. Yeniden denemek için Model ayarları bölümünü aç.",0,"error");toast("Model yüklenemedi. Model ayarlarından tekrar deneyebilirsin.")}
 finally{loading=false;$("loadModelBtn").disabled=false}
}
async function sendMessage(raw){
 const text=raw.trim();if(!text||busy)return;
 if(!generator){$("settingsModal").classList.add("open");toast("Önce modeli yüklemelisin.");return}
 const chat=ensureChat();if(!chat.messages.length)chat.title=titleFor(text);
 chat.messages.push({role:"user",text});save();$("prompt").value="";resize();busy=true;$("sendBtn").disabled=true;render();
 try{
  const history=chat.messages.slice(-10).map(m=>({role:m.role,content:m.text}));
  const messages=[{role:"system",content:"Sen NEXUS AI adlı yardımcı bir asistansın. Kullanıcıyla Türkçe konuş. Açık, doğru ve anlaşılır cevap ver. Bilmediğin şeyleri uydurma."},...history];
  const result=await generator(messages,{max_new_tokens:240,do_sample:false,return_full_text:false});
  const generated=result?.[0]?.generated_text;let answer="";
  if(Array.isArray(generated)){const last=[...generated].reverse().find(m=>m.role==="assistant");answer=last?.content||last?.text||""}
  else if(typeof generated==="string")answer=generated;
  else if(generated&&typeof generated.content==="string")answer=generated.content;
  answer=answer.trim();if(!answer)throw new Error("Model boş yanıt döndürdü.");
  chat.messages.push({role:"assistant",text:answer});save();
 }catch(e){chat.messages.push({role:"assistant",text:"Yanıt üretilemedi: "+(e?.message||String(e))});save()}
 finally{busy=false;$("sendBtn").disabled=false;render();$("prompt").focus()}
}
$("newChat").addEventListener("click",newChat);
$("sendBtn").addEventListener("click",()=>sendMessage($("prompt").value));
$("prompt").addEventListener("input",resize);
$("prompt").addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage($("prompt").value)}});
$("settingsBtn").addEventListener("click",()=>$("settingsModal").classList.add("open"));
$("closeModal").addEventListener("click",()=>$("settingsModal").classList.remove("open"));
$("cancelSettings").addEventListener("click",()=>$("settingsModal").classList.remove("open"));
$("settingsModal").addEventListener("click",e=>{if(e.target===$("settingsModal"))$("settingsModal").classList.remove("open")});
$("loadModelBtn").addEventListener("click",loadModel);
$("clearBtn").addEventListener("click",()=>{const c=active();if(!c)return;if(c.messages.length&&!confirm("Bu sohbetin mesajlarını temizlemek istiyor musun?"))return;c.messages=[];c.title="Yeni sohbet";save();render();toast("Sohbet temizlendi.")});
$("menuBtn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
document.querySelectorAll(".suggestions button").forEach(b=>b.addEventListener("click",()=>sendMessage(b.dataset.prompt||"")));
if(!activeId)newChat();else render();
if(!navigator.gpu)setStatus("Model hazırlanıyor · WASM");
// Automatically download/cache the local model when the site opens.
// On later visits Transformers.js can reuse the browser Cache API.
setTimeout(()=>loadModel(),350);
