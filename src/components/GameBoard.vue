<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GameState, Space, Player } from '../types'
import { roll, buy, declineBuy, endTurn, buildHouse, sellHouse, mortgage, unmortgage, payJailFine, useJailCard, bid, passBid, declareBankruptcy, proposeTrade } from '../engine/game'
import { canBuild, canSellHouse, mortgageValue, unmortgageCost, ownsMonopoly, calcRent } from '../engine/rules'

const props = defineProps<{ state: GameState }>()
const emit = defineEmits<{ action: []; quit: [] }>()

const s = computed(() => props.state)
const current = computed(() => s.value.players[s.value.current])
const myTurn = computed(() => !current.value.isAI && s.value.phase !== 'gameover')

const selectedSpace = ref<Space | null>(null)
const showTrade = ref(false)
const tradeTo = ref<number>(1)
const tradeMoneyFrom = ref(0)
const tradeMoneyTo = ref(0)
const tradePropFrom = ref<number | null>(null)
const tradePropTo = ref<number | null>(null)

function act(fn: () => void) { fn(); emit('action') }

const boardSpaces = computed(() => s.value.board)
const spaceOwner = (id: number) => { const o = s.value.ownership[id]; return o ? s.value.players.find(p=>p.id===o.owner) : null }
const ownerColor = (id: number) => spaceOwner(id)?.color || 'transparent'

function spaceStyle(id: number) {
  // 11x11 grid. index 0 is bottom-right (GO), going counter-clockwise like monopoly
  // bottom row: 0 at col 11 row 11, 1 at col 10 row 11 ... 10 at col 1 row 11
  // left col: 11 at col 1 row 10 ... 19 at col 1 row 2? easier manual map
  const pos = gridPos(id)
  return { gridColumn: String(pos.c), gridRow: String(pos.r) }
}
function gridPos(id: number): {r:number;c:number} {
  // bottom: 0->(11,11), 1->(11,10), ..., 9->(11,2), 10->(11,1)
  if (id <= 10) return { r: 11, c: 11 - id }
  // left: 11->(10,1), ..., 19->(2,1), 20->(1,1)
  if (id <= 20) return { r: 11 - (id - 10), c: 1 }
  // top: 21->(1,2), ..., 29->(1,10), 30->(1,11)
  if (id <= 30) return { r: 1, c: 1 + (id - 20) }
  // right: 31->(2,11), ..., 39->(10,11)
  return { r: 1 + (id - 30), c: 11 }
}

const playersOnSpace = (id: number) => s.value.players.filter(p => !p.bankrupt && p.position === id)

function groupColor(g?: string) {
  const map: Record<string,string> = { brown:'var(--brown)', lightblue:'var(--lightblue)', pink:'var(--pink)', orange:'var(--orange)', red:'var(--red)', yellow:'var(--yellow)', green:'var(--green)', darkblue:'var(--darkblue)' }
  return g ? (map[g] || '#ccc') : 'transparent'
}

const currentSpace = computed(() => s.value.board[current.value.position])
const canBuyNow = computed(() => s.value.phase==='buy' && !current.value.isAI && (current.value.money >= (currentSpace.value.price||0)))
const auction = computed(() => s.value.auction)
const auctionSpace = computed(() => auction.value ? s.value.board[auction.value.spaceId] : null)
const isMyAuctionTurn = computed(() => auction.value && auction.value.current === humanId() && !current.value.isAI ? true : (auction.value ? !s.value.players[auction.value.current]?.isAI : false))

function humanId() { const h = s.value.players.find(p=>!p.isAI && !p.bankrupt); return h ? h.id : -1 }
function auctionIsMine() { const a=auction.value; if(!a) return false; const p=s.value.players[a.current]; return !!p && !p.isAI; }

const bidAmount = ref(0)
watch(auction, (a)=>{ if(a) bidAmount.value = a.highest + 10 })

function doBid(){ const a=auction.value; if(!a) return; act(()=>bid(props.state, a.current, bidAmount.value)) }
function doPass(){ const a=auction.value; if(!a) return; act(()=>passBid(props.state, a.current)) }

function ownerName(spaceId:number){ const p=spaceOwner(spaceId); return p? p.name : 'À vendre' }

function propActionLabel(sp: Space){
  const o=s.value.ownership[sp.id]; if(!o) return '';
  if(o.mortgaged) return 'Hypothéqué';
  if(o.houses===5) return 'Hôtel';
  if(o.houses>0) return `${o.houses} maison(s)`;
  return '';
}

function myProps(playerId:number){ return s.value.board.filter(sp=>['property','station','utility'].includes(sp.type) && s.value.ownership[sp.id]?.owner===playerId) }
function tradableProps(playerId:number){ return myProps(playerId).filter(sp => (s.value.ownership[sp.id]?.houses||0)===0) }

function doTrade(){
  const from = current.value.id
  const to = tradeTo.value
  if(from===to) return
  const ok = proposeTrade(props.state, { from, to, moneyFrom: tradeMoneyFrom.value||0, moneyTo: tradeMoneyTo.value||0, propsFrom: tradePropFrom.value!=null?[tradePropFrom.value]:[], propsTo: tradePropTo.value!=null?[tradePropTo.value]:[] })
  if(ok){ showTrade.value=false; tradePropFrom.value=null; tradePropTo.value=null; tradeMoneyFrom.value=0; tradeMoneyTo.value=0; emit('action') }
}

function canMortgage(sp: Space){ const o=s.value.ownership[sp.id]; const p=current.value; return o && o.owner===p.id && !o.mortgaged && o.houses===0 && !s.value.board.some(x=>x.group===sp.group && (s.value.ownership[x.id]?.houses||0)>0) }
function canUnmortgage(sp: Space){ const o=s.value.ownership[sp.id]; const p=current.value; return o && o.owner===p.id && o.mortgaged && p.money >= unmortgageCost(sp) }

function statusText(){
  const p=current.value
  if(s.value.phase==='gameover') return 'Partie terminée'
  if(s.value.phase==='roll') return p.inJail ? `${p.name} est en prison — tente un double ou paie.` : `${p.name} doit lancer les dés.`
  if(s.value.phase==='buy') return `${p.name} peut acheter ${currentSpace.value.name}.`
  if(s.value.phase==='auction') return `Enchère en cours pour ${auctionSpace.value?.name}.`
  if(s.value.phase==='endturn') return `${p.name} peut gérer ses propriétés ou terminer son tour.`
  if(s.value.phase==='jail') return `${p.name} est en prison.`
  return ''
}

function diceFace(n:number){ return ['','⚀','⚁','⚂','⚃','⚄','⚅'][n] || String(n) }
</script>

<template>
  <div class="game">
    <header class="topbar">
      <div class="brand" @click="emit('quit')" title="Retour accueil">
        <span class="brand-icon">🐘</span> <span class="brand-name">GANOPOLY</span>
      </div>
      <div class="turn-indicator">
        <span class="dot" :style="{background: current.color}"></span>
        <strong>{{ current.name }}</strong>
        <span class="muted">· {{ statusText() }}</span>
      </div>
      <button class="secondary small" @click="emit('quit')">Quitter</button>
    </header>

    <div class="layout">
      <aside class="side left">
        <div class="panel players-panel">
          <h3>Joueurs</h3>
          <div v-for="p in s.players" :key="p.id" class="p-row" :class="{active:p.id===s.current, bankrupt:p.bankrupt}">
            <span class="dot" :style="{background:p.color}"></span>
            <span class="p-token">{{ p.token }}</span>
            <div class="p-info">
              <div class="p-name">{{ p.name }} <span v-if="p.isAI" class="pill">IA</span> <span v-if="p.inJail" class="pill jail">Prison</span></div>
              <div class="p-money">{{ p.money }} {{ s.config.currency }}</div>
            </div>
            <div class="p-props muted">{{ myProps(p.id).length }} biens</div>
          </div>
        </div>

        <div class="panel log-panel">
          <h3>Journal</h3>
          <ul class="log">
            <li v-for="(l,i) in s.log.slice(0,10)" :key="i" :class="l.kind">{{ l.text }}</li>
          </ul>
        </div>
      </aside>

      <main class="board-wrap">
        <div class="board">
          <div v-for="sp in boardSpaces" :key="sp.id" class="space"
               :class="[sp.type, {selected:selectedSpace?.id===sp.id, owned: !!s.ownership[sp.id]}]"
               :style="spaceStyle(sp.id)"
               @click="selectedSpace = sp">
            <div class="band" :style="{background: groupColor(sp.group)}"></div>
            <div class="sp-name">{{ sp.name }}</div>
            <div class="sp-price" v-if="sp.price">{{ sp.price }}{{ s.config.currency }}</div>
            <div class="sp-price" v-else-if="sp.amount">-{{ sp.amount }}{{ s.config.currency }}</div>
            <div class="sp-icon" v-if="sp.type==='chance'">?</div>
            <div class="sp-icon" v-if="sp.type==='community'">🎁</div>
            <div class="sp-icon" v-if="sp.type==='station'">🚂</div>
            <div class="sp-icon" v-if="sp.type==='utility'">{{ sp.name.includes('Eau') ? '💧' : '💡' }}</div>
            <div class="sp-icon" v-if="sp.type==='gotojail'">👮</div>
            <div class="sp-icon" v-if="sp.type==='jail'">🔒</div>
            <div class="sp-icon" v-if="sp.type==='free'">🌸</div>
            <div class="sp-icon" v-if="sp.type==='go'">⬅️</div>
            <div class="sp-icon" v-if="sp.type==='tax'">💸</div>
            <div class="owner-bar" :style="{background: ownerColor(sp.id)}"></div>
            <div class="houses" v-if="s.ownership[sp.id]?.houses">
              <span v-if="s.ownership[sp.id].houses===5">🏨</span>
              <span v-else>{{ '🏠'.repeat(s.ownership[sp.id].houses) }}</span>
            </div>
            <div class="tokens-here">
              <span v-for="p in playersOnSpace(sp.id)" :key="p.id" class="tok" :title="p.name" :style="{borderColor:p.color}">{{ p.token }}</span>
            </div>
          </div>

          <div class="center">
            <div class="center-card">
              <div class="center-logo">🐘 GANOPOLY</div>
              <div class="center-sub">Monopoly Belgique</div>
              <div class="dice">
                <span class="die">{{ diceFace(s.dice[0]) }}</span>
                <span class="die">{{ diceFace(s.dice[1]) }}</span>
                <span class="dice-total">= {{ s.dice[0]+s.dice[1] }}</span>
              </div>
              <div class="center-msg">{{ statusText() }}</div>
              <div class="piles">
                <div class="pile chance">Chance</div>
                <div class="pile comm">Caisse</div>
              </div>
              <div class="card-pop" v-if="s.lastCard">
                <div class="card-pop-title">{{ s.lastCard.title }}</div>
                <div class="card-pop-text">{{ s.lastCard.text }}</div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <aside class="side right">
        <div class="panel actions-panel">
          <h3>Actions</h3>
          <div class="actions">
            <template v-if="myTurn">
              <button v-if="s.phase==='roll'" @click="act(()=>roll(props.state))">🎲 Lancer les dés</button>
              <template v-if="s.phase==='jail'">
                <button @click="act(()=>roll(props.state))">🎲 Tenter un double</button>
                <button class="secondary" @click="act(()=>payJailFine(props.state))" :disabled="current.money < s.config.jailFine">Payer {{s.config.jailFine}}{{s.config.currency}}</button>
                <button class="secondary" @click="act(()=>useJailCard(props.state))" :disabled="current.jailCards<=0">Utiliser carte ({{current.jailCards}})</button>
              </template>
              <template v-if="s.phase==='buy'">
                <div class="buy-box">
                  <strong>{{ currentSpace.name }}</strong> — {{ currentSpace.price }}{{s.config.currency}}
                </div>
                <button @click="act(()=>buy(props.state))" :disabled="!canBuyNow">Acheter</button>
                <button class="secondary" @click="act(()=>declineBuy(props.state))">Refuser (enchère)</button>
              </template>
              <template v-if="s.phase==='endturn'">
                <button @click="act(()=>endTurn(props.state))">Fin du tour</button>
              </template>
              <button class="secondary small" @click="showTrade=!showTrade">Échanger</button>
              <button class="danger small" @click="act(()=>declareBankruptcy(props.state))">Abandonner</button>
            </template>
            <div v-else class="muted">
              <span v-if="current.isAI">🤖 {{ current.name }} réfléchit...</span>
              <span v-else>En attente...</span>
            </div>
          </div>
        </div>

        <div class="panel auction-panel" v-if="auction && auctionSpace">
          <h3>Enchère</h3>
          <p><strong>{{ auctionSpace.name }}</strong> ({{ auctionSpace.price }}{{s.config.currency}})</p>
          <p class="muted">Meilleure offre : {{ auction.highest }}{{s.config.currency}} <span v-if="auction.highestBidder!=null">par {{ s.players[auction.highestBidder].name }}</span></p>
          <p>Tour : <strong>{{ s.players[auction.current].name }}</strong></p>
          <div v-if="auctionIsMine()" class="bid-row">
            <input type="number" v-model.number="bidAmount" :min="auction.highest+1" :max="s.players[auction.current].money" style="width:100px" />
            <button class="small" @click="doBid">Miser</button>
            <button class="secondary small" @click="doPass">Passer</button>
          </div>
          <div v-else class="muted">L'IA fait son choix...</div>
        </div>

        <div class="panel selected-panel" v-if="selectedSpace">
          <h3>Propriété</h3>
          <div class="prop-card">
            <div class="prop-band" :style="{background: groupColor(selectedSpace.group)}">{{ selectedSpace.name }}</div>
            <div class="prop-body">
              <p v-if="selectedSpace.price">Prix : <strong>{{ selectedSpace.price }}{{s.config.currency}}</strong></p>
              <p v-if="selectedSpace.rent && selectedSpace.type==='property'" class="rent-lines">
                Loyer nu : {{selectedSpace.rent[0]}}{{s.config.currency}}<br/>
                1 maison : {{selectedSpace.rent[1]}} · 2 : {{selectedSpace.rent[2]}}<br/>
                3 : {{selectedSpace.rent[3]}} · 4 : {{selectedSpace.rent[4]}}<br/>
                Hôtel : {{selectedSpace.rent[5]}}{{s.config.currency}}
              </p>
              <p v-if="selectedSpace.type==='station'" class="rent-lines">Loyer : 25 / 50 / 100 / 200 selon le nombre de gares.</p>
              <p v-if="selectedSpace.type==='utility'" class="rent-lines">Loyer : 4× les dés (1 service) ou 10× (2 services).</p>
              <p class="muted">Propriétaire : {{ ownerName(selectedSpace.id) }} <span v-if="propActionLabel(selectedSpace)">· {{ propActionLabel(selectedSpace) }}</span></p>
              <div class="prop-actions" v-if="myTurn && s.ownership[selectedSpace!.id]?.owner===current.id">
                <button class="small" v-if="canBuild(s, current.id, selectedSpace!.id)" @click="act(()=>buildHouse(props.state, selectedSpace!.id))">Construire ({{selectedSpace!.houseCost}}{{s.config.currency}})</button>
                <button class="small secondary" v-if="canSellHouse(s, current.id, selectedSpace!.id)" @click="act(()=>sellHouse(props.state, selectedSpace!.id))">Vendre maison</button>
                <button class="small secondary" v-if="canMortgage(selectedSpace!)" @click="act(()=>mortgage(props.state, selectedSpace!.id))">Hypothéquer (+{{mortgageValue(selectedSpace!)}}{{s.config.currency}})</button>
                <button class="small secondary" v-if="canUnmortgage(selectedSpace!)" @click="act(()=>unmortgage(props.state, selectedSpace!.id))">Lever hypothèque ({{unmortgageCost(selectedSpace!)}}{{s.config.currency}})</button>
              </div>
            </div>
          </div>
        </div>

        <div class="panel trade-panel" v-if="showTrade && myTurn">
          <h3>Échange simple</h3>
          <label>Avec :
            <select v-model.number="tradeTo">
              <option v-for="p in s.players.filter(p=>p.id!==current.id && !p.bankrupt)" :key="p.id" :value="p.id">{{ p.name }}</option>
            </select>
          </label>
          <div class="trade-cols">
            <div>
              <div class="muted">Tu donnes</div>
              <label>€ <input type="number" min="0" v-model.number="tradeMoneyFrom" style="width:80px"/></label>
              <select v-model="tradePropFrom"><option :value="null">— aucune propriété —</option><option v-for="sp in tradableProps(current.id)" :key="sp.id" :value="sp.id">{{sp.name}}</option></select>
            </div>
            <div>
              <div class="muted">Tu reçois</div>
              <label>€ <input type="number" min="0" v-model.number="tradeMoneyTo" style="width:80px"/></label>
              <select v-model="tradePropTo"><option :value="null">— aucune propriété —</option><option v-for="sp in tradableProps(tradeTo)" :key="sp.id" :value="sp.id">{{sp.name}}</option></select>
            </div>
          </div>
          <button class="small" @click="doTrade">Proposer (auto-accepté)</button>
        </div>
      </aside>
    </div>
  </div>
</template>
<style scoped>
.game{padding:12px; max-width:1700px; margin:0 auto;}
.topbar{display:flex; align-items:center; gap:16px; justify-content:space-between; margin-bottom:12px; flex-wrap:wrap;}
.brand{display:flex; align-items:center; gap:8px; cursor:pointer;}
.brand-icon{font-size:2rem;}
.brand-name{font-family:'Baloo 2',cursive; font-size:1.8rem; color:#5a3d2e;}
.turn-indicator{display:flex; align-items:center; gap:8px; background:#fffaf1; padding:8px 14px; border-radius:999px; border:2px solid var(--line);}
.dot{width:14px; height:14px; border-radius:50%; display:inline-block; border:2px solid rgba(0,0,0,.15); flex-shrink:0;}
.layout{display:grid; grid-template-columns: 280px minmax(0,1fr) 320px; gap:14px; align-items:start;}
.side{display:flex; flex-direction:column; gap:12px;}
.panel h3{margin:0 0 10px; font-size:1.05rem; color:#5a3d2e;}

/* players */
.p-row{display:flex; align-items:center; gap:8px; padding:8px 6px; border-radius:10px; border:1px solid transparent;}
.p-row.active{background:#f6efe2; border-color:var(--gold);}
.p-row.bankrupt{opacity:.45; text-decoration:line-through;}
.p-token{font-size:1.3rem;}
.p-info{flex:1; min-width:0;}
.p-name{font-weight:700; font-size:.92rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;}
.p-money{color:var(--sage); font-weight:700;}
.p-props{font-size:.8rem;}

/* log */
.log{list-style:none; padding:0; margin:0; max-height:260px; overflow:auto; font-size:.82rem;}
.log li{padding:5px 0; border-bottom:1px dashed #eadfce;}
.log li.bad{color:#b05a4a;}
.log li.good{color:#5e7f5b;}
.log li.card{color:#6a5a86;}

/* board */
.board-wrap{min-width:0;}
.board{
  display:grid;
  grid-template-columns: repeat(11, minmax(0, 1fr));
  grid-template-rows: repeat(11, minmax(58px, auto));
  gap:2px;
  background:#cdbfa8;
  border:4px solid #8a7663;
  border-radius:10px;
  padding:4px;
  box-shadow:var(--shadow);
  aspect-ratio: 1 / 1;
}
.space{
  background:#fbf6ec;
  border:1px solid #d8cabb;
  border-radius:4px;
  padding:2px;
  font-size:.58rem;
  text-align:center;
  position:relative;
  display:flex; flex-direction:column; justify-content:flex-start;
  min-width:0; overflow:hidden; cursor:pointer;
}
.space:hover{filter:brightness(.97);}
.space.selected{outline:2px solid var(--gold); z-index:2;}
.band{height:10px; border-radius:2px; margin:-2px -2px 2px -2px; flex-shrink:0;}
.sp-name{font-weight:700; line-height:1.15; word-break:break-word; overflow:hidden; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical;}
.sp-price{color:var(--ink-soft); margin-top:auto; font-size:.55rem;}
.sp-icon{font-size:1rem; line-height:1.1; margin:1px 0;}
.owner-bar{height:5px; border-radius:2px; margin-top:2px;}
.houses{font-size:.55rem; line-height:1; margin-top:1px;}
.tokens-here{display:flex; flex-wrap:wrap; gap:2px; justify-content:center; margin-top:2px;}
.tok{font-size:.85rem; background:#fffaf1; border-radius:50%; border:2px solid #ccc; width:22px; height:22px; display:inline-flex; align-items:center; justify-content:center; line-height:1;}

.center{grid-column:2 / 11; grid-row:2 / 11; background:#f6efe2; border-radius:6px; display:flex; align-items:center; justify-content:center; padding:16px; border:2px dashed #d8cabb;}
.center-card{text-align:center; max-width:420px;}
.center-logo{font-family:'Baloo 2',cursive; font-size:2.4rem; color:#5a3d2e;}
.center-sub{color:var(--ink-soft); margin-bottom:10px;}
.dice{display:flex; align-items:center; justify-content:center; gap:10px; margin:10px 0;}
.die{font-size:2.6rem; line-height:1;}
.dice-total{font-size:1.1rem; color:var(--ink-soft); font-weight:700;}
.center-msg{margin:10px 0; font-weight:700; color:#5a3d2e; min-height:2.4em;}
.piles{display:flex; gap:12px; justify-content:center; margin:10px 0;}
.pile{padding:14px 18px; border-radius:8px; border:2px solid #cdbfa8; font-weight:700; font-family:'Baloo 2',cursive; min-width:110px;}
.pile.chance{background:#f9eab8; transform:rotate(-4deg);}
.pile.comm{background:#dcead8; transform:rotate(3deg);}
.card-pop{margin-top:14px; background:#fffaf1; border:2px solid var(--gold); border-radius:10px; padding:12px; text-align:left; box-shadow:var(--shadow);}
.card-pop-title{font-weight:800; color:#7a5a1a; margin-bottom:4px;}

/* actions */
.actions{display:flex; flex-direction:column; gap:8px;}
.buy-box{background:#f6efe2; padding:8px; border-radius:8px;}
.bid-row{display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-top:8px;}

/* property card */
.prop-card{border:2px solid #d8cabb; border-radius:10px; overflow:hidden; background:#fffaf5;}
.prop-band{padding:10px; color:#fff; font-weight:800; text-align:center; text-shadow:0 1px 2px rgba(0,0,0,.25);}
.prop-body{padding:10px; font-size:.9rem;}
.prop-body p{margin:0 0 8px;}
.rent-lines{font-size:.8rem; color:var(--ink-soft); line-height:1.5;}
.prop-actions{display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;}

/* trade */
.trade-cols{display:grid; grid-template-columns:1fr 1fr; gap:10px; margin:10px 0;}
.trade-cols select, .trade-cols input{width:100%; margin-top:4px;}
.trade-cols label{display:block; margin-bottom:6px; font-size:.85rem;}

@media (max-width: 1200px){
  .layout{grid-template-columns: 1fr;}
  .side.left{order:2; flex-direction:row; flex-wrap:wrap;}
  .side.left .panel{flex:1; min-width:260px;}
  .board-wrap{order:1;}
  .side.right{order:3; flex-direction:row; flex-wrap:wrap;}
  .side.right .panel{flex:1; min-width:260px;}
}
@media (max-width: 800px){
  .board{aspect-ratio:auto; grid-template-rows: repeat(11, minmax(46px, auto));}
  .sp-name{-webkit-line-clamp:2; font-size:.5rem;}
  .center-logo{font-size:1.6rem;}
  .die{font-size:2rem;}
}
</style>
