/* Dopa-Math 保存：記録・ニックネーム・設定は、すべてこの端末の中だけに保存する（外には何も送らない）。
   iPhone アプリ（Capacitor）の中では Preferences、ブラウザでは localStorage を使う */
import { APP } from "./app.js";
import { plugin } from "./device.js";

/* ---------- 保存 ----------
   アプリの中は Preferences（iOS が勝手に消さないアプリ内の保存場所）、ブラウザは localStorage。
   読むのはすぐ答えたいので、起動時に全部読み込んで手元に持っておき、書くときは両方を更新する */
export const Store=(()=>{
  const mem=new Map();let readyP=null;
  const ls={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}},del:k=>{try{localStorage.removeItem(k)}catch(e){}}};
  return{
    // 起動時に1回。アプリの中なら Preferences から全部読み込む
    ready(){
      return readyP||(readyP=(async()=>{
        const P=plugin("Preferences");if(!P)return;
        try{const {keys}=await P.keys();for(const k of keys){const {value}=await P.get({key:k});if(value!=null)mem.set(k,value)}}catch(e){console.error(e)}
      })());
    },
    get(k){if(mem.has(k))return mem.get(k);return plugin("Preferences")?null:ls.get(k)},
    set(k,v){mem.set(k,v);const P=plugin("Preferences");if(P)P.set({key:k,value:v}).catch(e=>console.error(e));else ls.set(k,v)},
    remove(k){mem.delete(k);const P=plugin("Preferences");if(P)P.remove({key:k}).catch(e=>console.error(e));else ls.del(k)}
  };
})();


/* ---------- 記録の置き場所 ----------
   この端末で遊ぶ人（ニックネーム）ごとに、記録・XP・ステージの星を持つ。
   前の版で名前とパスワードで登録した人のデータも、そのまま読める */
const UK=()=>APP.key+"-local-users",MK=()=>APP.key+"-local-me";
const load=()=>{try{return JSON.parse(Store.get(UK()))||{}}catch(e){return {}}};
const keep=u=>Store.set(UK(),JSON.stringify(u));
const who=k=>{const u=load()[k];return u&&{id:k,name:u.name}};
const edit=f=>{const u=load(),k=Store.get(MK());f(u[k]);keep(u)};
export const cloud={
  mode:"local",
  // ニックネームを決める。この端末に1人分だけ。パスワードは持たない
  async register(name){const u=load(),k="_";u[k]=u[k]?{...u[k],name}:{name,recs:[]};keep(u);Store.set(MK(),k);return who(k)},
  async rename(name){edit(x=>x.name=name);return who(Store.get(MK()))},
  async addRecord(r){edit(x=>{x.recs.unshift(r);x.recs=x.recs.slice(0,300)})},
  async listRecords(){return [...(load()[Store.get(MK())]?.recs||[])]},
  async getProfile(){const x=load()[Store.get(MK())]||{};return {xp:x.xp??null,prog:x.prog||{}}},
  async setXp(v){edit(x=>x.xp=v)},
  async addXp(v){edit(x=>x.xp=(x.xp||0)+v)},
  async saveProg(id,stars){edit(x=>{x.prog=x.prog||{};x.prog[id]=stars})}
};
// 起動時：保存してある分を読み込み、前回遊んだ人（いなければ null）を返す
export async function startStorage(){await Store.ready();return who(Store.get(MK()))||null}
